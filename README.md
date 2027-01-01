# Night Drive Hub

Le dépôt publie un écran d'accueil qui lance deux jeux de conduite dans le navigateur :

- **Fuji Drift** : circuit de montagne au pied du mont Fuji.
- **Raphael Drive** : conduite libre dans une ville néon, garage et défis.

## Jouer

Après le déploiement GitHub Pages, ouvre :

https://flavien850.github.io/slide-district-infinite-city/

Choisis un jeu avec son bouton. Le bouton « Retour au choix des jeux » arrête le jeu affiché et revient au menu.

## Publication

Le workflow `.github/workflows/deploy.yml` télécharge les sources publiques, applique les réglages nécessaires à l'hébergement statique, construit les deux jeux, assemble le site et publie le résultat dans la branche `gh-pages`.

Sources originales :
- Fuji Drift : https://github.com/diffusionstudio/fuji-drift
- Raphael Drive : https://github.com/raphaelaxiom/raphael-drive

Les projets sources sont conservés séparément pour éviter de mélanger leurs dépendances et ressources. Les deux dépôts déclarent une licence MIT. Les versions utilisées sont récupérées depuis leur branche `main` à chaque publication.

## Modifications futures

Pour modifier le code des jeux de façon durable dans ton propre espace GitHub, crée une copie (fork) de chaque dépôt source, puis remplace les deux URL de clonage dans le workflow par celles de tes copies. Les fichiers d'accueil et de publication de ce hub sont déjà modifiables directement ici.

Le dépôt conserve également l'historique de son ancien jeu ; le site publié utilise maintenant Night Drive Hub.
