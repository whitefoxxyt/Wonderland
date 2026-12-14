import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { SpriteIcon } from '../../pixel/sprite-icon';
import {
  ALICE_DOWN,
  CARD_ARCHER,
  CARD_GUARD,
  DORMOUSE,
  HAT,
  LAUNCHER,
  MARCH_HARE,
  POTION,
  QUEEN,
} from '../../pixel/sprites';

@Component({
  selector: 'app-home',
  imports: [RouterLink, SpriteIcon],
  template: `
    <section class="hero window">
      <app-sprite-icon [sprite]="alice" [size]="96" />
      <div>
        <h1>Bienvenue au Pays des merveilles</h1>
        <p>
          <strong>Votre mission : débloquer les 25 succès du jeu.</strong>
          Mais attention : vous ne touchez jamais au clavier pendant la partie.
          C'est votre algorithme qui joue tout le jeu, du terrier du Lapin Blanc jusqu'au trône
          de la Reine de Cœur.
        </p>
        <p class="muted">
          Les succès sont cachés : seule une énigme vous met sur la piste.
          À vous de deviner ce qu'il faut accomplir, puis de l'apprendre à votre bot.
        </p>
        <div class="actions">
          <a routerLink="/equipe"><button class="primary">Mon équipe</button></a>
          <a routerLink="/classement"><button>Classement</button></a>
          <a routerLink="/ecran"><button>En direct</button></a>
        </div>
      </div>
    </section>

    <div class="grid two">
      <section class="window">
        <h2>Les règles</h2>
        <ol>
          <li>Votre bot se connecte au serveur avec le token de votre équipe.</li>
          <li>À chaque tick, il reçoit ce que voit Alice et renvoie <em>une</em> action :
            se déplacer, attaquer, tirer, parer ou attendre.</li>
          <li>Une seule partie à la fois par équipe : relancer remplace la partie en cours.</li>
          <li>Mode <strong>practice</strong> : un niveau déjà débloqué. Mode <strong>campaign</strong> :
            les 5 niveaux d'affilée, une mort et c'est fini.</li>
          <li>Gagner un niveau débloque le suivant. Mourir n'est pas grave… parfois même utile.</li>
          <li>Le classement compte vos succès ; à égalité, la première équipe arrivée gagne.</li>
        </ol>
      </section>

      <section class="window">
        <h2>Les habitants</h2>
        <ul class="bestiary">
          <li><app-sprite-icon [sprite]="dormouse" [size]="40" /> Loir — lent et somnolent</li>
          <li><app-sprite-icon [sprite]="hare" [size]="40" /> Lièvre de mars — imprévisible</li>
          <li><app-sprite-icon [sprite]="guard" [size]="40" /> Garde-carte — patrouille</li>
          <li><app-sprite-icon [sprite]="archer" [size]="40" /> Carte-archère — tire à distance</li>
          <li><app-sprite-icon [sprite]="queen" [size]="40" /> La Reine de Cœur</li>
          <li><app-sprite-icon [sprite]="hat" [size]="40" /> Chapeau · <app-sprite-icon [sprite]="potion" [size]="40" /> Potion ·
            <app-sprite-icon [sprite]="launcher" [size]="40" /> Lance-sucres</li>
        </ul>
        <p class="muted">Un <strong class="excl">!</strong> rouge au-dessus d'un ennemi : il frappe au prochain tick. Parez !</p>
      </section>
    </div>
  `,
  styles: `
    .hero { display: flex; gap: 28px; align-items: center; margin-bottom: 18px; padding: 26px; }
    .hero app-sprite-icon { flex: none; filter: drop-shadow(4px 4px 0 rgba(0, 0, 0, 0.5)); }
    .hero p { max-width: 70ch; margin: 0 0 10px; }
    .hero strong { color: var(--gold); }
    .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-top: 18px; }
    .actions a { text-decoration: none; }
    .two { grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); }
    ol { padding-left: 24px; margin: 0; display: grid; gap: 10px; }
    ol li::marker { color: var(--gold); font-family: var(--pixel); }
    em, ol strong { color: var(--blue); font-style: normal; font-weight: 700; }
    .bestiary { list-style: none; padding: 0; margin: 0 0 12px; display: grid; gap: 4px; }
    .bestiary li {
      display: flex; align-items: center; gap: 10px; flex-wrap: wrap; padding: 4px 8px;
      border: 2px solid transparent; transition: border-color var(--ease), background var(--ease);
    }
    .bestiary li:hover { border-color: var(--edge); background: rgba(14, 10, 20, 0.5); }
    .excl { color: var(--red); font-family: var(--pixel); }
    @media (max-width: 640px) { .hero { flex-direction: column; text-align: center; } .actions { justify-content: center; } }
  `,
})
export class Home {
  protected readonly alice = ALICE_DOWN;
  protected readonly dormouse = DORMOUSE;
  protected readonly hare = MARCH_HARE;
  protected readonly guard = CARD_GUARD;
  protected readonly archer = CARD_ARCHER;
  protected readonly queen = QUEEN;
  protected readonly hat = HAT;
  protected readonly potion = POTION;
  protected readonly launcher = LAUNCHER;
}
