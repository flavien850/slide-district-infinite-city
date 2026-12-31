# État de validation — NIGHT FOR DRIFT

Dernière mise à jour : 31 décembre 2026  
Branche de travail active : `shinjuku-realism-overhaul`  
Branche `main` préservée ; aucune publication de la refonte en production.

## Résumé de validation actuel

| Contrôle | État observé |
|---|---|
| Source et tests Node.js | Dernier run terminé sur une révision intermédiaire : 238/245 tests réussis. Les 7 échecs concernaient les anciennes assertions de menu pendant le déplacement du showroom dans l’accueil. Les assertions et le balisage ont depuis été réalignés. |
| Assets CC0 | Le dernier run n'a pas atteint cette étape, car les tests s'étaient arrêtés avant. |
| Build Vite | À revalider sur la révision actuelle. |
| Smoke test Chromium | À revalider sur la révision actuelle. |
| Publication GitHub Pages | Non effectuée depuis cette branche. |
| Fusion vers `main` | Non effectuée pour la passe Shinjuku. |

Dernier run intermédiaire : https://github.com/flavien850/slide-district-infinite-city/actions/runs/53014147864  
Dernier contrôle Chromium entièrement vert sur l'ancienne version de référence : https://github.com/flavien850/slide-district-infinite-city/actions/runs/52967530467

**Ne pas traiter cette refonte comme validée tant que le workflow complet de la révision actuelle n'a pas terminé le build et Chromium.** La réussite de l'ancien run sur `main` ne certifie pas cette nouvelle interface.

## Accueil NIGHT FOR DRIFT — nouvelle référence graphique

L'accueil a été restructuré d'après la planche de référence fournie :
- bandeau supérieur avec identité NIGHT FOR DRIFT, voiture 3D sélectionnée et panneau « À propos du jeu » ;
- rangée de trois cartes pour les menus, le garage et les voitures ;
- rangée de quatre cartes pour les circuits, la conduite, les villes et la météo ;
- rangée inférieure pour les modes, la progression, l'ambiance et l'appel à jouer ;
- raccourcis lisibles dédiés aux petits écrans.

Le canvas 3D et le sélecteur de voiture restent les vrais éléments du jeu, déplacés entre l'accueil et le panneau de course. Les raccourcis utilisent les actions déjà présentes : garage, sélection de voitures, modes de jeu, villes libres, carrière et options. La progression affichée est liée au profil local du joueur.

Le smoke test Chromium a été adapté pour vérifier les dimensions du bandeau, la présence du véhicule 3D, les trois rangées de cartes, les raccourcis mobiles et le retour de course vers l'accueil. Ces nouveaux contrôles restent **en attente d'un run vert**.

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
