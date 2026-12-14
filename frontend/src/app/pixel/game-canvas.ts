import { Component, ElementRef, effect, input, viewChild } from '@angular/core';

import { Frame } from '../core/models';
import { drawFrame } from './renderer';

/** Affiche une partie en pixel art. Taille d'affichage pilotée par le CSS du parent. */
@Component({
  selector: 'app-game-canvas',
  template: `<canvas #canvas [attr.aria-label]="label()" role="img"></canvas>`,
  styles: `
    :host { display: block; }
    canvas {
      display: block;
      width: 100%;
      height: auto;
      image-rendering: pixelated;
      border: 3px solid var(--frame);
      border-radius: 4px;
      background: #000;
      box-shadow: 0 6px 0 rgba(0, 0, 0, 0.35);
    }
  `,
})
export class GameCanvas {
  readonly frame = input.required<Frame>();
  readonly label = input('Partie en cours');
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    effect(() => drawFrame(this.canvas().nativeElement, this.frame()));
  }
}
