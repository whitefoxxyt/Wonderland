import { Component, DestroyRef, inject, signal } from '@angular/core';

import { Api } from '../../core/api';
import { LeaderboardRow } from '../../core/models';

const MEDALS = ['🥇', '🥈', '🥉'];

@Component({
  selector: 'app-leaderboard',
  template: `
    <section class="window">
      <h1>Classement</h1>
      <p class="muted">Le but : débloquer les 25 succès. À égalité, la première équipe arrivée passe devant.</p>
      @if (error()) { <p class="error">{{ error() }}</p> }
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>#</th><th>Équipe</th><th>Succès</th><th class="num">Niveau max</th>
              <th class="num">Meilleure campagne</th><th class="num">Dernier succès</th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.team_id) {
              <tr [class.top]="row.rank === 1 && row.achievements > 0">
                <td class="rank">{{ medal(row.rank) }}</td>
                <td class="team">{{ row.team }}</td>
                <td>
                  <div class="progress">
                    <span class="count">{{ row.achievements }}/{{ row.achievements_total }}</span>
                    <div class="bar"><span [style.width.%]="(100 * row.achievements) / row.achievements_total"></span></div>
                  </div>
                </td>
                <td class="num">{{ row.max_level }}</td>
                <td class="num">{{ row.best_campaign_score }}</td>
                <td class="num">{{ time(row.last_unlock_at) }}</td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted">Aucune équipe pour l'instant.</td></tr>
            }
          </tbody>
        </table>
      </div>
    </section>
  `,
  styles: `
    .scroll { overflow-x: auto; }
    td { font-size: 16px; }
    .rank { font-family: var(--pixel); font-size: 14px; width: 56px; color: var(--muted); }
    .team { font-weight: 600; }
    .progress { min-width: 240px; display: flex; align-items: center; gap: 12px; }
    .progress .count { font-family: var(--mono); font-size: 22px; line-height: 1; color: var(--text); min-width: 56px; }
    .progress .bar { flex: 1; }
    td.num { color: var(--text); }
    tr.top td { background: rgba(242, 193, 78, 0.12); }
    tr.top td:first-child { box-shadow: inset 4px 0 0 var(--gold); }
    tr.top .team, tr.top .count { color: var(--gold); }
  `,
})
export class LeaderboardPage {
  private readonly api = inject(Api);
  protected readonly rows = signal<LeaderboardRow[]>([]);
  protected readonly error = signal('');

  constructor() {
    const timer = setInterval(() => this.refresh(), 3000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    this.refresh();
  }

  private async refresh(): Promise<void> {
    try {
      this.rows.set(await this.api.leaderboard());
      this.error.set('');
    } catch {
      this.error.set('Serveur injoignable, nouvelle tentative…');
    }
  }

  protected medal(rank: number): string {
    return MEDALS[rank - 1] ?? String(rank);
  }

  protected time(seconds: number | null): string {
    if (!seconds) return '—';
    return new Date(seconds * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }
}
