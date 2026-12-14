# Wonderland

Jeu de programmation pour la soirée **Wonderland** de l'association Epshack (EPSI Nantes).

**But du jeu : débloquer les 25 succès.** Les équipes ne jouent jamais à la main : elles codent
un bot (Python ou TypeScript/Angular) qui reçoit à chaque tick ce que voit Alice et renvoie une action.
L'algorithme doit faire tout le jeu, du terrier du Lapin Blanc jusqu'au combat contre la Reine de Cœur.
Les succès sont cachés : chaque équipe ne voit qu'une énigme pour deviner ce qu'il faut accomplir.

- 5 équipes de 3, **une partie à la fois par équipe** (5 parties simultanées au maximum)
- Grille 20×20 (taille libre dans le moteur) : se déplacer, attaquer, tirer, parer, attendre
- Couteau au départ, puis le lance-sucres du Chapelier (arme à distance)
- 25 succès avec énigme + second indice révélable, classement, direct, replays, admin
- Front Angular en pixel art façon RPG Maker : tableau de bord des équipes, classement, écran public, admin

Règles à distribuer aux équipes : [docs/REGLES.md](docs/REGLES.md).

## Les 5 niveaux

| # | Niveau | Compétence travaillée |
|---|---|---|
| 1 | Le terrier du Lapin Blanc | déplacements, lecture de la grille |
| 2 | Le thé du Chapelier fou | premiers combats, parade au bon moment |
| 3 | La forêt brumeuse | pathfinding en vision limitée, pièges cachés |
| 4 | Le labyrinthe de haies de la Reine | pièges à rythme, patrouilles, archères |
| 5 | Le croquet de la Reine de Cœur | boss en 3 phases (invocations, hérissons, charges) |

## Démarrage rapide

Prérequis : Python 3.12+ et Node.js 22+. Depuis la racine du projet :

```bash
python -m venv .venv
.venv\Scripts\activate
python -m pip install -e ".[dev,server]"
python -m pytest
```

**Construire le front** (une fois, puis à chaque modification du front) :
```bash
cd frontend
npm install
npm run build
```

**Lancer le serveur** (copier d'abord `teams.example.json` en `teams.json` et changer les tokens) :
```bash
uvicorn wonderland.api.app:create_app --factory --host 0.0.0.0 --port 8000
```
Le serveur sert aussi le front construit :

| Page | Pour qui |
|---|---|
| http://localhost:8000/ | accueil et règles |
| http://localhost:8000/equipe | tableau de bord d'une équipe (token) : partie en direct, succès faits, énigmes à résoudre, historique |
| http://localhost:8000/classement | classement global |
| http://localhost:8000/ecran | écran public : partie vedette, mosaïque, moments forts, podium |
| http://localhost:8000/admin | organisation (token admin) : parties et latences, figer le jeu, indices, annonces, remise à zéro |
| http://localhost:8000/docs | documentation de l'API |

**Développer le front** avec rechargement automatique (le serveur Python doit tourner sur le port 8000) :
```bash
cd frontend
npm start
```
puis ouvrir http://localhost:4200 (les appels `/api` et `/ws` sont relayés vers le port 8000).

**Voir un bot jouer sans serveur** :
```bash
python tools/local_runner.py --level 3 --seed 7 --delay 0.08
```

**Connecter un bot** :
```bash
python sdk/python/bot.py --token VOTRE_TOKEN --level 1
```

## Organisation du dépôt

```
backend/wonderland/
├── engine/          moteur pur et déterministe (règles, IA des mobs, Reine, observation)
├── levels/          chargeur + niveaux JSON (data/level1..5.json)
├── runs/            protocole WebSocket, boucle de partie, RunManager (1 partie par équipe)
├── services/        score, 25 succès (achievements/definitions.py), classement
├── broadcast/       diffusion en direct (partie vedette, mosaïque, moments forts)
├── persistence/     base SQLite (parties, succès, replays, réglages admin)
├── replays.py       replays (graine + actions, re-simulés image par image)
└── api/             serveur FastAPI (bots, spectateurs, REST, admin, front construit)
frontend/            front Angular 22
├── src/app/pixel/   pixel art 16×16 (sprites.ts) et rendu canvas (renderer.ts)
└── src/app/pages/   accueil, équipe, classement, écran public, admin
sdk/python/          kit à distribuer aux équipes Python
sdk/typescript/      kit à distribuer aux équipes TypeScript / Angular
tools/               runner local, bot de référence, répétition générale
tests/               tests (moteur, niveaux gagnables, réseau, services, admin)
docs/                REGLES.md (joueurs), OPERATIONS.md (jour J), ARCHITECTURE.md (conception initiale)
```

Réglages d'équilibrage du moteur : `backend/wonderland/engine/rules.py`.
Succès et énigmes : `backend/wonderland/services/achievements/definitions.py`.

## Avancement

### Fait

| Domaine | Contenu | Vérifié par |
|---|---|---|
| Moteur | déplacements, combat, parade avec télégraphe, tirs, pièges périodiques et cachés, brume et brouillard, objets, mort, temps limite | tests unitaires |
| Mobs | 4 IA (poursuite, patrouille, erratique, archère) + la Reine de Cœur en 3 phases | tests + bot de référence |
| Niveaux | 5 niveaux 20×20 au format JSON, pièges variant selon la graine (anti hard-code) | le bot de référence gagne chaque niveau sur plusieurs graines |
| Réseau | WebSocket des bots, délai par tick, mesure des latences (détection du jeu manuel) | tests + parties réelles |
| Charge | 1 partie à la fois par équipe (5 au total), cooldown, plafond global | tests + parties réelles |
| Succès | 25 succès, chacun avec une énigme et un second indice révélable | tests |
| Classement | nombre de succès, puis rapidité | tests + front |
| Direct | partie la plus avancée mise en avant, mosaïque, moments forts | navigateur, 3 campagnes simultanées |
| Front Angular | accueil/règles, tableau de bord équipe, classement, écran public, admin | navigateur, parties réelles |
| Pixel art | Alice (3 vues), 5 ennemis, 3 objets, tuiles propres à chaque niveau | navigateur |
| Replays | enregistrement léger et re-simulation exacte | tests |
| Admin | jeu figé, classement figé, second indice, annonces, arrêt de parties, remise à zéro | tests + front |
| Kits joueurs | SDK Python, SDK TypeScript (navigateur + Node) | parties réelles |
| Exploitation | règles joueurs, répétition générale, fiche du jour J | — |

### Reste à faire

| Priorité | Tâche | Détail |
|---|---|---|
| Moyenne | Cartes définitives | les niveaux actuels sont des cartes de travail ; un export Unity vers le format JSON reste possible |
| Moyenne | Équilibrage | vérifier que les 25 succès sont atteignables en 2 h ; le bot de référence en obtient une douzaine |
| Moyenne | Playtest humain | faire jouer une équipe test avec les seules énigmes |
| Moyenne | Projet Angular des joueurs | compiler `sdk/typescript/angular/` dans un vrai projet `ng new` avant distribution |
| Moyenne | Infrastructure du jour J | machine serveur, IP fixe sur le réseau local, port 8000 ouvert dans le pare-feu |
| Basse | Nom du boss | trancher entre « Reine Rouge » et « Reine de Cœur » dans les textes |
| Basse | Mise à jour de `docs/ARCHITECTURE.md` | il décrit la conception initiale, certains détails ont évolué |
