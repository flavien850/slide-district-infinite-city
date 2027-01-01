# Fuji Drift — North Shore Edition

Ce dépôt publie **Fuji Drift uniquement**. Le jeu reste basé sur le moteur original TypeScript + Three.js et conserve son paysage détaillé du mont Fuji, ses matériaux, son éclairage, ses reflets, ses effets et ses paramètres de rendu.

## Jouer

https://flavien850.github.io/slide-district-infinite-city/

Le site affiche directement Fuji Drift : il n'y a plus de menu de choix entre plusieurs jeux.

## Améliorations de cette édition

- Menu de course réorganisé en sections **Race / Garage / Tuning / Settings**, inspiré de l'organisation des menus de jeux de drift, sans reprendre les villes ni les graphismes de Night for Drift.
- Huit épreuves : North Shore GP, Cedar Switchback, Lakefront Run, Village Drift, Shrine Descent, Fuji Crest Run, Cherry Lane Sprint et Upper Cedar Pass. Les sprints utilisent des secteurs du réseau routier existant ; ce sont de nouveaux défis chronométrés, pas de nouvelles routes 3D.
- Garage avec sept préparations R34 : Street Spec, Drift Spec, Time Attack, Touge Club, Rally Spec, Midnight Runner et Widebody GT. Les nouveaux packs rallye et widebody ajoutent des éléments 3D procéduraux (éclairage, protections, ailes et pièces latérales) avec leurs propres peintures et réglages. Elles partagent toujours le modèle de base R34 ; ce ne sont pas sept carrosseries indépendantes.
- Réglages persistants de puissance, adhérence, direction et freinage, appliqués aussi à la voiture en cours de session.
- Nettoyage des ressources GPU lorsque le kit carrosserie est changé, pour éviter d'accumuler des géométries et matériaux dans le garage.
- Les records des sprints sont conservés localement dans le navigateur. Le classement vérifié d'origine reste réservé à la boucle complète.

## Comment fonctionne le dépôt

Le projet source original est fourni par [diffusionstudio/fuji-drift](https://github.com/diffusionstudio/fuji-drift), sous licence MIT. Pour éviter de copier des centaines de mégaoctets de modèles 3D et de textures dans l'API GitHub, le workflow récupère cette version amont épinglée, reconstitue le patch à partir des fragments base64 de `patches/`, lance les tests, compile le jeu et publie le résultat dans la branche `gh-pages`.

### Modifier le jeu

Les modifications de cette édition sont réunies dans les fragments `patches/fuji-enhancements.part*.b64` (base64 d'un patch gzip). Pour lire le patch source :

```bash
cat patches/fuji-enhancements.part*.b64 | base64 -d | gzip -dc > fuji-enhancements.patch
```

Le patch initial est complété par trois scripts : `patches/fuji-night-update.py` ajoute les nouveaux événements et profils de conduite, `patches/fuji-night-menu.py` applique le nouveau style et les kits 3D, et `patches/fuji-night-qa.py` ajoute les tests de contenu et le contrôle Chromium. Pour retrouver le code source amont localement :

```bash
git clone https://github.com/diffusionstudio/fuji-drift.git fuji-drift
cd fuji-drift
git checkout 1423094572624e815fd35fd1c2f613bd3a3d7a18
cat ../slide-district-infinite-city/patches/fuji-enhancements.part*.b64 | base64 -d | gzip -dc | patch -p1
npm ci
npm test
npm run dev
```

Le workflow de publication est `.github/workflows/deploy.yml`. Il publie uniquement le client web statique ; les tableaux de scores en ligne qui nécessitent un serveur ne sont pas exécutés par GitHub Pages. Les records des trois épreuves sprint sont locaux au navigateur.

## Limites à connaître

Les sept préparations utilisent le même modèle 3D détaillé de R34 fourni par le projet Fuji Drift, avec des kits, peintures et comportements différents. Pour proposer de vraies carrosseries indépendantes (S15, RX-7, Supra, etc.), il faudra intégrer de nouveaux modèles 3D sous licence compatible ; je ne les présente pas comme déjà disponibles. Les nouveaux sprints sont des parcours chronométrés sur le réseau routier Fuji existant, pas de nouvelles routes 3D. Le style des menus s'inspire des codes des jeux de drift, mais les graphismes et villes de Night for Drift ne sont pas repris.

## Licence

Le code de Fuji Drift amont est distribué sous MIT. Les notices et crédits amont sont conservés dans le projet téléchargé au moment de la compilation.
