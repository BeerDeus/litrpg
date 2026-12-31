# Zone blanche (LitRPG web)

Livre dont tu es le héros, en épisodes, avec scènes 3D (Three.js). HTML/CSS/JS navigateur + PHP (`save.php`). **Pas de Node, pas de build, pas de GitHub Actions** : Hostinger déploie le repo tel quel à chaque push sur `main`.

## Règle n°1 : aucun spoil
Le propriétaire est le seul lecteur. Ne jamais raconter l'intrigue, les fins, les secrets ou les énigmes dans le chat, les messages de commit ou les noms de branche. Un synopsis d'accroche est permis. Les spoils vont dans `docs/BIBLE-SPOILERS.md` et `books/`.

## Ajouter des épisodes
1. Demander le rapport de lecture (bouton « Copier le rapport pour Claude ») : il contient les remarques et l'état codé de la partie (base64 : drapeaux, variables, objets, compétences).
2. Lire `docs/BIBLE-SPOILERS.md` (vérités, plan des saisons, fils ouverts).
3. Créer `books/zone-blanche/epNN.txt` (scènes préfixées `eNN_`, première scène avec `+ seuil`), l'ajouter à `episodes` dans `meta.json`, et remplacer le `! asuivre` du dernier épisode par `! episode -> eNN_debut`. La partie en cours reprend là.
4. `node tools/verif.js` : 0 erreur, aucune scène jamais visitée, aucun blocage ; combats autour de 80-100 % (attentif) et 35-90 % (moyen).
5. Contrôler l'affichage en 390 px, puis push.

Plus de 50 épisodes prévus, 10 à 15 min chacun (~2 000 à 2 500 mots lus), chacun finit sur une accroche. Ton : sombre, tendu, humour sec, moments épiques. Le héros est « tu », masculin, `{nom}` = prénom choisi, nom de famille Vidal.

## Écriture
Le propriétaire a trouvé la première version pleine de tournures bizarres. Avant de livrer, relire chaque phrase comme quelqu'un qui la découvre.
- Phrases complètes et naturelles, dont on comprend tout de suite le sujet. Pas de raccourci poétique, pas d'objet à qui l'on prête des sentiments pour faire un bon mot, pas d'énumération qui mélange deux idées.
- Une comparaison par scène au plus, et seulement si elle aide à voir. Pas d'aphorisme en fin de paragraphe, pas de « ce n'est pas X, c'est Y » à répétition.
- Dialogues construits : chaque réplique répond à la précédente, chacun veut quelque chose et en cache une partie. Le héros parle et pose les questions que le lecteur se pose.
- Voix : Mado populaire et directe (avale les « ne ») ; Théo bavard ; Inès sèche, vouvoie ; Yanis courtois, ironique ; Bertrand affable ; le Commis cérémonieux ; le Système administratif.
- Logique : vérifier qui sait quoi, qui possède quoi et quelle heure il est selon les embranchements. L'action des ép. 1 à 4 tient en trois jours, du 29 au 31 décembre 2027.

## Règles de jeu
**Aucune indication au joueur** : pas de marquage des annexes, des choix débloqués, des stats testées, des chances, des objets importants, des points à toucher, ni d'aide de combat. Pas de journal, de codex ni de récapitulatif ; chaque info passe une fois ; pas de retour en arrière. Statut, sac et carnet vierge restent consultables. Préférer les réponses tapées (`! saisie`, avec beaucoup de variantes) aux choix débloqués quand il s'agit de se souvenir. Énigmes corsées mais jamais bloquantes : l'échec mène ailleurs, parfois moins bien.

## Format des scènes
    === e01_id
    titre: …        decor: nom        son: nom        rythme: pose | note
    + op args       (+1 = une fois par partie)
    ?(cond) paragraphe conditionnel (marche aussi devant >, >>, --, ~, %)
    > fenêtre du Système        >> fenêtre pâle
    -- Nom : réplique           ~ Nom : SMS          (Toi = le héros)
    % effet
    @ point [si cond] -> cible  (objet touchable du décor : la scène devient une fouille)
    * libellé [si cond] [jet sens 9] [prix 300] -> cible / cible_si_échec
    ! combat ennemi -> victoire / fuite
    ! saisie réponse|variante -> ok / ko      (#cendre = nombre de morts)
    ! aller cond -> cible · ! nom -> cible · ! mort épitaphe
    ! episode -> e02_debut · ! asuivre · ! fin id Titre
Une ligne = un paragraphe, révélé au toucher. `rythme: pose` = tout d'un coup, panneau haut (moments forts). `rythme: note` = légende d'une fouille, la caméra ne bouge pas, un seul choix « Continuer » qui revient.
Effets `+` : set unset echo (survit à la mort) var vaut eveil rang xp pv pvmax mana repos or force agilite sens volonte obj perd comp offre titre seuil (point de retour).
Conditions : `a & !b | c`, `obj:x`, `vu:scene`, `echo:x`, `comp:x`, `porte:x`, `titre:x`, `var>=n`, `cendre>=n` (morts). `! aller` et `?()` sont évalués avant les effets de la scène, les choix après.
Effets `%` : decor · perso Nom+Nom (ou -) · monstre id pose · pose x · objet id · plan proche|loin|haut|sol · son · bruit · secousse n · flash #c · rouge · gris · noir · jour · coeur n|stop.

## 3D (`assets/3d/`)
`monde.js` (rendu, caméra, gestes) · `decors-ville.js`, `decors-colline.js` · `personnages.js` (PERSOS : clé = nom affiché dans les répliques) · `creatures.js` (poses) · `objets.js` (à prendre en main ; `emettre('x')` déclenche `evenements.x` de `meta.json`) · `outils.js` (matières, contours, textures). Aucune image : tout est modélisé en code. Three.js est vendu dans `assets/vendor/` (bundle minifié de three 0.188).
Icône de l'app : rendue par `node tools/icone.js` (scène `tools/icone.html`) vers `assets/icones/`, seules images du site.
Captures : `node tools/galerie.js <dossier> decor:quai fouille:quai:0:0 perso:rue:Inès monstre:tunnel:controleur:lourd objet:montre:0:3.14`.

## Combats
Intentions : lourd → esquiver · rapide → parer · garde → feinter · sort → frapper. Le texte `tell` et la posture 3D doivent permettre de la deviner sans la nommer. `faible` / `resiste` : fer, froid, ombre, son, feu.
