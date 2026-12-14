import { Component, DestroyRef, computed, inject, signal } from '@angular/core';

import { Api } from '../../core/api';
import { LiveSocket } from '../../core/live';
import { Frame, LeaderboardRow, LiveMessage } from '../../core/models';
import { GameCanvas } from '../../pixel/game-canvas';

interface FeedItem {
  id: number;
  text: string;
  kind: string;
}

/** Écran public : la partie vedette en grand, les autres en mosaïque, les moments forts, le podium. */
@Component({
  selector: 'app-screen',
  imports: [GameCanvas],
  template: `
    <div class="layout">
      <section class="stage">
        @if (featured(); as f) {
          <div class="window featured">
            <h2>
              <span>{{ f.team }}</span>
              <span class="muted">{{ f.level_name }} · tick {{ f.tick }}/{{ f.max_ticks }}</span>
            </h2>
            <app-game-canvas [frame]="f" [label]="'Partie vedette : ' + f.team" />
            <p class="meta">
              <span class="hearts">{{ hearts(f.player.hp, f.player.max_hp) }}</span>
              <span>{{ f.mode === 'campaign' ? 'Campagne' : 'Entraînement' }} · niveaux réussis : {{ f.levels_completed.join(', ') || '—' }}</span>
            </p>
          </div>
        } @else {
          <div class="window empty">
            <h2>En attente des bots…</h2>
            <p class="muted">Dès qu'une équipe lance une partie, elle apparaît ici.</p>
          </div>
        }

        @if (others().length) {
          <div class="mosaic">
            @for (f of others(); track f.run_id) {
              <div class="window mini">
                <h3>{{ f.team }}</h3>
                <app-game-canvas [frame]="f" [label]="'Partie de ' + f.team" />
                <p class="muted small">Niveau {{ f.level }} · tick {{ f.tick }}</p>
              </div>
            }
          </div>
        }
      </section>

      <aside>
        <section class="window">
          <h2>Podium</h2>
          <ol class="podium">
            @for (row of leaderboard().slice(0, 5); track row.team_id) {
              <li>
                <span class="team">{{ row.rank }}. {{ row.team }}</span>
                <span class="score">{{ row.achievements }}/{{ row.achievements_total }} ★</span>
              </li>
            }
          </ol>
        </section>
        <section class="window feed">
          <h2>Moments forts</h2>
          @for (item of feed(); track item.id) {
            <p [class.announce]="item.kind === 'announcement'" [class.achievement]="item.kind === 'achievement'">{{ item.text }}</p>
          } @empty {
            <p class="muted">Rien pour l'instant.</p>
          }
        </section>
        <p class="status" [class.ok]="connected()">{{ connected() ? '● en direct' : '○ reconnexion…' }}</p>
      </aside>
    </div>
  `,
  styles: `
    .layout { display: grid; grid-template-columns: minmax(0, 1fr) 340px; gap: 18px; align-items: start; }
    .stage { display: grid; gap: 18px; }
    .featured h2 { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; flex-wrap: wrap; }
    .featured h2 > span:first-child { font-size: 16px; color: var(--gold); text-shadow: 2px 2px 0 var(--red-dark); }
    .featured h2 .muted { font-family: var(--mono); font-size: 20px; text-transform: none; }
    .featured app-game-canvas { max-width: 720px; margin: 0 auto; }
    .meta { display: flex; gap: 16px; align-items: center; justify-content: center; flex-wrap: wrap; margin: 14px 0 0; color: var(--muted); }
    .hearts { color: var(--red); font-size: 24px; letter-spacing: 3px; text-shadow: 2px 2px 0 var(--ink); }
    .mosaic { display: grid; gap: 18px; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
    .mini { padding: 12px; transition: transform var(--ease); }
    .mini:hover { transform: translate(-2px, -2px); }
    .mini h3 { font-size: 11px; margin-bottom: 8px; color: var(--text); }
    .small { font-family: var(--mono); font-size: 18px; margin: 8px 0 0; }
    .empty { text-align: center; padding: 72px 16px; }
    aside { display: grid; gap: 18px; }
    .podium { list-style: none; padding: 0; margin: 0; display: grid; gap: 4px; }
    .podium li {
      display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 8px;
      border: 2px solid transparent; transition: background var(--ease), border-color var(--ease);
    }
    .podium li:hover { border-color: var(--edge); }
    .podium li:first-child { background: rgba(242, 193, 78, 0.14); border-color: var(--gold-dark); }
    .podium li:first-child .team { color: var(--gold); }
    .podium .score { color: var(--gold); font-family: var(--mono); font-size: 22px; line-height: 1; }
    .feed p { margin: 0 0 10px; padding: 0 0 10px; border-bottom: 2px dashed var(--edge); animation: pop 0.3s steps(3); }
    .feed .achievement { color: var(--gold); }
    .feed .announce { color: var(--blue); }
    @keyframes pop { from { opacity: 0; transform: translateX(-6px); } }
    .status {
      justify-self: start; display: inline-flex; align-items: center; gap: 6px; margin: 0;
      padding: 3px 8px; font-family: var(--pixel); font-size: 10px; text-transform: uppercase;
      border: 2px solid var(--ink); background: var(--red-dark); color: #ffd6da; box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.5);
    }
    .status.ok { background: var(--green-dark); color: #d6ffd9; }
    @media (max-width: 960px) { .layout { grid-template-columns: 1fr; } }
  `,
})
export class ScreenPage {
  private readonly api = inject(Api);
  protected readonly frames = signal<Record<string, Frame>>({});
  protected readonly featuredId = signal<string | null>(null);
  protected readonly leaderboard = signal<LeaderboardRow[]>([]);
  protected readonly feed = signal<FeedItem[]>([]);
  protected readonly connected = signal(false);
  private nextId = 0;

  protected readonly featured = computed(() => {
    const frames = this.frames();
    const id = this.featuredId();
    return (id && frames[id]) || Object.values(frames)[0] || null;
  });
  protected readonly others = computed(() => {
    const featured = this.featured();
    return Object.values(this.frames()).filter((f) => f.run_id !== featured?.run_id);
  });

  constructor() {
    const socket = new LiveSocket('/ws/live/all', (m) => this.handle(m), (ok) => this.connected.set(ok));
    inject(DestroyRef).onDestroy(() => socket.close());
    this.api.leaderboard().then((rows) => this.leaderboard.set(rows), () => {});
  }

  private handle(message: LiveMessage): void {
    switch (message.type) {
      case 'snapshot':
        this.featuredId.set(message.featured);
        this.frames.set(Object.fromEntries(message.runs.map((f) => [f.run_id, f])));
        break;
      case 'frame':
        this.frames.update((frames) => ({ ...frames, [message.run_id]: message }));
        break;
      case 'featured':
        this.featuredId.set(message.run_id);
        break;
      case 'highlight':
        this.push(message.text, message.kind);
        break;
      case 'announcement':
        this.push(`📣 ${message.text}`, 'announcement');
        break;
      case 'leaderboard':
        this.leaderboard.set(message.rows);
        break;
      case 'run_end': {
        this.push(`${message.team} termine sa partie (${message.run.status})`, 'event');
        const runId = message.run.id;
        setTimeout(() => {
          this.frames.update((frames) => {
            const { [runId]: _, ...rest } = frames;
            return rest;
          });
        }, 5000);
        break;
      }
    }
  }

  private push(text: string, kind: string): void {
    this.feed.update((items) => [{ id: this.nextId++, text, kind }, ...items].slice(0, 12));
  }

  protected hearts(hp: number, max: number): string {
    return '♥'.repeat(Math.max(0, hp)) + '♡'.repeat(Math.max(0, max - hp));
  }
}
