import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { Background } from './background/background';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Background],
  template: `
    <app-background />
    <header class="topbar">
      <a routerLink="/" class="brand">WONDERLAND</a>
      <nav>
        <a routerLink="/equipe" routerLinkActive="active">Mon équipe</a>
        <a routerLink="/classement" routerLinkActive="active">Classement</a>
        <a routerLink="/ecran" routerLinkActive="active">En direct</a>
        <a routerLink="/admin" routerLinkActive="active">Admin</a>
      </nav>
    </header>
    <main><router-outlet /></main>
  `,
  styles: `
    .topbar {
      position: sticky; top: 0; z-index: 10;
      display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
      padding: 12px 24px;
      background: var(--ink);
      border-bottom: 4px solid var(--edge);
      box-shadow: 0 4px 0 rgba(0, 0, 0, 0.5);
    }
    .brand {
      font-family: var(--pixel); font-weight: 700; font-size: 22px;
      color: var(--gold); text-decoration: none; text-shadow: 3px 3px 0 var(--red-dark);
      transition: transform var(--ease);
    }
    .brand:hover { transform: translate(-1px, -1px); }
    nav { display: flex; gap: 6px; flex-wrap: wrap; }
    nav a {
      font-family: var(--pixel); font-size: 12px; text-transform: uppercase;
      color: var(--text); text-decoration: none; padding: 7px 12px;
      border: 3px solid transparent;
      transition: background var(--ease), border-color var(--ease), color var(--ease);
    }
    nav a:hover { border-color: var(--edge); background: rgba(74, 58, 102, 0.4); }
    nav a.active {
      background: var(--gold); color: var(--ink); border-color: var(--ink);
      box-shadow: inset -3px -3px 0 rgba(0, 0, 0, 0.25), 3px 3px 0 rgba(0, 0, 0, 0.5);
    }
    main { position: relative; z-index: 1; max-width: 1280px; margin: 0 auto; padding: 28px 16px 72px; }
    @media (max-width: 640px) { .topbar { padding: 12px 16px; } }
  `,
})
export class App {}
