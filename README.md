# Wonderland

Moteur de jeu de programmation pour la soirée **Wonderland** de l'association Epshack (EPSI Nantes).

Les équipes ne jouent jamais à la main : elles **codent un bot** (Python ou TypeScript/Angular) qui
reçoit à chaque tick ce que voit le personnage et renvoie une action. Le bot doit traverser
5 niveaux inspirés d'*Alice au pays des merveilles*, jusqu'au combat contre la Reine de Cœur,
et débloquer un maximum de succès cachés.

- 5 équipes de 3, jusqu'à 10 parties simultanées (1 entraînement + 1 campagne par équipe)
- Grille 20×20 (taille libre dans le moteur), actions : se déplacer, attaquer, tirer, parer, attendre
- Couteau au départ, puis le lance-sucres du Chapelier (arme à distance)
- 16 succès (2 visibles, 14 cachés avec indices), score, classement, diffusion en direct, replays

## Les 5 niveaux

| # | Niveau | Compétence travaillée |
|---|---|---|
| 1 | Le terrier du Lapin Blanc | déplacements, lecture de la grille |
| 2 | Le thé du Chapelier fou | premiers combats, parade au bon moment |
| 3 | La forêt brumeuse | pathfinding en vision limitée, pièges cachés |
| 4 | Le labyrinthe de haies de la Reine | pièges à rythme, patrouilles, archères |
| 5 | Le croquet de la Reine de Cœur | boss en 3 phases (invocations, hérissons, charges) |

## Démarrage rapide

Prérequis : Python 3.12 ou plus récent. Depuis la racine du projet :

```bash
python -m venv .venv
.venv\Scripts\activate
python -m pip install -e ".[dev,server]"
python -m pytest
```

**Voir un bot jouer, sans serveur :**
```bash
python tools/local_runner.py --level 3 --seed 7 --delay 0.08
```

**Lancer le serveur** (copier d'abord `teams.example.json` en `teams.json` et changer les tokens) :
```bash
uvicorn wonderland.api.app:create_app --factory --host 0.0.0.0 --port 8000
```
- Écran public de test : http://localhost:8000/live (ou `/live?mode=all` pour la mosaïque)
- Documentation de l'API : http://localhost:8000/docs

**Connecter un bot :**
```bash
python sdk/python/bot.py --token VOTRE_TOKEN --level 1
```

## Organisation du dépôt

```
backend/wonderland/
├── engine/          moteur pur et déterministe (règles, IA des mobs, Reine, observation)
├── levels/          chargeur + niveaux JSON (data/level1..5.json)
├── runs/            protocole WebSocket, boucle de partie, RunManager (charge, déblocages)
├── services/        score, succès, classement
├── broadcast/       diffusion en direct (partie vedette, mosaïque, moments forts)
├── persistence/     base SQLite (parties, succès, replays, réglages admin)
├── replays.py       replays (graine + actions, re-simulés image par image)
└── api/             serveur FastAPI (bots, spectateurs, REST, admin, page /live)
sdk/python/          kit à distribuer aux équipes Python
sdk/typescript/      kit à distribuer aux équipes TypeScript / Angular
tools/               runner local, bot de référence, répétition générale
tests/               160 tests (moteur, niveaux gagnables, réseau, services, admin)
docs/                ARCHITECTURE.md (conception initiale), OPERATIONS.md (fiche du jour J)
```

Tous les réglages d'équilibrage du moteur sont dans `backend/wonderland/engine/rules.py`,
ceux du score dans `backend/wonderland/services/scoring.py`.

## Avancement

### Fait

| Domaine | Contenu | Vérifié par |
|---|---|---|
| Moteur | déplacements, combat, parade avec télégraphe, tirs, pièges périodiques et cachés, brume et brouillard, objets, mort, temps limite | tests unitaires |
| Mobs | 4 IA (poursuite, patrouille, erratique, archère) + la Reine de Cœur en 3 phases | tests + bot de référence |
| Niveaux | 5 niveaux 20×20 au format JSON, pièges variant selon la graine (anti hard-code) | le bot de référence gagne chaque niveau sur plusieurs graines |
| Réseau | WebSocket des bots, délai par tick, mesure des latences (détection du jeu manuel) | tests + parties réelles |
| Charge | 1 entraînement + 1 campagne par équipe, cooldown, plafond global | répétition : 10 parties simultanées |
| Succès | 16 succès dont les 5 demandés (tous les mobs, tous les chapeaux, moins de 15 min, mourir partout, Reine battue par les pièges) | tests |
| Score et classement | score de partie, classement (niveau max, score de campagne, succès, rapidité) | tests + parties réelles |
| Direct | partie la plus avancée mise en avant, mosaïque, moments forts, page de test `/live` | navigateur, 3 campagnes simultanées |
| Replays | enregistrement léger et re-simulation exacte | tests |
| Admin | jeu figé, classement figé, second indice, annonces, arrêt de parties, remise à zéro | tests + serveur réel |
| Kits joueurs | SDK Python, SDK TypeScript (navigateur + Node) | parties réelles |
| Exploitation | répétition générale, fiche du jour J (`docs/OPERATIONS.md`) | répétition exécutée |

### Reste à faire

| Priorité | Tâche | Détail |
|---|---|---|
| Haute | Front Angular de l'écran public | remplacer la page de test `/live` ; format des messages décrit dans `broadcast/hub.py` |
| Haute | Pixel art et cartes | dessiner les niveaux (Unity envisagé) et ajouter un export vers le format JSON des niveaux |
| Haute | Règles du jeu pour les joueurs | document distribué aux équipes : actions, orientation, parade, pièges, armes, format de l'observation |
| Haute | Projet Angular prébuild | intégrer `sdk/typescript/angular/` dans un vrai projet `ng new` et le compiler (non testé à ce jour) |
| Moyenne | Équilibrage | niveaux 4 et 5 encore faciles, écarts de score faibles ; à régler après un playtest |
| Moyenne | Playtest humain | vérifier que les succès sont atteignables en 2 h avec les seuls indices |
| Moyenne | Infrastructure du jour J | machine serveur, IP fixe sur le réseau local, port 8000 ouvert dans le pare-feu |
| Basse | Nom du boss | trancher entre « Reine Rouge » et « Reine de Cœur » dans les textes |
| Basse | Code final des équipes | option : faire envoyer le code des bots en fin d'événement pour vérification par le jury |
| Basse | Mise à jour de `docs/ARCHITECTURE.md` | il décrit la conception initiale, certains détails ont évolué |
