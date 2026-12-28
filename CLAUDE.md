# Les Registres de Cendre (LitRPG web)

Livres dont vous êtes le héros. HTML/CSS/JS navigateur + PHP (`save.php`). **Pas de Node, pas de build, pas de GitHub Actions** : Hostinger déploie le repo tel quel à chaque push sur `main`.

## Règle n°1 : aucun spoil
Le propriétaire est le seul lecteur. Ne jamais raconter l'intrigue, les fins, les secrets ou les énigmes dans le chat, les messages de commit ou les noms de branche. Un synopsis d'accroche est permis. Les spoils vont dans `docs/BIBLE-SPOILERS.md` et `books/`.

## Ajouter un tome
1. Demander les remarques du lecteur (bouton « Copier le rapport pour Claude »).
2. Lire `docs/BIBLE-SPOILERS.md`.
3. Créer `books/tomeN/` (`meta.json` + `.txt`), l'ajouter à `books/index.json`.
4. Vérifier : `node tools/verif.js tomeN` (outil de dev uniquement) : 0 erreur, aucune scène jamais visitée hors énigmes, aucun blocage.
5. Contrôler l'affichage en 390 px de large, puis push.

Cibles : plusieurs heures de jeu (viser plus long que le tome I, ~24 000 mots, 365 scènes), choix aux conséquences différées, savoirs (`echo`) qui ouvrent des choix après une mort, 5 fins ou plus, combats lisibles.

## Format des scènes
    === id
    titre: …        decor: nom (assets/art.js)     son: vent|pluie|feu|taverne|goutte|caveau|cloche|aube
    + op args       (+1 = une fois par partie)
    ?(cond) paragraphe conditionnel
    > message système
    * libellé [si cond] [jet esprit 9] [prix 3] -> cible / cible_si_échec
    ! combat ennemi -> victoire / fuite
    ! saisie réponse|variante -> ok / ko
    ! aller cond -> cible
    ! mort épitaphe
    ! fin id Titre
Une ligne = un paragraphe. **Aucune indication au joueur** : pas de marquage des quêtes annexes, des choix débloqués, des stats testées, des chances aux dés, ni d'aide de combat. **Aucun rappel de savoir** : stats et sac consultables, mais pas de codex, journal, succès ni récapitulatif dans le texte ; chaque info passe une fois ; le carnet ne contient que ce que le lecteur écrit. Préférer les réponses tapées (`! saisie`) aux choix débloqués quand il s'agit de se souvenir. Les annexes (détours qui reviennent au chemin principal) sont des choix comme les autres et coûtent le même temps.
Effets : set unset echo var vaut xp pv pvmax encre repos or vigueur adresse esprit obj perd classe codex succes veilleuse.
Conditions : `a & !b | c`, `obj:x`, `classe:x`, `vu:scene`, `echo:x`, `var>=n`, `cendre>=n` (nombre de morts).
Un `! aller` est évalué avant les effets de la scène. Les `?()` aussi.

## Combats
Intentions : lourd → esquiver · rapide → parer · garde → feinter · sort → frapper. Le texte `tell` doit permettre de la deviner sans la nommer.
