import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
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
      display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap;
      padding: 12px 24px; background: #120c1c; border-bottom: 4px solid var(--gold);
    }
    .brand { font-family: var(--pixel); color: var(--gold); text-decoration: none; font-size: 18px; text-shadow: 3px 3px 0 #7a1020; }
    nav { display: flex; gap: 6px; flex-wrap: wrap; }
    nav a {
      color: var(--text); text-decoration: none; padding: 8px 12px; border-radius: 4px;
      font-weight: 700; border: 2px solid transparent;
    }
    nav a:hover { border-color: var(--muted); }
    nav a.active { background: var(--gold); color: #1b1226; }
    main { max-width: 1280px; margin: 0 auto; padding: 24px 16px 64px; }
  `,
})
export class App {}
