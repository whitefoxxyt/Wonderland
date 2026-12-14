# Wonderland — règles du jeu (à distribuer aux équipes)

## Le but
**Débloquer les 25 succès du jeu.** C'est votre algorithme qui joue tout le jeu :
pendant une partie, vous ne touchez à rien, votre bot décide seul de chaque action.

Les succès sont cachés. Sur votre tableau de bord (`/equipe`), chacun n'apparaît que sous
la forme d'une **énigme**. À vous de deviner ce qu'elle demande, puis de l'apprendre à votre bot.
En cours de soirée, l'organisation peut révéler un second indice, plus clair.

**Classement** : nombre de succès débloqués. À égalité, l'équipe qui a atteint ce nombre
en premier passe devant.

## Une partie
- Votre bot se connecte au serveur avec le **token** de votre équipe.
- **Une seule partie à la fois par équipe** : en lancer une nouvelle remplace la partie en cours.
- Deux modes :
  - `practice` : un seul niveau, parmi ceux que vous avez débloqués (au début : le niveau 1).
    Gagner le niveau N débloque le niveau N+1. Vous pouvez fixer la graine (`seed`) pour rejouer
    exactement la même partie.
  - `campaign` : les 5 niveaux à la suite. Une mort termine la campagne.
- À chaque **tick**, le serveur envoie ce que voit Alice. Votre bot répond par **une** action.
  Trop lent (délai annoncé au début de la partie) ou action invalide = Alice attend.

## Les actions
| Action | Effet |
|---|---|
| `MOVE_UP` / `MOVE_DOWN` / `MOVE_LEFT` / `MOVE_RIGHT` | avance d'une case. Si la case est bloquée (mur, ennemi), Alice **se tourne** quand même dans cette direction |
| `ATTACK` | coup de couteau sur la case juste devant Alice |
| `SHOOT` | tir de lance-sucres dans la direction regardée (une fois l'arme trouvée), puis temps de recharge |
| `PARRY` | parade pendant ce tick : bloque les coups et les projectiles reçus |
| `WAIT` | ne fait rien |

## Ce qu'il faut savoir
- **Orientation** : `ATTACK` et `SHOOT` visent la direction regardée. Pour viser un ennemi
  adjacent, déplacez-vous vers lui : vous ne bougerez pas, mais vous vous tournerez.
- **Ennemis** : avant de frapper, un ennemi passe en état `WINDUP` (un point d'exclamation
  rouge sur l'écran). Il frappe au tick suivant. Une parade à ce moment-là bloque le coup et
  étourdit l'ennemi (`STUNNED`).
- **Pièges** : certains sont visibles, d'autres cachés et révélés quand on passe à côté.
  Certains s'allument et s'éteignent en rythme : l'observation indique quand.
- **Brume et brouillard** : dans la forêt, Alice ne voit qu'à quelques cases ; les cases jamais
  vues valent `?`.
- **Objets** : chapeaux, potions de soin, lance-sucres. On les ramasse en marchant dessus.
- **Mourir** n'est pas toujours une mauvaise nouvelle…

## Les 5 niveaux
1. Le terrier du Lapin Blanc
2. Le thé du Chapelier fou
3. La forêt brumeuse
4. Le labyrinthe de haies de la Reine
5. Le croquet de la Reine de Cœur

## Les écrans
- `http://SERVEUR:8000/equipe` : votre progression, votre partie en direct, vos énigmes.
- `http://SERVEUR:8000/classement` : le classement de toutes les équipes.
- `http://SERVEUR:8000/ecran` : l'écran public, avec la partie vedette et les moments forts.

Le détail du format de l'observation est dans le kit fourni : `sdk/python/bot.py`
ou `sdk/typescript/src/types.ts`.
