# SLIDE DISTRICT — Infinite City

Projet de drift 3D modulaire pour navigateur, construit avec Three.js et Vite. La ville est générée par secteurs ; une voiture et un environnement de secours sont affichés immédiatement ; les modèles facultatifs se chargent en arrière-plan. Le panneau de diagnostic affiche les étapes, les sources, les durées, les erreurs et les bascules vers les modèles de secours.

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

Cette commande télécharge les ressources puis reconstruit automatiquement `dist/`, afin que la version prévisualisée les utilise immédiatement. Pour seulement télécharger sans rebâtir, utilise `npm run assets:download`. L'installateur récupère sept voitures jouables, les véhicules de trafic (bus urbain et à impériale, taxi, fourgon, moto), les personnages animés et leurs LOD, les accessoires japonais, les bancs 3D, un abribus vitré, une station de recyclage, le kit de chantier, le lampadaire, l'HDRI urbain et six séries photogrammétriques 1K : Asphalt030, Asphalt033, Concrete047A, Bricks105, Ground107 et AsphaltDamage001 (cartes couleur, normale OpenGL et rugosité), pour l’asphalte, le béton, les façades en brique, le sol de chantier et les réparations de route. Les fichiers sont installés sous `public/assets/`.

Chaque téléchargement est vérifié (signature GLB/HDR, structure ZIP, signatures JPEG, taille). Le rapport est écrit dans `public/assets/install-report.json`. Les ressources manquantes sont marquées comme échec, mais ne bloquent pas le jeu : des maillages et matériaux procéduraux de secours restent visibles. Il faut une connexion Internet pour installer les dépendances npm et les ressources distantes.

Les détails de sources et licences sont dans [`ASSETS.md`](ASSETS.md), [`assets.json`](assets.json) et [`ATTRIBUTION.txt`](ATTRIBUTION.txt). Les modèles consultés sont génériques et n'ont pas d'affiliation constructeur.

## Commandes de développement et de validation

```bash
npm run check             # syntaxe JS/MJS, entrée HTML et manifestes
npm test                  # tests unitaires / régressions
npm run build             # compilation optimisée dans dist/
npm run preview           # serveur de prévisualisation (4173)
npm run dev               # serveur de développement (5173)
npm run assets:download   # télécharger les ressources sans rebâtir
npm run assets:install    # télécharger les ressources puis reconstruire dist/
```

## Diagnostic de chargement

Depuis le menu, ouvre « Voir le chargement et les erreurs ». Chaque étape donne son état, sa durée, le détail de la source, la progression lorsqu'elle est disponible et le modèle de secours utilisé. Le panneau affiche aussi les erreurs JavaScript/WebGL et propose l'export d'un rapport JSON. Une ressource distante en retard ne bloque pas la voiture de secours ni la ville procédurale.

## Rendu et performances

- **Auto / Économie** : profil initial prudent pour Chromebook et ordinateurs modestes ; résolution interne réduite, pas d'ombres coûteuses, moins de piétons et de trafic.
- **Équilibré** : ombres, bloom modéré et plus de passants.
- **Élevé** : distance de rendu, ombres et effets plus élevés, prévu pour PC avec GPU dédié.
- **Ultra** : distance de rendu et résolution supérieures, bloom plus marqué et davantage de trafic/piétons ; réservé aux GPU puissants.
- Secteurs proches générés progressivement ; secteurs éloignés libérés.
- Fenêtres, arbres, lampes, marquages et petits objets répétitifs instanciés.
- Modèles LOD0 limités aux personnages proches ; LOD1 et silhouettes légères au loin.
- Voitures GLB et accessoires chargés par lots ; matériaux partagés et ressources libérées avec les secteurs.

## Systèmes du jeu

- Propulsion, transmission, différentiel, transfert de charge, adhérence par roue, patinage, dérive, températures et usure des pneus.
- Carrosserie 3D, roues indépendantes, fumée et traces de pneus.
- Chocs orientés, point d'impact, déformation de carrosserie stylisée, dégâts moteur/freins/suspensions/alignement et réparation au garage.
- Quartiers de Tokyo, Paris, Los Angeles et route alpine, générés par streaming : câbles aériens et climatiseurs de rue à Shinjuku, corniches et façades commerçantes parisiennes, palmiers et vitrines de Downtown LA, glissières de sécurité sur les secteurs alpins.
- Vitrines de rez-de-chaussée, encadrements, auvents et corniches créés en meshes instanciés pour densifier les façades sans multiplier les appels de rendu.
- Mode circuit avec vibreurs de virage rouge/blanc, grille de départ/arrivée et portique ; les secteurs alpins ajoutent des glissières façon route de montagne/touge.
- Matériaux PBR procéduraux de secours ; six séries photogrammétriques couleur/normale/rugosité pour l’asphalte, le béton, la brique, les gravats et les réparations de chaussée. Deux scènes GLB CC0 ajoutent des poches architecturales japonaises.
- HDRI/PMREM et reflets environnementaux ; les matériaux asphaltés renforcent rugosité, métal et clearcoat sous la pluie.
- Bloom réglé selon le jour, le crépuscule, la nuit et la pluie ; étalonnage colorimétrique cinématographique avec ombres froides, hautes lumières chaudes et vignettage léger.
- Faisceaux nocturnes à deux couches transparentes instanciées pour une diffusion volumétrique légère, sans coût de véritables volumes 3D.
- Façades de ville soulignées par des bandes néon instanciées ; l'intensité des fenêtres et des néons suit le cycle jour/nuit.
- Pluie composée de traînées inclinées, avec densité adaptée au profil graphique ; fumée de pneus avec transparence et dissipation calculées pour chaque particule.
- Caméra de poursuite avec légère translation latérale et inclinaison contrôlée pendant les grandes dérives.
- Peintures de carrosserie avec métal plus riche, vernis plus net et intensité des reflets HDR renforcée sur les modèles compatibles.
- Piétons, voitures, bus, taxis, fourgons, motos, chantiers, rampes, barrières et mobilier urbain.
- Cycle jour/coucher de soleil/nuit et météo sèche/pluie.

## Contrôles

- `Z` / flèche haut : accélérer
- `S` / flèche bas : freiner
- `Q` / flèche gauche : tourner à gauche
- `D` / flèche droite : tourner à droite
- Le menu permet de choisir le sens normal ou inversé de la direction ; la correction inversée est activée par défaut.
- `Espace` : frein à main
- `F` : phares
- `R` : replacer la voiture
- `Échap` : pause

## Publication GitHub Pages

Le workflow [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) installe les dépendances, lance les vérifications/tests, télécharge les ressources CC0 facultatives, compile avec Vite puis publie uniquement `dist/`.

Le dépôt doit exister avant publication. Crée un dépôt public vide `slide-district-infinite-city` dans le compte `flavien850`, envoie les fichiers du projet sur `main`, Le workflow publie le contenu compilé de `dist/` sur `gh-pages`, puis crée ou met à jour automatiquement le site GitHub Pages avec cette branche. Il nécessite la permission de workflow **Pages: write**. Le connecteur GitHub utilisé ici ne propose pas l'API de création d'un dépôt neuf ; le dépôt `elunea-ai` ne doit pas être modifié.

URL attendue après publication : `https://flavien850.github.io/slide-district-infinite-city/`.

## État et limites

Les tests automatisés couvrent la physique, les collisions, les dégâts, les régressions de chargement, l'installateur ZIP/PBR, les nouvelles façades, les décors de ville, les détails de circuit et le mapping des commandes (67 tests passent dans la dernière vérification). Ils ne remplacent pas un test visuel sur chaque GPU. Le build de production doit être exécuté sur la machine cible ou dans GitHub Actions après installation de Three.js et Vite.

La carrosserie endommagée utilise une déformation de sommets stylisée, pas une simulation d'éléments finis. Les reflets utilisent PMREM/HDRI et matériaux humides, pas du ray tracing. Les faisceaux sont des couches transparentes approximant la diffusion volumétrique, pas une simulation volumétrique physique. Les modèles importés sont combinés à la géométrie procédurale et à l'instanciation : le jeu gagne en richesse visuelle, mais ne prétend pas encore au photoréalisme AAA.


### Circuits, circulation et sensations de conduite
- Quatre tracés sélectionnables : Tokyo Expressway, Paris Ring, Los Angeles Grand Prix et Alpine Touge. Le choix du circuit synchronise la ville, le point de départ et la mini-carte.
- Collisions entre le joueur et le trafic avec boîtes orientées, séparation des carrosseries, échange d'impulsion et dégâts selon la vitesse d'impact.
- Sept silhouettes de secours pour les voitures du garage et sept profils de trafic (berline, compacte, taxi, fourgon, bus, moto et coupé).
- Traînées périphériques progressives et champ de vision dynamique pour mieux ressentir la vitesse.
- Repères 3D de quartier : passerelle piétonne à Shinjuku, terrasse de café à Paris, station-service à Los Angeles et falaises rocheuses alpines.
