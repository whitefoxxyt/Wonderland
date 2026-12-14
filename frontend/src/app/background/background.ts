import { Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';

/** Taille d'un « pixel » du fond : la scène 3D est rendue en basse résolution puis agrandie. */
const PIXEL = 4;

/** Symboles de cartes en pixel art 8×8 (même esprit que les sprites du jeu). */
const SUITS: Record<string, string[]> = {
  heart: ['........', '.##.##..', '#######.', '#######.', '.#####..', '..###...', '...#....', '........'],
  spade: ['...#....', '..###...', '.#####..', '#######.', '#######.', '.#.#.#..', '...#....', '..###...'],
  diamond: ['...#....', '..###...', '.#####..', '#######.', '.#####..', '..###...', '...#....', '........'],
  club: ['..###...', '..###...', '.#.#.#..', '#######.', '#######.', '.#.#.#..', '...#....', '..###...'],
};

/** Couleurs reprises de la palette du pixel art du jeu. */
const PALETTE = { gold: 0xf2c14e, red: 0xe63946, blue: 0x6aa9ff, green: 0x5cc26b, cream: 0xf4e9d0 };

/**
 * Arrière-plan animé (Three.js) en basse résolution pour un rendu pixel art :
 * étoiles carrées, symboles de cartes pixelisés et grille à l'horizon.
 * Purement décoratif. Three.js est chargé à la demande.
 */
@Component({
  selector: 'app-background',
  template: `<canvas #canvas aria-hidden="true"></canvas>`,
  styles: `
    :host { position: fixed; inset: 0; z-index: 0; pointer-events: none; }
    canvas {
      width: 100%; height: 100%; display: block;
      image-rendering: pixelated;
      opacity: 0; transition: opacity 1.2s steps(6);
    }
    canvas.ready { opacity: 1; }
  `,
})
export class Background {
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      this.start().catch(() => {
        /* WebGL indisponible : le fond uni suffit */
      });
    });
  }

  private async start(): Promise<void> {
    const THREE = await import('three');
    const canvas = this.canvas().nativeElement;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
    renderer.setPixelRatio(1);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x140e1c, 0.05);
    const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 100);
    camera.position.set(0, 1.5, 12);

    // Étoiles carrées (les points WebGL sont carrés : parfait pour le pixel art)
    const count = 500;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const tones = [PALETTE.cream, PALETTE.gold, PALETTE.blue, PALETTE.red].map((c) => new THREE.Color(c));
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 40;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 24;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 30;
      const tone = tones[i % 9 === 0 ? 1 : i % 13 === 0 ? 3 : i % 4 === 0 ? 2 : 0];
      colors.set([tone.r, tone.g, tone.b], i * 3);
    }
    const starGeometry = new THREE.BufferGeometry();
    starGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    starGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const stars = new THREE.Points(
      starGeometry,
      new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    scene.add(stars);

    // Symboles de cartes pixelisés qui montent lentement
    const suits: { mesh: InstanceType<typeof THREE.Mesh>; speed: number; spin: number }[] = [];
    const entries: [string, number][] = [
      ['heart', PALETTE.red], ['spade', PALETTE.blue], ['diamond', PALETTE.gold], ['club', PALETTE.green],
      ['heart', PALETTE.red], ['diamond', PALETTE.gold], ['spade', PALETTE.blue], ['club', PALETTE.green],
      ['heart', PALETTE.red], ['diamond', PALETTE.gold],
    ];
    for (const [name, color] of entries) {
      const texture = new THREE.CanvasTexture(this.suitTexture(SUITS[name], color));
      texture.magFilter = THREE.NearestFilter;
      texture.minFilter = THREE.NearestFilter;
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 1.3),
        new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
      );
      mesh.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -4 - Math.random() * 12);
      scene.add(mesh);
      suits.push({ mesh, speed: 0.2 + Math.random() * 0.25, spin: (Math.random() - 0.5) * 0.5 });
    }

    // Grille à l'horizon, couleurs du jeu
    const grid = new THREE.GridHelper(80, 40, PALETTE.gold, 0x3a2a55);
    const gridMaterial = grid.material as InstanceType<typeof THREE.LineBasicMaterial>;
    gridMaterial.transparent = true;
    gridMaterial.opacity = 0.35;
    grid.position.y = -6;
    scene.add(grid);

    const resize = () => {
      const w = Math.max(1, Math.round(window.innerWidth / PIXEL));
      const h = Math.max(1, Math.round(window.innerHeight / PIXEL));
      renderer.setSize(w, h, false); // basse résolution, agrandie par le CSS (pixelated)
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    let pointerX = 0;
    let pointerY = 0;
    const onPointer = (event: PointerEvent) => {
      pointerX = event.clientX / window.innerWidth - 0.5;
      pointerY = event.clientY / window.innerHeight - 0.5;
    };

    const clock = new THREE.Clock();
    const render = () => {
      const delta = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      stars.rotation.y += delta * 0.01;
      for (const s of suits) {
        s.mesh.position.y += delta * s.speed;
        s.mesh.rotation.y += delta * s.spin; // rotation façon pièce qui tourne
        if (s.mesh.position.y > 9) s.mesh.position.y = -9;
      }
      grid.position.z = (t * 0.6) % 2;
      camera.position.x += (pointerX * 1.2 - camera.position.x) * 0.03;
      camera.position.y += (1.5 - pointerY * 0.8 - camera.position.y) * 0.03;
      camera.lookAt(0, 0, 0);
      renderer.render(scene, camera);
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointer);
    const onVisibility = () => renderer.setAnimationLoop(document.hidden || reducedMotion ? null : render);
    document.addEventListener('visibilitychange', onVisibility);

    if (reducedMotion) render();
    else renderer.setAnimationLoop(render);
    canvas.classList.add('ready');

    this.destroyRef.onDestroy(() => {
      renderer.setAnimationLoop(null);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointer);
      document.removeEventListener('visibilitychange', onVisibility);
      scene.traverse((object) => {
        const mesh = object as InstanceType<typeof THREE.Mesh>;
        mesh.geometry?.dispose();
        const material = mesh.material as { dispose?: () => void; map?: { dispose(): void } } | undefined;
        material?.map?.dispose();
        material?.dispose?.();
      });
      renderer.dispose();
    });
  }

  /** Dessine un symbole 8×8 avec un contour sombre, comme les sprites du jeu. */
  private suitTexture(rows: string[], color: number): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = 10;
    c.height = 10;
    const ctx = c.getContext('2d')!;
    const filled = (x: number, y: number) => rows[y]?.[x] === '#';
    for (let y = -1; y <= 8; y++) {
      for (let x = -1; x <= 8; x++) {
        if (filled(x, y)) continue;
        const neighbour = filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1);
        if (neighbour) {
          ctx.fillStyle = '#2b1d2e';
          ctx.fillRect(x + 1, y + 1, 1, 1);
        }
      }
    }
    ctx.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    rows.forEach((row, y) => [...row].forEach((char, x) => char === '#' && ctx.fillRect(x + 1, y + 1, 1, 1)));
    return c;
  }
}
