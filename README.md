# Fuji Drift — North Shore Edition

Ce dépôt publie **Fuji Drift uniquement**. Le jeu reste basé sur le moteur original TypeScript + Three.js et conserve son paysage détaillé du mont Fuji, ses matériaux, son éclairage, ses reflets, ses effets et ses paramètres de rendu.

## Jouer

https://flavien850.github.io/slide-district-infinite-city/

Le site affiche directement Fuji Drift : il n'y a plus de menu de choix entre plusieurs jeux.

## Améliorations de cette édition

- Menu de course réorganisé en sections **Race / Garage / Tuning / Settings**, inspiré de l'organisation des menus de jeux de drift, sans reprendre les villes ni les graphismes de Night for Drift.
- Huit circuits fermés avec des géométries de route distinctes : **North Shore GP**, Cedar Sprint, Lakefront Run, Village Drift, Shrine Descent, Fuji Crest Run, Cherry Lane Sprint et Upper Cedar Pass. Chaque sélection charge sa propre spline, recalcule la longueur du tour et reconstruit la chaussée, la caméra et la physique sur ce tracé. Les circuits partagent toujours le même environnement paysager Fuji/Kawamori ; ce ne sont pas huit cartes de monde séparées.
- Garage avec sept voitures sélectionnables : **Skyline GT-R R34**, Silvia S15, Supra A80, RX-7 FD, Lancer Evo IX, NSX NA1 et GR86 Widebody. Le R34 conserve son GLB d'origine ; les six autres carrosseries sont des modèles 3D procéduraux originaux créés en géométrie Three.js, avec silhouettes, dimensions, roues et réglages distincts. Le showroom permet de tourner et zoomer sur la voiture sélectionnée.
- Mode **Free Roam** : départ depuis la ville de Kawamori, puis conduite libre entre les quartiers et les routes du mont Fuji, sans chrono, score ni reset automatique en cas de conduite à contresens. Le centre-ville, les quartiers résidentiels, les garages et la zone industrielle disposent de rues asphaltées, trottoirs, marquages, éclairage, commerces, immeubles, mobilier urbain et détails de voirie. Les collisions des bâtiments et clôtures ont été resserrées pour réduire les faux blocages. Les massifs de fleurs sont traversables et ralentissent seulement la voiture.
- Chantier praticable avec grue, échafaudages, conteneurs, matériaux, pelleteuse et rampe de lancement. La rampe modifie réellement la hauteur du terrain et permet un saut quand elle est prise avec assez de vitesse.
- Nettoyage des ressources GPU lorsque le kit carrosserie est changé, pour éviter d'accumuler des géométries et matériaux dans le garage.
- Les records des sept variantes sont conservés localement par épreuve dans le navigateur. Le classement vérifié d'origine reste réservé au North Shore GP.

## Comment fonctionne le dépôt

Le projet source original est fourni par [diffusionstudio/fuji-drift](https://github.com/diffusionstudio/fuji-drift), sous licence MIT. Pour éviter de copier des centaines de mégaoctets de modèles 3D et de textures dans l'API GitHub, le workflow récupère cette version amont épinglée, reconstitue le patch à partir des fragments base64 de `patches/`, lance les tests, compile le jeu et publie le résultat dans la branche `gh-pages`.

### Modifier le jeu

Les modifications de cette édition sont réunies dans les fragments `patches/fuji-enhancements.part*.b64` (base64 d'un patch gzip), puis complétées par les scripts d'édition du jeu. Pour lire le patch source :

```bash
cat patches/fuji-enhancements.part*.b64 | base64 -d | gzip -dc > fuji-enhancements.patch
```

Le patch initial est complété par les scripts `patches/fuji-night-update.py` (profils de conduite), `patches/fuji-night-menu.py` (menu et kits 3D), `patches/fuji-night-qa.py` (tests et contrôle Chromium), `patches/fuji-free-roam.py` (conduite libre), `patches/fuji-city-district.py` (ville et rampe), `patches/fuji-fast-start.py` (chargement) et `patches/fuji-gameplay-upgrades.py` (épreuves, collisions, fleurs et showroom 3D) et `patches/fuji-real-cars-tracks.py` (sept nouveaux tracés fermés et six nouvelles carrosseries procédurales). Pour retrouver le code source amont localement :

```bash
git clone https://github.com/diffusionstudio/fuji-drift.git fuji-drift
cd fuji-drift
git checkout 1423094572624e815fd35fd1c2f613bd3a3d7a18
cat ../slide-district-infinite-city/patches/fuji-enhancements.part*.b64 | base64 -d | gzip -dc | patch -p1
npm ci
npm test
npm run dev
```

Le workflow de publication est `.github/workflows/deploy.yml`. Il publie uniquement le client web statique ; les tableaux de scores en ligne qui nécessitent un serveur ne sont pas exécutés par GitHub Pages. Les records des sept départs alternatifs restent séparés et stockés localement dans le navigateur.

## Limites à connaître

Le R34 utilise son modèle GLB d'origine ; les six autres voitures sont des carrosseries procédurales Three.js et non des scans haute fidélité ou des GLB officiels sous licence. Les huit tracés sont des circuits fermés indépendants au niveau de la géométrie routière, intégrés au même terrain et au même environnement Fuji/Kawamori ; ils ne représentent pas huit cartes complètes ou des circuits réels homologués. L'achat/déblocage avec économie n'est pas encore implémenté. Free Roam utilise la boucle Fuji principale et les rues de Kawamori. Les collisions physiques ont été affinées dans la ville, mais les éléments naturels hors de cette zone ne sont pas tous des obstacles. Le chantier et la rampe sont modélisés dans le monde existant, sans simulation complète de dommages ni intérieurs visitables. Le style des menus s'inspire des codes des jeux de drift, sans reprendre les graphismes ni les villes de Night for Drift.

## Licence

Le code de Fuji Drift amont est distribué sous MIT. Les notices et crédits amont sont conservés dans le projet téléchargé au moment de la compilation.
