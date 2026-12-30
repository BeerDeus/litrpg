# Zone blanche

## Mise en ligne (Hostinger)
1. hPanel → Sites web → Tableau de bord → Avancé → Git → « Continue with GitHub ».
2. Choisir ce dépôt, branche `main`, dossier vide (racine du site ou sous-domaine).
3. Chaque push redéploie. Activer le SSL (nécessaire pour la synchro entre appareils).

PHP 7.4+. Aucune base de données. Les sauvegardes distantes sont dans `data/` (inaccessible depuis le web).

## Crédits
- [Three.js](https://threejs.org) 0.188, licence MIT (`assets/vendor/LICENSE-three.txt`).
- Contours des départements : [@svg-maps/france.departments](https://github.com/VictorCazanave/svg-maps), CC BY 4.0, simplifiés.
