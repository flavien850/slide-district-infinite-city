# État de validation — NIGHT FOR DRIFT

Dernière mise à jour : 31 décembre 2026  
Branche de travail : `night-for-drift-rebuild`  
Référence : jeu navigateur Night for drift — Two Cups Games / Yandex app 408791.

## Résumé de validation

| Contrôle | État observé |
|---|---|
| Vérification des sources JavaScript/MJS | Réussie sur le dernier workflow |
| Suite Node.js | **205 tests réussis, 0 échec** sur le dernier workflow terminé |
| Installation des ressources CC0 | Réussie |
| Compilation Vite optimisée | Réussie |
| Installation Chromium | Réussie |
| Smoke test navigateur Chromium complet | En cours de correction ; dernier run arrivé à 17 parcours validés puis bloqué sur l’actionnabilité Playwright du bouton d’ouverture des portes du garage |
| Publication / GitHub Pages | Ignorée volontairement sur cette branche |
| Fusion vers `main` | Non effectuée |

Dernier workflow de test : https://github.com/flavien850/slide-district-infinite-city/actions/runs/52961458994  
Workflow précédent et rapport détaillé : https://github.com/flavien850/slide-district-infinite-city/actions/runs/52960685322

**Ne pas considérer la validation navigateur comme entièrement verte tant qu'un workflow ne termine pas le smoke test complet.** Le rapport du workflow précédent confirme toutefois que les 17 premiers parcours ont réussi et ne signale aucune erreur de console.

## Parcours Chromium déjà validés

Le run `52960685322` a validé les points suivants avant d'atteindre le dernier test du garage :

- Carrousel du menu centré sur desktop et mobile (cinq onglets, actif au centre, aucun débordement à 375 px).
- Prévisualisation de voitures GLB dans le menu, dont un modèle de 151 722 triangles et 258 maillages.
- Modèle local Night Runner CC0 importé.
- Navigation CARS / RACE / TUNING / PAINT / FAST RACE et accès au garage.
- Quartier japonais de nuit : 568 maillages décoratifs, 16 obstacles/colliders autour du réseau réel.
- Chargement du Shinjuku réel à partir des couches PLATEAU, avec 20 tuiles d'orthophoto, routes PBR et bâtiments.
- Accélérateur clavier ; frein normal sur Espace ; frein à main distinct sur Maj.
- Boîte manuelle 1 → 2 → 1 ; changement de caméra ; direction et marche arrière.
- Showroom GLB interactif et changement de véhicule, avec quatre pivots de roues distincts sur le modèle contrôlé.

La capture d'échec montre le bouton **OUVRIR PORTES** visible dans l'onglet Carrosserie. Le problème se produit pendant le contrôle Playwright de stabilité du bouton alors que le showroom 3D continue de tourner. Le test a été modifié pour contrôler d'abord la visibilité et l'activation, forcer le clic, puis vérifier que l'état `car.panelState.doors` change réellement. Le nouveau run est en cours.

## Moteur, scène et contenu

La branche comporte :
- moteur Three.js, simulation véhicule à quatre roues, adhérence, transfert de charge, freinage, marche arrière, direction et frein à main ;
- effets de fumée et de traces de pneus, dégâts visuels et système de score/combo ;
- garage 3D : performance, hauteur de caisse, carrossage, déport, jantes, peinture, carrosserie et aérodynamique ;
- catalogue de 12 silhouettes de véhicules génériques sous licences libres référencées dans `ASSETS.md` et `assets.json` ;
- décor urbain japonais avec routes/bâtiments réels PLATEAU, orthophotos, mobilier de rue, façades et enseignes nocturnes ;
- parcours de montagne sinueux, zone portuaire et variantes de circuits ;
- texture d'asphalte PBR sombre et mate destinée à éviter les routes blanches/brillantes dans le district nocturne.

## Commandes PC

Le mapping retenu reprend les commandes publiées pour la version 408791 :
- `↑` : accélérer ;
- `← / →` : tourner ;
- `↓` ou `Espace` : frein normal ;
- `Maj` : frein à main indépendant (commande supplémentaire conservée pour le pilotage avancé) ;
- `ZQSD` et `WASD` restent disponibles selon le clavier ;
- `Alt / Ctrl` : rapports de boîte manuelle.

Le frein normal et le frein à main sont testés séparément. La marche arrière via `S` est également conservée.

## Performance et limites restantes

Un échantillon de diagnostic Chromium précédent a mesuré environ **27,6 FPS** sur un canvas 960×540 en qualité élevée pendant le chargement de la scène PLATEAU. C'est une mesure ponctuelle dans le runner CI, pas une garantie de performance sur tous les appareils. L'optimisation du nombre de matériaux, des appels de rendu, de l'ombre et des couches urbaines reste importante pour les GPU intégrés.

Le chargement de certaines couches PLATEAU et HDRI peut continuer en arrière-plan après le lancement ; les géométries locales et les matériaux procéduraux assurent un fallback. La végétation urbaine réelle peut être indisponible sur certains runs sans bloquer la scène.

Les tests ne certifient pas :
- une parité pixel-à-pixel avec le jeu propriétaire ;
- une physique identique à la simulation Unity originale ;
- 60 FPS sur tous les GPU ;
- l'ensemble des navigateurs, résolutions et appareils mobiles ;
- un classement en ligne partagé (la branche fournit un profil/progression locale).

## Lancement local

Node.js 22.12+ et npm sont requis.

Linux / Chromebook :
```bash
chmod +x run-linux.sh
./run-linux.sh
```

Windows : lancer `run-windows.bat`.

Installer les ressources et reconstruire :
```bash
npm run assets:install
```

Le serveur local de production utilise `http://127.0.0.1:4173`.

## Séparation des branches

La refonte reste sur `night-for-drift-rebuild` et dans la pull request brouillon #1. Le workflow saute la publication pour cette branche. `main` et le site public n'ont pas été remplacés.


## Passe réalisme Shinjuku — branche `shinjuku-realism-overhaul`

- Ajout d'une population de 14 à 22 piétons animés dans la scène Shinjuku réelle, avec leur origine verticale alignée sur l'altitude de la chaussée PLATEAU.
- Ajout de 7 véhicules IA maximum qui circulent dans les deux sens le long de l'axe de la route locale, avec vitesse relative du joueur et collisions actives.
- Remplacement des liens de voitures Mint.gg bloqués par des modèles CC0 3DAssets.dev servis par CDN et téléchargés localement.
- Ajout d'un chargeur de vie urbaine : sakuras instanciés, distributeurs, lampadaires, bancs, abribus, recyclage, voitures garées et scènes japonaises Izakaya / école.
- Les grands GLB statiques sont fusionnés par matériau ; les objets répétés passent par `InstancedMesh`.
- Marquages de chaussée, passage piéton, grilles d'évacuation et plaques d'égout ajoutés autour du départ.
- Validation visuelle et Chromium à lancer sur le commit de cette branche. Les chiffres de performance et la fidélité visuelle restent à mesurer après chargement des nouveaux modèles ; aucun résultat n'est présumé avant le workflow.

## Migration des modèles haute densité vers Tevy CC0
- Suppression du CDN inaccessible `cdn.3dassets.dev`.
- Garage : modèles Tevy LOD0, dont une supercar à 159 952 triangles et une berline à 149 996 triangles.
- Trafic : fichiers LOD1 locaux pour berlines, GT, supercar, SUV, taxi, fourgon, bus et scooter.
- Shinjuku : sakura, distributeurs, lampadaires, bancs, abribus, poubelles, izakaya, façades, tour résidentielle et climatiseurs.
- Validation du téléchargement binaire, du build et de Chromium restant obligatoire.
