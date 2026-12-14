import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home/home').then((m) => m.Home), title: 'Wonderland' },
  { path: 'equipe', loadComponent: () => import('./pages/team/team').then((m) => m.TeamPage), title: 'Wonderland — Mon équipe' },
  { path: 'classement', loadComponent: () => import('./pages/leaderboard/leaderboard').then((m) => m.LeaderboardPage), title: 'Wonderland — Classement' },
  { path: 'ecran', loadComponent: () => import('./pages/screen/screen').then((m) => m.ScreenPage), title: 'Wonderland — En direct' },
  { path: 'admin', loadComponent: () => import('./pages/admin/admin').then((m) => m.AdminPage), title: 'Wonderland — Admin' },
  { path: '**', redirectTo: '' },
];
