# Wonderland — front Angular

Tableau de bord des équipes, classement, écran public et administration, en pixel art façon RPG Maker.

```bash
npm install
npm run build   # production : servi par le serveur Python sur http://<serveur>:8000/
npm start       # développement : http://localhost:4200 (le serveur Python doit tourner sur le port 8000)
```

| Route | Page |
|---|---|
| `/` | accueil et règles |
| `/equipe` | tableau de bord d'une équipe (token) |
| `/classement` | classement global |
| `/ecran` | écran public en direct |
| `/admin` | administration (token admin) |

- Pixel art : `src/app/pixel/sprites.ts` (sprites 16×16 décrits en texte, une lettre = une couleur)
  et `src/app/pixel/renderer.ts` (tuiles et rendu d'une partie sur un canvas).
- `npm run build` désactive l'optimisation facultative des « chunks » d'Angular
  (`NG_BUILD_OPTIMIZE_CHUNKS=false`), car son module natif peut être bloqué par Windows.
