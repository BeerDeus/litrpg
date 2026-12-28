# Les Registres de Cendre

## Mise en ligne (Hostinger)
1. hPanel → Sites web → Tableau de bord → Avancé → Git → « Continue with GitHub ».
2. Choisir ce dépôt, branche `main`, dossier vide (racine du site ou sous-domaine).
3. Chaque push redéploie. Activer le SSL (nécessaire pour la synchro entre appareils).

PHP 7.4+. Aucune base de données. Les sauvegardes distantes sont dans `data/` (inaccessible depuis le web).
