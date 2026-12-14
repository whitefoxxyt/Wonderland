import { Component, DestroyRef, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Api } from '../../core/api';
import { LiveSocket, storage } from '../../core/live';
import { Frame, TeamDashboard } from '../../core/models';
import { GameCanvas } from '../../pixel/game-canvas';

const TOKEN_KEY = 'wonderland-team-token';
const REFRESH_MS = 3000;

@Component({
  selector: 'app-team',
  imports: [FormsModule, GameCanvas],
  templateUrl: './team.html',
  styleUrl: './team.css',
})
export class TeamPage {
  private readonly api = inject(Api);

  protected readonly token = signal(storage.get(TOKEN_KEY));
  protected readonly dashboard = signal<TeamDashboard | null>(null);
  protected readonly error = signal('');
  protected readonly frame = signal<Frame | null>(null);
  protected tokenInput = '';

  protected readonly run = computed(() => this.dashboard()?.active_run ?? null);
  protected readonly unlocked = computed(() => this.dashboard()?.achievements.filter((a) => a.unlocked) ?? []);
  protected readonly locked = computed(() => this.dashboard()?.achievements.filter((a) => !a.unlocked) ?? []);
  protected readonly progress = computed(() => {
    const d = this.dashboard();
    return d ? Math.round((100 * d.achievements_unlocked) / d.achievements_total) : 0;
  });
  protected readonly bestCampaign = computed(() =>
    Math.max(0, ...(this.dashboard()?.runs.filter((r) => r.mode === 'campaign').map((r) => r.score) ?? [])),
  );
  protected readonly recentRuns = computed(() => [...(this.dashboard()?.runs ?? [])].reverse().slice(0, 10));

  private socket?: LiveSocket;
  private socketRunId: string | null = null;

  constructor() {
    const timer = setInterval(() => this.refresh(), REFRESH_MS);
    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
      this.socket?.close();
    });
    this.refresh();

    // Suivi en direct de la partie en cours de l'équipe
    effect(() => {
      const runId = this.run()?.id ?? null;
      if (runId === this.socketRunId) return;
      this.socket?.close();
      this.socket = undefined;
      this.socketRunId = runId;
      if (!runId) return;
      this.socket = new LiveSocket(`/ws/live/run/${runId}`, (message) => {
        if (message.type === 'frame') this.frame.set(message);
        else if (message.type === 'snapshot' && message.runs.length) this.frame.set(message.runs[0]);
      });
    });
  }

  protected async login(): Promise<void> {
    const token = this.tokenInput.trim();
    if (!token) return;
    try {
      this.dashboard.set(await this.api.team(token));
      this.token.set(token);
      storage.set(TOKEN_KEY, token);
      this.error.set('');
    } catch {
      this.error.set("Token inconnu : vérifiez celui donné par l'organisation.");
    }
  }

  protected logout(): void {
    this.token.set('');
    storage.set(TOKEN_KEY, '');
    this.dashboard.set(null);
    this.frame.set(null);
  }

  private async refresh(): Promise<void> {
    const token = this.token();
    if (!token) return;
    try {
      this.dashboard.set(await this.api.team(token));
      this.error.set('');
    } catch {
      this.error.set('Serveur injoignable, nouvelle tentative…');
    }
  }

  protected hearts(hp: number, max: number): string {
    return '♥'.repeat(Math.max(0, hp)) + '♡'.repeat(Math.max(0, max - hp));
  }

  protected time(seconds: number | null): string {
    if (!seconds) return '—';
    return new Date(seconds * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  }

  protected statusClass(status: string): string {
    if (status === 'WON') return 'won';
    if (status === 'DEAD') return 'dead';
    return '';
  }
}
