import { Component, DestroyRef, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Api } from '../../core/api';
import { DebugEntry, RecentRun } from '../../core/models';

const MAX_ROWS = 300;

/**
 * Journal de debug des bots (admin uniquement) : chaque tick, l'action jouée, la note
 * envoyée par le bot (« pourquoi ») et les événements. Suivi en direct de la partie choisie.
 */
@Component({
  selector: 'app-debug-log',
  imports: [FormsModule],
  template: `
    <section class="window">
      <div class="title-row">
        <h2>Journal des bots (debug)</h2>
        <div class="controls">
          <select [ngModel]="runId()" (ngModelChange)="select($event)" aria-label="Partie à suivre">
            <option value="">— choisir une partie —</option>
            @for (r of runs(); track r.id) {
              <option [value]="r.id">
                {{ teamName(r.team_id) }} · {{ r.mode === 'campaign' ? 'campagne' : 'niveau ' + (r.current_level ?? '?') }}
                · {{ r.status }} · {{ r.id }}
              </option>
            }
          </select>
          <label class="check"><input type="checkbox" [ngModel]="onlyNotable()" (ngModelChange)="onlyNotable.set($event)" /> ticks marquants</label>
        </div>
      </div>
      @if (runId()) {
        <p class="muted small">{{ status() }} · {{ entries().length }} lignes (les plus récentes en haut)</p>
        <div class="scroll">
          <table>
            <thead>
              <tr><th class="num">Niv.</th><th class="num">Tick</th><th>Pos.</th><th class="num">PV</th>
                <th>Action</th><th>Note du bot</th><th>Événements</th></tr>
            </thead>
            <tbody>
              @for (e of shown(); track e.index) {
                <tr [class.timeout]="e.timed_out">
                  <td class="num">{{ e.level }}</td>
                  <td class="num">{{ e.tick }}</td>
                  <td class="pos">{{ e.x }},{{ e.y }}</td>
                  <td class="num">{{ e.hp }}</td>
                  <td class="action">{{ e.timed_out ? 'TIMEOUT' : (e.action ?? 'invalide') }}</td>
                  <td class="note">{{ e.note ?? '—' }}</td>
                  <td class="events">{{ e.events.join(', ') }}</td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="muted">Pas encore de tick enregistré.</td></tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="muted">Choisissez une partie pour voir, tick par tick, ce que fait le bot et pourquoi
          (les bots peuvent envoyer une note avec chaque action ; seule l'organisation la voit).</p>
      }
    </section>
  `,
  styles: `
    .title-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
    .title-row h2 { margin: 0; }
    .controls { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
    select { max-width: 100%; }
    .check { display: flex; gap: 6px; align-items: center; }
    .small { margin: 0 0 8px; }
    .scroll { overflow: auto; max-height: 480px; }
    td { font-size: 18px; padding: 4px 8px; }
    .pos { font-family: var(--mono); color: var(--muted); }
    .action { font-family: var(--pixel); font-size: 11px; color: var(--gold); white-space: nowrap; }
    .note { color: var(--text); }
    .events { color: var(--blue); }
    tr.timeout td { background: rgba(230, 57, 70, 0.12); }
  `,
})
export class DebugLog {
  private readonly api = inject(Api);
  readonly token = input.required<string>();
  readonly teamNames = input<Map<string, string>>(new Map());

  protected readonly runs = signal<RecentRun[]>([]);
  protected readonly runId = signal('');
  protected readonly entries = signal<DebugEntry[]>([]);
  protected readonly status = signal('');
  protected readonly onlyNotable = signal(false);
  private lastIndex = -1;

  protected readonly shown = computed(() => {
    const all = this.entries();
    return this.onlyNotable() ? all.filter((e) => e.events.length > 1 || e.timed_out || e.action !== 'WAIT') : all;
  });

  constructor() {
    const timer = setInterval(() => this.refresh(), 1000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    afterNextRender(() => this.refresh()); // les inputs ne sont lisibles qu'après l'initialisation
  }

  protected select(runId: string): void {
    this.runId.set(runId);
    this.entries.set([]);
    this.lastIndex = -1;
    this.refresh();
  }

  protected teamName(teamId: string): string {
    return this.teamNames().get(teamId) ?? teamId;
  }

  private async refresh(): Promise<void> {
    const token = this.token();
    try {
      this.runs.set(await this.api.adminRecentRuns(token));
      const runId = this.runId();
      if (!runId) return;
      const log = await this.api.adminRunLog(token, runId, this.lastIndex);
      if (runId !== this.runId()) return; // la sélection a changé pendant la requête
      this.status.set(log.status === 'RUNNING' ? 'partie en cours' : `partie terminée (${log.status})`);
      if (log.entries.length) {
        this.lastIndex = log.entries[log.entries.length - 1].index;
        this.entries.update((rows) => [...[...log.entries].reverse(), ...rows].slice(0, MAX_ROWS));
      }
    } catch {
      this.status.set('journal indisponible (partie trop ancienne ou serveur redémarré)');
    }
  }
}
