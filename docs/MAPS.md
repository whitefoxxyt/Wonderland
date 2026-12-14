# Wonderland — revue des cartes actuelles

> Pour retravailler les niveaux. Légende : `#` mur · `.` sol · `^` piège visible · `_` piège caché ·
> `~` brume · `E` sortie · `S` départ · `H` chapeau · `+` potion · `L` lance-sucres ·
> `d` loir · `h` lièvre · `G`/`V` garde-carte (patrouille horizontale/verticale) · `A` archère · `Q` Reine.

Objectif de difficulté : une bonne équipe doit pouvoir faire les **25 succès en 1 h 30 maximum**,
en écrivant un algorithme qui joue tout le jeu. Mesures ci-dessous : bot parfait (`tools/perfect_run.py`).

## Synthèse

| Niveau | Taille | Ennemis | Pièges | Temps du bot | Verdict |
|---|---|---|---|---|---|
| 1 Terrier | 20×20 | 0 | 3 à rythme | 80 ticks | correct pour un tutoriel, un peu linéaire |
| 2 Thé | 20×20 | 5 | 0 | 100 à 200 ticks | combats trop espacés |
| 3 Forêt | 20×20 | 2 | 2 cachés + 6 aléatoires | 115 à 220 ticks | bien dosé, manque d'ennemis |
| 4 Haies | 20×20 | 4 | 7 à rythme | **51 ticks** | **trop facile**, labyrinthe évident |
| 5 Croquet | 20×20 | Reine + gardes | 13 à rythme | **72 ticks** | Reine trop fragile, croquet truqué trop aléatoire |

## Niveau 1 — Le terrier du Lapin Blanc

`max_ticks` 300 · `par_ticks` 80 · vision totale · arme de départ KNIFE · pièges : période 2, actif 1

```
####################
#S.....#.....^.....#
#.####.#.#########.#
#.#....#.#.......#.#
#.#.####.#.#####.#.#
#.#......#.#..H#.#.#
#.########.#.###.#.#
#..........#.....#.#
##########.#######.#
#....^...#.........#
#.######.#########.#
#.#....#.#.......#.#
#.#.##.#.#.#####.#.#
#.#.#+.#...#...#.#.#
#.#.####.###.#.#.#.#
#.#......#...#.#..^#
#.########.###.###.#
#..........#.....#.#
############.###...E
####################
```

**Rôle** : tutoriel (se déplacer, lire la grille). 0 ennemi, 3 pièges à rythme (ajoutés pour que *Plus mort que vif* soit possible : avant, on ne pouvait pas mourir dans ce niveau).

**Mesures du bot parfait** : gagné en 80 ticks, chapeau compris. Mourir : 35 ticks.

**Constat** : labyrinthe en couloirs simples, un seul chemin évident ; aucun choix à faire.

**Pistes pour complexifier** :
- Ajouter **2 ou 3 culs-de-sac** profonds et une **boucle** : le premier BFS des équipes doit vraiment servir.
- Placer le **chapeau au fond d'un cul-de-sac** derrière un piège à rythme : premier petit dilemme « détour ou pas ».
- Garder 0 ennemi : c'est le niveau où l'on écrit son pathfinding.

## Niveau 2 — Le thé du Chapelier fou

`max_ticks` 400 · `par_ticks` 100 · vision totale · arme de départ KNIFE · pièges : période 1, actif 1

```
####################
#S...#.........#...#
#....#....d....#.H.#
#....#.........#...#
#....####...####...#
#..................#
#...h..............#
#......########....#
#......#......#....#
#..+...#......#..d.#
#......####.###....#
#..................#
#####.######.#######
#...#.#....#.#.....#
#.d.#.#....#.#..h..#
#...#.#....#.#.....#
#.....#....#.......#
#######....#######.#
#L.................E
####################
```

**Rôle** : premiers combats (parade au bon moment). 3 loirs, 2 lièvres de mars, 1 potion, 1 lance-sucres (bonus), la table du thé (chaise en 11,9).

**Mesures du bot parfait** : sortie directe ≈ 100 ticks ; chasse complète + chaise + sans égratignure ≈ 200 ticks.

**Constat** : grande salle ouverte, les ennemis arrivent un par un ; *Sans une égratignure* est facile dès que la parade est codée. Le lance-sucres est inutile ici (les niveaux 3-5 le donnent d'office).

**Pistes pour complexifier** :
- Rapprocher les ennemis pour qu'ils arrivent **à deux en même temps** (parade désynchronisée = vrai problème).
- Mettre la **potion dans un recoin gardé** par un lièvre : *Bois-moi* devient un petit plan, pas un hasard.
- Garder la chaise accessible mais **entourée par la table** (une seule entrée), pour que l'énigme se résolve en lisant la carte.

## Niveau 3 — La forêt brumeuse

`max_ticks` 500 · `par_ticks` 170 · vision 3 · arme de départ SUGAR_LAUNCHER · pièges : période 3, actif 1, décalage aléatoire · 6 pièges cachés aléatoires

```
####################
#S..#....~~~....#..#
#.#.#.##.~~~.##.#..#
#.#...#.......#....#
#.###.#.###_#.####.#
#...#...#...#....#.#
###.#####.#.####.#.#
#...~~~...#....#.#.#
#.#.~~~.###.##.#...#
#.#.....#...#H.###.#
#.#####.#.###..#...#
#.....#...#d...#.###
#####.#.###.####...#
#.....#.#.....~~~#.#
#.#####.#.###.~~~#.#
#.#..+..#...#.....d#
#.#.#####_#.#####..#
#...#.....#.....#..#
#.#...###...###....E
####################
```

**Rôle** : exploration en vision limitée (3 cases), brume qui bloque la vue, pièges cachés (2 fixes + 6 placés au hasard selon la graine, à rythme). 2 loirs, 1 potion.

**Mesures du bot parfait** : 115 à 190 ticks selon la graine ; chasse complète ≈ 220 ticks.

**Constat** : c'est le niveau le mieux dosé. Seul défaut : 2 loirs seulement, la chasse y est triviale.

**Pistes pour complexifier** :
- Passer à **3-4 ennemis**, dont un dans la brume (invisible tant qu'on n'est pas au contact).
- Agrandir la brume du nord autour de la case du chat (10,2) pour qu'il faille vraiment **la traverser**.
- Ajouter un **cul-de-sac piégé** près de la sortie : l'exploration naïve y perd des PV.

## Niveau 4 — Le labyrinthe de haies de la Reine

`max_ticks` 600 · `par_ticks` 70 · vision totale · arme de départ SUGAR_LAUNCHER · pièges : période 4, actif 2, décalage aléatoire

```
####################
#S.^....#.....A....#
#.#####.#.#######..#
#.#...#.^.#.....#..#
#.#.#.#####.###.#.##
#...#...G...#H#.#..#
###.#######.#.#.##.#
#...#.....#...#..^.#
#.###.###.#####.##.#
#.#...#+#.......#..#
#.#.###.#######.#.##
#.#.^...#.....#.#..#
#.#####.#.###.#.##.#
#.....#.^.#A#.#....#
#####.#####.#.####.#
#...#.......#...V..#
#.#.#########.###..#
#.#.....^.....#..#.#
#.#######.###...^#.E
####################
```

**Rôle** : labyrinthe piégé (pièges à rythme 2 ticks sur 4, décalés au hasard), 2 gardes en patrouille, 2 archères en alcôve.

**Mesures du bot parfait** : *Tout droit* en **51 ticks** ; chasse complète + pas de deux + tir à la carte ≈ 270 ticks.

**Constat** : **trop facile**. Le plus court chemin est quasi unique et évident, *Tout droit, sans hésiter* tombe au premier essai ; les archères ne couvrent presque aucun couloir.

**Pistes pour complexifier** :
- Faire un **vrai dédale avec des boucles** : plusieurs routes, la plus courte n'est pas la plus évidente, et certaines passent sous le feu d'une archère.
- Mettre les **pièges à rythme dans les couloirs obligatoires** (1 case de large) : le timing devient indispensable.
- Placer les **archères dans l'axe de longs couloirs** et les gardes sur les carrefours.
- Option : passer en **24×24** (le moteur et le front acceptent n'importe quelle taille).

## Niveau 5 — Le croquet de la Reine de Cœur

`max_ticks` 800 · `par_ticks` 60 · vision totale · arme de départ SUGAR_LAUNCHER · pièges : période 3, actif 1

```
####################
#........H.........#
#..##..........##..#
#..##...^..^...##..#
#..................#
#....^........^....#
#.......#..#.......#
#..^............^..#
#.........Q........#
#....#........#....#
#....#........#....#
#.........^........#
#..^............^..#
#.......#..#.......#
#....^........^....#
#..................#
#..##...^..^...##..#
#..##..........##..#
#+.......S........+#
####################
```

**Rôle** : boss. La Reine (20 PV, 3 phases : invocations, hérissons, charges), 13 pièges à rythme (1 tick sur 3), 8 piliers, 2 potions.

**Mesures du bot parfait** : Reine battue au couteau en **72 ticks** ; *Pluie de sucre* + hérisson ≈ 130 ticks ; *Croquet truqué* : **environ 1 essai sur 10**.

**Constat** : la Reine tombe trop vite au corps-à-corps, et l'arène ouverte rend le croquet truqué **très aléatoire** : il faut qu'elle charge pile à travers un piège, et on se fait vite encercler par ses gardes.

**Pistes pour complexifier** :
- Créer des **couloirs piégés** (1 case de large, un piège au milieu, un mur au bout) : se placer au fond pour que la charge traverse forcément le piège. Le croquet truqué devient une **énigme de placement**, plus une loterie.
- Ajouter des **piliers en ligne** derrière les pièges : une charge ratée finit dans un pilier (Reine étourdie, fenêtre d'attaque).
- Monter la Reine à **30 PV** ou réduire les dégâts du couteau sur elle, pour que le combat dure 2 à 3 minutes.
- Éloigner le chapeau (9,1) dans une alcôve gardée par un piège.

## Comment modifier une carte

1. Éditer `backend/wonderland/levels/data/levelN.json` (ou exporter depuis Unity, une ligne de 20 caractères par rangée).
2. Vérifier qu'elle est toujours faisable : `python -m pytest tests/levels` (le bot de référence doit la gagner).
3. Vérifier que les 25 succès restent atteignables : `python tools/perfect_run.py --local`.
4. Ajuster `par_ticks` (temps de référence du score) avec le temps mesuré du bot.
5. Si une position change (chaise du thé, case du chat, chapeaux), mettre à jour `definitions.py`, `tools/perfect_run.py` et `docs/SUCCES.md`.
