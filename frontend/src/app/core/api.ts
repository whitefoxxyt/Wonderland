import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { Achievement, AdminStatus, DebugLog, LeaderboardRow, RecentRun, TeamDashboard } from './models';

/** Accès à l'API REST du serveur (mêmes origine et port : proxy en dev, FastAPI en prod). */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  team(token: string): Promise<TeamDashboard> {
    return firstValueFrom(
      this.http.get<TeamDashboard>('/api/teams/me', { headers: { 'X-Team-Token': token } }),
    );
  }

  leaderboard(): Promise<LeaderboardRow[]> {
    return firstValueFrom(this.http.get<LeaderboardRow[]>('/api/leaderboard'));
  }

  achievements(): Promise<Achievement[]> {
    return firstValueFrom(this.http.get<Achievement[]>('/api/achievements'));
  }

  // ---------- admin ----------

  adminStatus(token: string): Promise<AdminStatus> {
    return firstValueFrom(this.http.get<AdminStatus>('/api/admin/status', this.admin(token)));
  }

  adminLeaderboard(token: string): Promise<LeaderboardRow[]> {
    return firstValueFrom(
      this.http.get<LeaderboardRow[]>('/api/admin/leaderboard', this.admin(token)),
    );
  }

  adminRecentRuns(token: string): Promise<RecentRun[]> {
    return firstValueFrom(this.http.get<RecentRun[]>('/api/admin/runs/recent', this.admin(token)));
  }

  adminRunLog(token: string, runId: string, after = -1): Promise<DebugLog> {
    return firstValueFrom(
      this.http.get<DebugLog>(`/api/admin/runs/${runId}/log?after=${after}`, this.admin(token)),
    );
  }

  adminPost<T = unknown>(token: string, path: string, body: unknown = {}): Promise<T> {
    return firstValueFrom(this.http.post<T>(`/api/admin/${path}`, body, this.admin(token)));
  }

  private admin(token: string) {
    return { headers: new HttpHeaders({ 'X-Admin-Token': token }) };
  }
}
