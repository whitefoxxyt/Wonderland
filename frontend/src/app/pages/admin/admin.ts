import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { Api } from '../../core/api';
import { storage } from '../../core/live';
import { AdminStatus, LeaderboardRow } from '../../core/models';
import { DebugLog } from './debug-log';

const TOKEN_KEY = 'wonderland-admin-token';

@Component({
  selector: 'app-admin',
  imports: [FormsModule, DebugLog],
  templateUrl: './admin.html',
  styleUrl: './admin.css',
})
export class AdminPage {
  private readonly api = inject(Api);

  protected readonly token = signal(storage.get(TOKEN_KEY));
  protected readonly status = signal<AdminStatus | null>(null);
  protected readonly board = signal<LeaderboardRow[]>([]);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly teamNames = computed(
    () => new Map(this.board().map((row) => [row.team_id, row.team] as const)),
  );
  protected tokenInput = '';
  protected announcement = '';
  protected resetConfirm = '';

  constructor() {
    const timer = setInterval(() => this.refresh(), 2000);
    inject(DestroyRef).onDestroy(() => clearInterval(timer));
    this.refresh();
  }

  protected async login(): Promise<void> {
    const token = this.tokenInput.trim();
    try {
      this.status.set(await this.api.adminStatus(token));
      this.token.set(token);
      storage.set(TOKEN_KEY, token);
      this.error.set('');
      this.refresh();
    } catch {
      this.error.set('Token admin refusé (ou routes admin désactivées sur le serveur).');
    }
  }

  protected logout(): void {
    this.token.set('');
    storage.set(TOKEN_KEY, '');
    this.status.set(null);
  }

  private async refresh(): Promise<void> {
    const token = this.token();
    if (!token) return;
    try {
      const [status, board] = await Promise.all([
        this.api.adminStatus(token),
        this.api.adminLeaderboard(token),
      ]);
      this.status.set(status);
      this.board.set(board);
      this.error.set('');
    } catch {
      this.error.set('Serveur injoignable ou token admin invalide.');
    }
  }

  protected async action(path: string, body: unknown, message: string): Promise<void> {
    try {
      await this.api.adminPost(this.token(), path, body);
      this.notice.set(message);
      setTimeout(() => this.notice.set(''), 4000);
      await this.refresh();
    } catch {
      this.error.set(`Échec de l'action : ${message}`);
    }
  }

  protected toggleRuns(): void {
    const accept = !this.status()?.accept_runs;
    this.action('accept-runs', { value: accept }, accept ? 'Le jeu est rouvert.' : 'Le jeu est figé.');
  }

  protected toggleFreeze(): void {
    const freeze = !this.status()?.leaderboard_frozen;
    this.action('leaderboard/freeze', { value: freeze }, freeze ? 'Classement public figé.' : 'Classement public révélé.');
  }

  protected revealHints(): void {
    this.action('hints', { level: 2 }, 'Seconds indices révélés à toutes les équipes.');
  }

  protected hideHints(): void {
    this.action('hints', { level: 1 }, 'Seconds indices masqués.');
  }

  protected announce(): void {
    const text = this.announcement.trim();
    if (!text) return;
    this.action('announce', { text }, 'Annonce envoyée sur les écrans.');
    this.announcement = '';
  }

  protected stop(runId: string): void {
    this.action(`runs/${runId}/stop`, {}, `Partie ${runId} arrêtée.`);
  }

  protected stopAll(): void {
    this.action('runs/stop-all', {}, 'Toutes les parties sont arrêtées.');
  }

  protected reset(): void {
    if (this.resetConfirm !== 'RESET') return;
    this.action('reset', { confirm: 'RESET' }, 'Base remise à zéro.');
    this.resetConfirm = '';
  }

  /** Un humain répond en centaines de ms : on signale les latences suspectes. */
  protected suspicious(averageMs: number, timeouts: number): boolean {
    return averageMs > 120 || timeouts > 20;
  }
}
