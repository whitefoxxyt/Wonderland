# Wonderland — les 25 succès et comment les réaliser

> ⚠️ **Document réservé à l'organisation : c'est la solution du jeu.** Ne pas le distribuer.
> Les équipes ne voient que l'énigme (et le second indice s'il est révélé depuis `/admin`).

Source de vérité : `backend/wonderland/services/achievements/definitions.py`.
Bot qui les réalise tous : `tools/bots/perfect_bot.py`, enchaîné par `tools/perfect_run.py`.

**Total : 25 succès, 1 960 points.** Le classement compte le **nombre** de succès
(à égalité : l'équipe qui a atteint ce nombre en premier).

## Rappels utiles pour comprendre les stratégies
- Un déplacement bloqué (mur, ennemi) **tourne** Alice sans la faire bouger : c'est ainsi qu'on vise.
- Un ennemi en `WINDUP` frappe au tick suivant la case devant lui. `PARRY` ce tick-là : coup bloqué
  et ennemi `STUNNED` 2 ticks (sauf la Reine, qui n'est jamais étourdie par une parade de coup).
- Sortir de la case visée fait aussi rater le coup.
- Les pièges blessent **tout le monde** (Reine comprise, ×2). Les pièges « à rythme » indiquent
  `active_this_turn` et `next_active_in` : marcher dessus quand ils sont éteints ne coûte rien.
- La Reine ne marche jamais sur un piège, sauf quand elle **charge** : une charge qui se termine
  sur un piège actif l'étourdit dessus. Parer une charge l'étourdit 3 ticks là où elle s'arrête.

## Progression (6 succès)

| Succès | Condition | Énigme | Comment faire | Pts |
|---|---|---|---|---|
| **Dans le terrier** | Gagner le niveau 1 | Tout commence par une chute, et un lapin pressé à suivre. | Plus court chemin vers la sortie, en attendant que les 3 pièges à rythme soient éteints. | 10 |
| **Un thé très, très fou** | Gagner le niveau 2 | Quittez la table avant que le thé ne refroidisse… | Aller à la sortie en parant les coups armés des loirs et lièvres. | 25 |
| **Sortir du brouillard** | Gagner le niveau 3 | Celui qui ne voit qu'à trois pas doit pourtant trouver la lisière. | Explorer les cases `?` (garder la même cible d'exploration pour éviter les allers-retours), contourner les pièges révélés. | 50 |
| **Plus fort que les haies** | Gagner le niveau 4 | Les murs sont verts, taillés au cordeau… | Plus court chemin, attendre que les pièges à rythme s'éteignent, parer les flèches. | 75 |
| **Audience royale** | Gagner le niveau 5 (vaincre la Reine) | Une couronne tombe, et personne n'a perdu la tête. | Corps-à-corps : la Reine arme son coup (WINDUP), on pare, on frappe entre deux coups ; parer ses charges et ses hérissons. | 150 |
| **La fin du conte** | Gagner une campagne (5 niveaux d'affilée) | Un seul souffle, du terrier jusqu'au trône. | Un bot qui sait gagner chaque niveau, sans jamais mourir. | 150 |

## Campagne (2 succès)

| Succès | Condition | Énigme | Comment faire | Pts |
|---|---|---|---|---|
| **Je suis en retard !** | Campagne gagnée en moins de 900 ticks au total | Le Lapin consulte sa montre : un quart d'heure… | Ne pas faire de détours (pas de chasse aux objets) : le bot de référence la boucle en ~350 ticks. | 150 |
| **Code propre** | Campagne gagnée sans action invalide ni dépassement de délai | Le Lapin déteste attendre, et ne comprend que les mots justes. | Toujours renvoyer une action valide, rapidement (pas de calcul trop lourd par tick). | 100 |

## Exploration (7 succès)

| Succès | Condition | Énigme | Comment faire | Pts |
|---|---|---|---|---|
| **Collectionneur de chapeaux** | Ramasser les 5 chapeaux (un par niveau, cumulable sur plusieurs parties) | Le Chapelier sème ses couvre-chefs… | Ajouter les `HAT` visibles aux objectifs avant la sortie. Chapeaux : N1 (14,5), N2 (17,2), N3 (13,9), N4 (13,5), N5 (9,1). | 100 |
| **Bois-moi** | Ramasser une potion en étant blessé | Une petite fiole, une étiquette tentante… | Niveau 2 : se laisser toucher une fois (ne pas parer), puis aller sur la potion (3,9). | 25 |
| **Il est toujours six heures** | Niveau 2 : rester 6 ticks sur la case (11,9) | À cette table, l'heure s'est arrêtée ; une chaise vous attend… | Entrer dans la salle de la table par (11,10), aller en (11,9), puis `WAIT` (ou `PARRY`) 6 ticks sans bouger. | 50 |
| **Le sourire sans le chat** | Niveau 3 : 3 `WAIT` d'affilée sur la case (10,2) | Un sourire flotte là où le brouillard est le plus épais… | Aller au centre de la brume du nord (10,2) et faire exactement `WAIT` 3 fois (une parade casse la série). | 75 |
| **Tout droit, sans hésiter** | Gagner le niveau 4 sans jamais repasser sur une case | Dans le dédale vert, ne marchez jamais deux fois dans vos propres pas. | Plus court chemin en interdisant les cases déjà visitées ; face à un piège ou un ennemi : attendre/combattre sur place, jamais de détour ni d'esquive. | 100 |
| **Pas de deux** | Niveau 4 : marcher 5 fois sur un piège pendant qu'il est éteint | Les pièges de la Reine respirent… | Se placer à côté d'un piège à rythme ; quand `active_this_turn` est faux, monter dessus, redescendre au tick suivant ; recommencer 5 fois. | 75 |
| **Plus mort que vif** | Mourir au moins une fois dans chacun des 5 niveaux (cumulable) | Pour connaître chaque recoin du pays, il faut parfois y laisser sa peau. | Une partie d'entraînement par niveau : rester sur un piège ou se laisser frapper sans parer. | 50 |

## Combat (8 succès)

| Succès | Condition | Énigme | Comment faire | Pts |
|---|---|---|---|---|
| **Qu'on leur coupe la tête !** | Gagner les niveaux 2, 3, 4 et 5 sans laisser un seul ennemi en vie (cumulable) | Comme dirait la Reine : personne ne doit rester debout derrière vous. | Avant la sortie : chasser chaque ennemi connu ; au niveau 3, explorer tout le brouillard ; au niveau 5, tuer les gardes **avant** de donner le coup de grâce à la Reine (sous 5 PV elle n'invoque plus). | 100 |
| **Le lièvre ne court plus** | Tuer un lièvre de mars | Il est fou comme un lièvre en mars… | Niveau 2 : parer son coup armé, puis frapper. | 25 |
| **Sans une égratignure** | Gagner le niveau 2 sans perdre un PV | Sortez du goûter aussi impeccable que votre nappe. | Parer **chaque** coup armé (ne jamais « échanger » un coup) et éviter les pièges. | 75 |
| **Garde royale** | 10 parades réussies dans une même partie | Dix fois le coup arrive, dix fois il rencontre l'acier. | Arrive naturellement au niveau 5 (la Reine et ses gardes frappent beaucoup). | 75 |
| **Riposte** | Tuer un ennemi au plus 3 ticks après l'avoir paré | Celui qui vient de frapper dans le vide est encore étourdi… | Parer (l'ennemi est étourdi 2 ticks) puis l'achever immédiatement. | 50 |
| **Pluie de sucre** | 5 ennemis tués au lance-sucres dans une même partie | Cinq morceaux de sucre, cinq silhouettes qui tombent. | Niveau 5 : ne pas toucher la Reine, abattre au lance-sucres les gardes qu'elle invoque (ils reviennent sans cesse). | 75 |
| **Tir à la carte** | Tuer une carte-archère avec un projectile | Tirer sur celle qui tire… | Niveau 4 : se placer dans la colonne sous l'archère (11,13), se tourner vers elle et tirer (ne pas l'achever au couteau). | 50 |
| **Retour à l'envoyeuse** | Niveau 5 : parer un hérisson de la Reine | Au croquet de la Reine, les balles ont des piquants… | Amener la Reine en phase 2 (≤ 12 PV) sans descendre sous 6 PV, rester aligné avec elle **à distance**, parer le hérisson quand il arrive à 1 case. | 50 |

## La Reine (2 succès)

| Succès | Condition | Énigme | Comment faire | Pts |
|---|---|---|---|---|
| **Partie de croquet truquée** | Vaincre la Reine sans jamais la frapper ni lui tirer dessus | La Reine ne regarde jamais où elle met les pieds… | Se placer juste **derrière un piège**, aligné avec la Reine de l'autre côté. Sa charge traverse le piège : soit elle s'y arrête (piège actif), soit on **pare** et elle reste étourdie… sur le piège, collée à nous. Elle y reste pour nous frapper (on pare) pendant que le piège lui inflige 2 dégâts tous les 3 ticks. Tuer les gardes au couteau est autorisé. | 200 |
| **Le couteau suffit** | Vaincre la Reine uniquement au couteau | Face à la couronne, un simple couteau à beurre… | Ne jamais tirer ; éviter qu'elle prenne des dégâts de piège (les dégâts de piège comptent aussi comme « non couteau »). | 150 |

## Ordre conseillé (≈ 1 h 30 pour une équipe solide)
1. **Socle (30 min)** : déplacements + plus court chemin + parade → niveaux 1 à 4, chapeaux au passage.
2. **Combat (20 min)** : gestion de la Reine → niveau 5, campagne, *Code propre*, *Je suis en retard*.
3. **Succès « idiots » rapides (15 min)** : mourir dans chaque niveau, *Bois-moi*, la chaise, le chat du Cheshire.
4. **Variantes (25 min)** : chasse complète, tir à la carte, pluie de sucre, hérisson, tout droit, pas de deux.
5. **Le défi (le reste)** : croquet truqué, le plus dur.

Le bot parfait obtient les 25 en ≈ 30 s de jeu par le réseau (une vingtaine de parties d'entraînement
et une campagne). Le seul succès aléatoire sur les cartes actuelles est **Partie de croquet truquée**
(environ 1 essai sur 10) : voir `docs/MAPS.md`.
