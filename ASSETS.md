# Ressources 3D, textures et licences

Les ressources binaires GLB, HDR et JPG ne sont pas incluses dans l'archive source. Elles sont téléchargées localement avec `npm run assets:download`, puis conservées dans `public/assets/`. Le jeu privilégie les copies locales et garde une version procédurale de secours si un fichier manque. Le rapport `public/assets/install-report.json` décrit chaque téléchargement réussi ou échoué.

Les licences ci-dessous correspondent aux indications des pages de ressources consultées. Garder les URL de source et les licences avec les fichiers téléchargés. Les modèles sont génériques : ils ne représentent pas des véhicules sous licence de constructeurs réels.

## Voitures jouables — 3DAssets.dev

| Modèle | Fichier local | Triangles indicatifs | Animations / remarques |
|---|---|---:|---|
| Coupé sportif à moteur central | `models/sports-car.glb` | 48 688 | roues, direction et ouvrants ; CC0 1.0 |
| Compacte sportive | `models/sport-hatch.glb` | 31 516 | CC0 1.0 |
| Berline premium | `models/premium-sedan.glb` | 31 180 | CC0 1.0 |
| Coupé sport JDM (Tevy) | `models/gt-coupe.glb` | 19 600 | CC0 1.0 ; orientation longitudinale détectée au chargement ; pivots et animations à valider |
| Berline sportive | `models/sport-sedan.glb` | 31 484 | 8 clips ; CC0 1.0 |
| SUV coupé | `models/coupe-suv.glb` | 31 452 | 8 clips ; CC0 1.0 |
| Cabriolet | `models/convertible.glb` | 29 056 | 8 clips ; CC0 1.0 |

Sources : `https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-sports-car-900de487`, `https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-hot-hatch-6b2d198f`, `https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-executive-saloon-4895d629`, `https://tevy.dev/models/supercar/v2/lod0.glb`, `https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-sports-saloon-2d5d5fdd`, `https://3dassets.dev/assets/car-park-and-road-vehicle-fleet-coupe-suv-1d7105aa` et `https://3dassets.dev/`.

## Circulation — 3DAssets.dev

- Bus urbain : `models/city-transit-bus.glb`, 6 292 triangles, `https://cdn.3dassets.dev/assets/20030/v1/model.glb`.
- Taxi : `models/yellow-taxi-cab.glb`, 30 464 triangles, `https://cdn.3dassets.dev/assets/32522/v1/model.glb`.
- Fourgon de livraison : `models/electric-delivery-van.glb`, 28 516 triangles, `https://cdn.3dassets.dev/assets/32525/v1/model.glb`.
- Moto de route : `models/blue-sport-bike.glb`, 4 764 triangles, animation de rotation des roues, `https://cdn.3dassets.dev/assets/18683/v1/model.glb`.

Les dimensions d'affichage sont mises à l'échelle par la boîte englobante du GLB. Les modèles sont chargés par petits lots ; des véhicules procéduraux restent présents pendant le téléchargement.

## Personnages animés — Tevy

- Casual Walker LOD1 : `models/casual-walker.glb`, environ 8 999 triangles.
- Hiker LOD1 : `models/hiker.glb`, environ 8 999 triangles.
- Road Worker LOD1 : `models/road-worker.glb`, environ 8 999 triangles.
- Casual Walker LOD0 : `models/casual-walker-lod0.glb`, environ 27 997 triangles.
- Road Worker LOD0 : `models/road-worker-lod0.glb`, environ 27 999 triangles.

Sources : `https://tevy.dev/models/casual-walker`, `https://tevy.dev/models/hiker`, `https://tevy.dev/models/road-worker`. Les fiches décrivent des rigs de 56 os et des animations idle/walk/wave/look-around, sous CC0 1.0. Le LOD0 est réservé à un petit nombre de personnages proches ; les passants lointains utilisent des modèles plus légers.

## Architecture et accessoires urbains — 3DAssets.dev

- Vitrine de librairie japonaise : `models/japanese-bookshop.glb`, 3 328 triangles, `https://cdn.3dassets.dev/assets/30058/v1/model.glb`, CC0 1.0. Source : kit Japanese School and City Street.
- Escalier extérieur japonais : `models/japanese-external-staircase.glb`, 1 324 triangles, dimensions annoncées 4,74 × 4,54 × 1,2 m, `https://cdn.3dassets.dev/assets/36413/v1/model.glb`, CC0 1.0.
- Lampadaire urbain : `models/modern-led-street-light.glb`, 828 triangles, dimensions annoncées 0,39 × 7,08 × 2,54 m, `https://cdn.3dassets.dev/assets/28261/v1/model.glb`, CC0 1.0. Source : `https://3dassets.dev/assets/battle-royale-town-and-airfield-street-lamp-d6bcc658`.
- Kit cônes/barrière/bollard : `models/construction-kit.glb`, `https://cdn.3dassets.dev/assets/35706/v1/model.glb`, CC0 1.0. Source : `https://3dassets.dev/assets/demolition-and-site-clearance-demolition-and-site-clea-8d85b72f`.
- Berline stationnée : `models/realistic-black-car.glb`, 31 484 triangles, `https://cdn.3dassets.dev/assets/32514/v1/model.glb`, CC0 1.0. Même modèle que la berline sportive du garage, utilisé comme véhicule statique de décor.

Les villes gardent leurs façades procédurales et leurs collisions. Les GLB ci-dessus viennent compléter certains secteurs, et ne remplacent pas tous les bâtiments.

## Textures PBR et éclairage

### Asphalte photogrammétrique ambientCG

L'installateur récupère l'archive `https://ambientcg.com/get?file=Asphalt030_1K-JPG.zip` depuis la fiche `https://ambientcg.com/view?id=Asphalt030`. Licence CC0 1.0. L'archive est extraite vers :

- `pbr/asphalt/Asphalt030_1K_Color.jpg` — couleur (sRGB).
- `pbr/asphalt/Asphalt030_1K_NormalGL.jpg` — normale OpenGL.
- `pbr/asphalt/Asphalt030_1K_Roughness.jpg` — rugosité.

La surface photogrammétrique annonce une couverture d'environ 2,2 × 2,2 m. Le jeu règle son tiling en fonction des dimensions de la chaussée. Si les trois cartes locales ne sont pas présentes, les cartes procédurales restent actives.

### HDRI Urban Street 01 — Poly Haven

- `hdri/urban-street-01.hdr` : `https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/urban_street_01_1k.hdr`.
- Source : `https://polyhaven.com/a/urban_street_01`.
- Licence CC0 1.0. Utilisé pour l'éclairage d'environnement et les réflexions. Un environnement studio intégré sert de secours.

## Limites et règles d'intégration

- Les ressources GLB/HDR/JPG sont facultatives et ne sont pas distribuées avec le code source. Le premier lancement reste jouable avec les modèles de secours, puis les ressources locales peuvent être installées.
- Les détails de collision sont définis séparément dans le moteur ; un GLB décoratif n'ajoute pas automatiquement une collision.
- La liste `reviewed_not_integrated` de `assets.json` contient des pistes non intégrées ; leur licence doit être vérifiée individuellement avant utilisation. Ne pas traiter une ressource simplement trouvée sur le Web comme libre sans page de licence explicite.
- Les modèles de véhicules sont des assets de jeu génériques, pas des scans constructeur ni des données physiques homologuées.


## Nouveaux modèles urbains CC0

- **Autobus à impériale** — [Bus Station and City Transit](https://3dassets.dev/assets/bus-station-and-city-transit-double-decker-bus-2c08dd6d), modèle GLB de 11,14 m, licence CC0 1.0 : `public/assets/models/double-decker-bus.glb`.
- **Banc urbain lumineux** — [Neon Dispatch: Cantilever transit bench](https://3dassets.dev/assets/neon-dispatch-cantilever-transit-bench), licence CC0 : `public/assets/models/neon-transit-bench.glb`.
- **Banc de parc bois et acier** — [City Park and Playground](https://3dassets.dev/assets/city-park-and-playground-park-bench-dfa5e953), licence CC0 : `public/assets/models/slatted-park-bench.glb`.
- **Abribus vitré** — [Bus Station and City Transit](https://3dassets.dev/assets/bus-station-and-city-transit-platform-shelter-unit-7cbe006a), licence CC0 : `public/assets/models/platform-shelter.glb`.
- **Station de recyclage** — [Neon Dispatch: Street recycling station](https://3dassets.dev/assets/neon-dispatch-street-recycling-station), licence CC0 : `public/assets/models/recycling-station.glb`.

Ces accessoires sont chargés en arrière-plan et remplacent des objets procéduraux aux dimensions proches. Les versions simples restent visibles si le téléchargement échoue.


## Modèles japonais haute définition et vie de rue

Le quartier Shinjuku utilise maintenant des GLB CC0 chargés depuis le manifeste local :
- **Izakaya Alley and Ramen Shop** et **Japanese School and City Street** pour donner de vraies silhouettes commerciales et des détails de façade au district.
- **Sakura japonais** (2 294 triangles), distributeurs japonais, lampadaires LED, bancs, abribus, recyclage et berlines stationnées.
- Les scènes statiques sont regroupées par matériau et les répétitions (arbres, lampes, mobilier, voitures garées) sont instanciées afin de contenir les appels de rendu.
- Les véhicules de circulation et du garage utilisent les modèles 3DAssets.dev CC0 en CDN CORS-compatible, puis leurs copies locales dans `public/assets/models`. Les URLs Mint.gg qui échouaient en CORS ont été retirées.

Les pages des ressources 3DAssets.dev indiquent une licence CC0 1.0 ; les assets téléchargés restent référencés dans `assets.json` et dans le manifeste du téléchargeur.

## Flotte haute densité et Shinjuku vivant (Tevy CC0)

Les liens du CDN 3DAssets.dev n'étaient pas résolus par le runner Chromium : les nouveaux GLB ont été migrés vers les ressources Tevy versionnées. Garage : supercar 159 952 triangles, berline 149 996, GT électrique 125 676, rallye 60 473, coupé classique 56 130, muscle car 54 908, compacte 46 170 et SUV 44 605. Le trafic utilise des LOD1 locaux.

La rue ajoute un cerisier en fleurs, des distributeurs japonais lumineux, lampadaires LED, bancs, abribus vitré, poubelles, façade d'izakaya, façade commerciale, tour résidentielle, immeuble étroit et climatiseurs extérieurs. Les modèles du catalogue sont sous licence CC0 1.0.
