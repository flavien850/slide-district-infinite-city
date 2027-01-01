# Fuji Drift — North Shore Edition

Ce dépôt publie **Fuji Drift uniquement**. Le jeu reste basé sur le moteur original TypeScript + Three.js et conserve son paysage détaillé du mont Fuji, ses matériaux, son éclairage, ses reflets, ses effets et ses paramètres de rendu.

## Jouer

https://flavien850.github.io/slide-district-infinite-city/

Le site affiche directement Fuji Drift : il n'y a plus de menu de choix entre plusieurs jeux.

## Améliorations de cette édition

- Menu de course réorganisé en sections **Race / Garage / Tuning / Settings**, inspiré de l'organisation des menus de jeux de drift, sans reprendre les villes ni les graphismes de Night for Drift.
- Huit épreuves en tour complet : North Shore GP, Cedar Switchback, Lakefront Run, Village Drift, Shrine Descent, Fuji Crest Run, Cherry Lane Sprint et Upper Cedar Pass. Chaque épreuve part d'un secteur différent puis réalise la boucle entière du Fuji.
- Garage avec sept préparations R34 : Street Spec, Drift Spec, Time Attack, Touge Club, Rally Spec, Midnight Runner et Widebody GT. Les nouveaux packs rallye et widebody ajoutent des éléments 3D procéduraux (éclairage, protections, ailes et pièces latérales) avec leurs propres peintures et réglages. Elles partagent toujours le modèle de base R34 ; ce ne sont pas sept carrosseries indépendantes.
- Mode **Free Roam** : départ depuis la ville de Kawamori, puis conduite libre entre les quartiers et les routes du mont Fuji, sans chrono, score ni reset automatique en cas de conduite à contresens. Le centre-ville, les quartiers résidentiels, les garages et la zone industrielle disposent de rues asphaltées, trottoirs, marquages, éclairage, commerces, immeubles, mobilier urbain et détails de voirie. Les bâtiments urbains et les clôtures du chantier ont des collisions dédiées.
- Chantier praticable avec grue, échafaudages, conteneurs, matériaux, pelleteuse et rampe de lancement. La rampe modifie réellement la hauteur du terrain et permet un saut quand elle est prise avec assez de vitesse.
- Nettoyage des ressources GPU lorsque le kit carrosserie est changé, pour éviter d'accumuler des géométries et matériaux dans le garage.
- Les records des sept variantes sont conservés localement par épreuve dans le navigateur. Le classement vérifié d'origine reste réservé au North Shore GP.

## Comment fonctionne le dépôt

Le projet source original est fourni par [diffusionstudio/fuji-drift](https://github.com/diffusionstudio/fuji-drift), sous licence MIT. Pour éviter de copier des centaines de mégaoctets de modèles 3D et de textures dans l'API GitHub, le workflow récupère cette version amont épinglée, reconstitue le patch à partir des fragments base64 de `patches/`, lance les tests, compile le jeu et publie le résultat dans la branche `gh-pages`.

### Modifier le jeu

Les modifications de cette édition sont réunies dans les fragments `patches/fuji-enhancements.part*.b64` (base64 d'un patch gzip). Pour lire le patch source :

```bash
cat patches/fuji-enhancements.part*.b64 | base64 -d | gzip -dc > fuji-enhancements.patch
```

Le patch initial est complété par cinq scripts : `patches/fuji-night-update.py` ajoute les profils de conduite, `patches/fuji-night-menu.py` applique le style et les kits 3D, `patches/fuji-night-qa.py` ajoute les tests et le contrôle Chromium, `patches/fuji-free-roam.py` transforme les épreuves en tours complets et ajoute la conduite libre, et `patches/fuji-city-district.py` construit la ville de Kawamori et la rampe de saut. Pour retrouver le code source amont localement :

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

Les sept préparations utilisent le même modèle 3D détaillé de R34 fourni par le projet Fuji Drift, avec des kits, peintures et comportements différents. Pour proposer de vraies carrosseries indépendantes (S15, RX-7, Supra, etc.), il faudra intégrer de nouveaux modèles 3D sous licence compatible ; je ne les présente pas comme déjà disponibles. Les huit épreuves sont des variantes de départ sur la même boucle continue modélisée de North Shore : ce ne sont pas huit réseaux de routes 3D indépendants. Free Roam couvre la boucle Fuji et les rues de Kawamori. Les collisions sont définies pour les bâtiments et les clôtures du secteur urbain ; les arbres et les éléments naturels hors de cette zone ne sont pas tous des obstacles physiques. Le chantier et la rampe sont modélisés dans le monde existant, mais il ne s'agit pas encore d'une simulation complète de dommages ou d'intérieurs visitables. Le style des menus s'inspire des codes des jeux de drift, mais les graphismes et villes de Night for Drift ne sont pas repris.

## Licence

Le code de Fuji Drift amont est distribué sous MIT. Les notices et crédits amont sont conservés dans le projet téléchargé au moment de la compilation.
