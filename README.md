# NIGHT FOR DRIFT — Neon Drift Experience

Jeu de conduite et de drift 3D nocturne pour navigateur, inspiré de l'expérience de drift de **Night for Drift** (Two Cups Games). Le projet s'appuie sur le moteur de conduite déjà présent dans ce dépôt et conserve ses outils de diagnostic, ses circuits, son garage, sa physique par roue et ses tests automatisés.

Référence de conception : <https://playhop.com/fr/app/night-for-drift-408791>. Les éléments observés dans les fiches publiques du jeu servent de guide d'expérience ; les modèles, textures, sons, circuits et interfaces du présent projet sont des créations originales ou des ressources tierces utilisées selon leurs licences. Le projet n'est ni affilié à Two Cups Games ni une copie des fichiers propriétaires du jeu original.

## Démarrer sur Chromebook / Linux

1. Active l'environnement Linux dans les paramètres ChromeOS.
2. Installe Node.js **22.12 ou plus récent** (npm est inclus) : <https://nodejs.org/>.
3. Décompresse ce projet dans « Fichiers Linux ».
4. Ouvre Terminal, place-toi dans le dossier du jeu puis lance :

```bash
chmod +x run-linux.sh
./run-linux.sh
```

5. Le lanceur installe si nécessaire les dépendances, vérifie le code, exécute les tests, compile le site puis démarre la version de production locale.
6. Ouvre <http://127.0.0.1:4173> dans Chrome. Garde le terminal ouvert ; `Ctrl+C` arrête le serveur.

Ne double-clique pas sur `index.html` et ne sers pas le dossier source avec Python : les imports npm doivent être compilés par Vite.

## Démarrer sur Windows

Installe Node.js 22.12+, décompresse le projet puis double-clique sur `run-windows.bat`. Le navigateur ouvre `http://127.0.0.1:4173` après la compilation.

## Ressources 3D et textures PBR

Les fichiers binaires GLB/HDR/JPG ne sont pas inclus dans le ZIP source, afin de garder celui-ci léger. Après le premier démarrage, ouvre un second Terminal dans le dossier du jeu et exécute :

```bash
npm run assets:install
```

Cette commande télécharge les ressources puis reconstruit automatiquement `dist/`, afin que la version prévisualisée les utilise immédiatement. Pour seulement télécharger sans rebâtir, utilise `npm run assets:download`. L'installateur récupère sept voitures jouables, les véhicules de trafic (bus urbain et à impériale, taxi, fourgon, moto), les personnages animés et leurs LOD, les accessoires japonais, les bancs 3D, un abribus vitré, une station de recyclage, le kit de chantier, le lampadaire, l'HDRI urbain et six séries photogrammétriques 1K pour les matériaux routiers et urbains. Les fichiers sont installés sous `public/assets/`.

Chaque téléchargement est vérifié (signature GLB/HDR, structure ZIP, signatures JPEG, taille). Le rapport est écrit dans `public/assets/install-report.json`. Les ressources manquantes sont marquées comme échec, mais ne bloquent pas le jeu : des maillages et matériaux procéduraux de secours restent visibles. Il faut une connexion Internet pour installer les dépendances npm et les ressources distantes.

Les détails de sources et licences sont dans [`ASSETS.md`](ASSETS.md), [`assets.json`](assets.json) et [`ATTRIBUTION.txt`](ATTRIBUTION.txt).

## Commandes de développement et de validation

```bash
npm run check             # syntaxe JS/MJS, entrée HTML et manifestes
npm test                  # tests unitaires / régressions
npm run build             # compilation optimisée dans dist/
npm run preview           # serveur de prévisualisation (4173)
npm run dev               # serveur de développement (5173)
npm run assets:download   # télécharger les ressources sans rebâtir
npm run assets:install    # télécharger les ressources puis reconstruire dist/
npm run test:browser      # test de fumée Chromium + captures
```

## Fonctionnalités techniques conservées et mises en avant

- Conduite automobile avec propulsion, transmission, différentiel, transfert de charge, adhérence par roue, patinage, dérive, températures et usure des pneus.
- Carrosserie 3D, roues indépendantes, fumée et traces de pneus.
- Chocs orientés, point d'impact, déformation de carrosserie stylisée, dégâts moteur/freins/suspensions/alignement et réparation au garage.
- Quartiers urbains, route alpine et circuits générés par streaming.
- Matériaux PBR procéduraux de secours, ressources photogrammétriques et modèles CC0 lorsqu'ils sont disponibles.
- HDRI/PMREM et reflets environnementaux ; matériaux humides et pluie.
- Cycle jour/coucher de soleil/nuit et météo sèche/pluie.
- Caméra de poursuite avec translation latérale et inclinaison contrôlée pendant les grandes dérives.
- Garage 3D et réglages : moteur, grip, différentiel, suspensions, freins, poids, hauteur, carrossage, déport, jantes, peinture et éléments aérodynamiques.
- Interface responsive, commandes clavier et tactile, diagnostic de chargement et export du rapport technique.

## Contrôles

- `Z` / flèche haut : accélérer
- `S` / flèche bas : freiner
- `Q` / flèche gauche : tourner à gauche
- `D` / flèche droite : tourner à droite
- `Espace` : frein à main
- `F` : phares
- `R` : replacer la voiture
- `Échap` : pause

Le menu permet de régler le sens de direction, la boîte, le moment de la journée, la météo, la qualité graphique et le volume audio.

## Publication GitHub Pages

Le workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) installe les dépendances, lance les vérifications/tests, télécharge les ressources CC0 facultatives, compile avec Vite puis publie uniquement `dist/` sur `gh-pages` depuis `main`.

URL actuelle du site : <https://flavien850.github.io/slide-district-infinite-city/>.

## État et limites

Les tests automatisés couvrent la physique, les collisions, les dégâts, les régressions de chargement, l'installateur d'assets, les façades, les décors de ville, les détails de circuit et le mapping des commandes. Ils ne remplacent pas un test visuel sur chaque GPU. Le build de production et le smoke test Chromium doivent réussir sur la révision considérée avant de la déclarer validée.

La carrosserie endommagée utilise une déformation de sommets stylisée, pas une simulation d'éléments finis. Les reflets utilisent PMREM/HDRI et matériaux humides, pas du ray tracing. Les faisceaux nocturnes sont des couches transparentes approximant la diffusion volumétrique, pas une simulation volumétrique physique. Le projet vise une expérience web fluide et optimisée, pas une simulation physique professionnelle certifiée.
