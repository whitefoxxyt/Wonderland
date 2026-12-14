import { Component, ElementRef, effect, input, viewChild } from '@angular/core';

import { drawSprite } from './renderer';
import { SpriteDef } from './sprites';

/** Un sprite seul, agrandi en pixels nets. */
@Component({
  selector: 'app-sprite-icon',
  template: `<canvas #canvas [style.width.px]="size()" [style.height.px]="size()"></canvas>`,
  styles: `canvas { image-rendering: pixelated; display: block; }`,
})
export class SpriteIcon {
  readonly sprite = input.required<SpriteDef>();
  readonly size = input(48);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  constructor() {
    effect(() => drawSprite(this.canvas().nativeElement, this.sprite()));
  }
}
