# NIGHT FOR DRIFT — Plan de refonte intégrale

> Document de pilotage établi après comparaison des deux enregistrements fournis le 31 décembre 2026. La vidéo actuelle dure 1 min 34 ; la vidéo de référence dure 3 min 45. Ce plan couvre le produit entier : présentation, garage, véhicules, conduite, environnements, modes, audio, performances et validation.
>
> Règle de travail : aucun lot n'est considéré terminé sur la seule présence de code. Il faut une vérification dans Chromium, des captures comparables et un test de non-régression.

## Diagnostic issu des vidéos

### Jeu actuel — enregistrement de 1 min 34
- 00:00–00:14 : menu sombre à deux colonnes. La voiture de présentation occupe une petite zone de prévisualisation ; le véhicule n'est pas le point focal de l'écran.
- 00:16–00:20 : transition de lancement presque entièrement noire, alors que le HUD est déjà présent.
- 00:20–00:32 : apparition de la zone de départ. Le décor paraît vide et fermé ; des surfaces murales très proches dominent le cadre.
- 00:32–01:08 : le véhicule reste petit dans l'image. Le bord de route, les grands murs, des pièces rouges posées au sol et les surfaces peu détaillées cassent l'illusion d'une vraie rue.
- 01:08–01:34 : la vue répète la même zone sans que la profondeur de ville, la circulation et les détails de chaussée forment un environnement crédible. La fumée et les halos lumineux sont parfois trop envahissants par rapport à la silhouette de la voiture.

### Vidéo de référence — enregistrement de 3 min 45
- 00:00–00:35 : le garage 3D est le fond principal du menu. Une voiture entière, de grande taille, est montrée sous un éclairage d'atelier ; les roues, la face avant, le vitrage, la peinture et les éléments de tuning restent visibles. La navigation par catégories est intégrée à la présentation du véhicule.
- 00:35–00:50 : les choix de ville et de circuit ont une prévisualisation visuelle propre. Les cartes ne sont pas de simples lignes de texte.
- 00:55–02:25 : conduite sur une route de campagne lisible, avec chaussée texturée, ligne centrale, accotements, relief, talus et arbres. La caméra montre la voiture en entier ; la dérive, les roues, le score, le régime et la vitesse restent compréhensibles.
- 02:25–03:05 : la personnalisation garde la voiture au centre et présente des pièces de carrosserie sélectionnables, plutôt que des réglages purement abstraits.
- 03:15–03:45 : la ville nocturne possède une vraie profondeur : immeubles habités, vitrines chaudes, arbres, mobilier, chaussée large et perspective de boulevard.

### Écart à combler
La différence n'est pas seulement le nombre de polygones. La référence relie le garage, la sélection des contenus et la conduite dans une même direction artistique ; le jeu actuel sépare trop les écrans, montre trop peu la voiture et ne donne pas encore assez de matière aux environnements.

---

## Priorités de livraison

- **P0 — Stabilité et chargement :** aucune transition noire, aucun véhicule sélectionné qui retombe silencieusement sur le modèle de secours, pas de circuit déclaré prêt avant l'affichage d'une scène jouable.
- **P1 — Présentation :** menu principal immersif, showroom 3D plein écran, garage, navigation et choix des circuits.
- **P2 — Contenu 3D :** flotte automobile, pièces de tuning, circulation, façades et accessoires de ville.
- **P3 — Conduite :** physique, caméra, HUD, effets et audio.
- **P4 — Mondes :** circuits et villes différenciés, routes et météo.
- **P5 — Finition :** optimisation par matériel, accessibilité, sauvegarde et validation multi-résolutions.

## Backlog détaillé

### A. Socle technique et chargement — P0
- [ ] A01 — Uniformiser tous les chargeurs GLB : Meshopt, Draco et KTX2, y compris les chargeurs de véhicules, piétons, trafic, accessoires et tuiles urbaines.
- [ ] A02 — Ajouter un contrôle de disponibilité de chaque ressource locale avant de l'afficher dans le catalogue.
- [ ] A03 — Distinguer visuellement « modèle haute définition chargé », « chargement » et « modèle de secours ».
- [ ] A04 — Ne jamais marquer une session prête avant que le sol, la route, la voiture, la caméra et le HUD soient visibles.
- [ ] A05 — Remplacer l'écran noir de transition par un écran de chargement illustré avec progression réelle, nom de la zone et astuces de conduite.
- [ ] A06 — Créer un point de départ de secours propre à chaque circuit, avec sol et route visibles avant l'arrivée des détails.
- [ ] A07 — Afficher les erreurs de ressources avec une action de nouvelle tentative ; conserver le jeu jouable en cas de panne externe.
- [ ] A08 — Centraliser les manifestes, licences, dimensions, axes, pivots, tailles et niveaux de détail des modèles.
- [ ] A09 — Prévenir les doubles chargements et libérer proprement textures, géométries, matériaux, workers et rendus WebGL.
- [ ] A10 — Ajouter des tests de chargement effectif, pas uniquement des tests qui vérifient la présence d'une chaîne dans le code.

### B. Direction artistique et navigation — P1
- [ ] B01 — Définir une identité visuelle unique : typographie, couleurs, panneaux, icônes, animations, états actifs et transitions.
- [ ] B02 — Transformer l'accueil en showroom de garage 3D plein écran, avec la voiture comme point focal.
- [ ] B03 — Installer la navigation principale dans une barre de catégories claire : Race, Cars, Tuning, Paint, Garage, Career et Options.
- [ ] B04 — Conserver le showroom visible pendant la navigation, avec panneaux translucides et contenu contextuel.
- [ ] B05 — Construire un vrai catalogue de voitures sous forme de cartes visuelles avec prix, classe, transmission, puissance et statut de propriété.
- [ ] B06 — Remplacer les choix de circuits uniquement textuels par des fiches de lieux avec image/aperçu 3D, longueur, type, météo et difficulté.
- [ ] B07 — Refaire le choix des villes avec une fiche d'identité propre à chaque destination.
- [ ] B08 — Refaire les écrans Fast Race, Drift, Free Roam, Time Challenge et Career pour expliquer clairement leurs objectifs.
- [ ] B09 — Refaire l'écran Options : commandes, caméra, qualité, audio, météo et accessibilité.
- [ ] B10 — Refaire l'écran de carrière : crédits, voitures possédées, records, statistiques et progression.
- [ ] B11 — Refaire le menu Pause : reprendre, redémarrer, paramètres rapides, changer caméra, garage et quitter.
- [ ] B12 — Ajouter des transitions cohérentes entre garage, choix de circuit, chargement, course, résultats et retour au menu.
- [ ] B13 — Assurer une mise en page contrôlée en 1920×1080, 1920×1200, 1366×768, 960×540, tablette et mobile.

### C. Garage et personnalisation — P1/P2
- [ ] C01 — Élargir le showroom et cadrer automatiquement toute la voiture sans couper les roues ni le toit.
- [ ] C02 — Créer un atelier lisible : sol en béton texturé, marquages de zone, murs, établis, armoires, pneus, jantes, outils, affiches et trophées.
- [ ] C03 — Ajouter un éclairage de studio à plusieurs sources, des ombres de contact et des reflets maîtrisés sur la peinture.
- [ ] C04 — Ajouter des vues avant, arrière, latérale et trois-quarts, plus rotation et zoom contrôlés.
- [ ] C05 — Ajouter des catégories de pièces : pare-chocs avant/arrière, bas de caisse, capot, ailes, aileron, diffuseur, échappement, rétroviseurs et optiques.
- [ ] C06 — Afficher le résultat des pièces immédiatement sur le modèle 3D, sans recharger toute la scène.
- [ ] C07 — Améliorer jantes et pneus : dimensions, déport, finition, profil, flanc et rotation.
- [ ] C08 — Ajouter peinture métallisée, nacrée, mate, satinée, carbone et finitions bicolores.
- [ ] C09 — Ajouter hauteur, carrossage, voie, offset, réglage de suspension et aperçu du résultat.
- [ ] C10 — Lier les améliorations moteur, boîte, différentiel, freins et suspension à des effets mesurables sur la conduite.
- [ ] C11 — Sauvegarder chaque configuration par voiture et restaurer proprement les modifications.

### D. Flotte automobile — P1/P2
- [ ] D01 — Auditer les 12 modèles actuels : silhouette, qualité, dimensions, origine, orientation, matériaux, pivots de roues et animations.
- [ ] D02 — Remplacer les véhicules les plus simples par des modèles CC0 mieux détaillés, sans perdre la variété de carrosseries.
- [ ] D03 — Exiger des roues réellement séparées et pivotables, une direction avant, des pneus et des jantes lisibles.
- [ ] D04 — Améliorer la carrosserie : panneaux, pare-chocs, ailes, bas de caisse, calandre, prises d'air et diffuseur.
- [ ] D05 — Améliorer le vitrage : pare-brise, vitres latérales, opacité, reflets et intérieur visible.
- [ ] D06 — Séparer les matériaux : peinture, plastique, caoutchouc, verre, métal, optiques, feux et échappement.
- [ ] D07 — Améliorer les phares et feux arrière avec optiques distinctes, intensité cohérente et projection contrôlée.
- [ ] D08 — Vérifier l'échelle physique de chaque modèle à partir des dimensions réelles.
- [ ] D09 — Synchroniser roue visuelle, direction, vitesse de rotation, suspension et état de dégâts avec la physique.
- [ ] D10 — Faire fonctionner portes, capot et coffre animés dans le garage lorsque les clips sont disponibles.
- [ ] D11 — Définir plusieurs LOD par voiture : haute qualité au garage, qualité intermédiaire à proximité, faible coût à distance.
- [ ] D12 — Créer une grille de comparaison photographique des voitures avant/après, sous le même éclairage et le même angle.

### E. Physique et sensation de conduite — P2
- [ ] E01 — Calibrer masse, empattement, voies, centre de gravité, puissance, couple et rapports pour chaque châssis.
- [ ] E02 — Vérifier le transfert de masse longitudinal et latéral au freinage, à l'accélération et en virage.
- [ ] E03 — Calibrer la suspension par roue : débattement, amortissement, compression, détente et contact au sol.
- [ ] E04 — Calibrer la courbe de pneus selon glissement longitudinal, angle de dérive, charge et température.
- [ ] E05 — Distinguer les comportements propulsion, traction intégrale et traction avant.
- [ ] E06 — Refaire les sensations de freinage, frein à main, contre-braquage et reprise d'adhérence.
- [ ] E07 — Stabiliser les transitions grip → drift → récupération, sans effet de rotation incontrôlé.
- [ ] E08 — Définir des valeurs d'adhérence distinctes pour asphalte sec, humide, peinture routière, gravier, terre et herbe.
- [ ] E09 — Relier usure des pneus, température, dommages de suspension et alignement à la conduite.
- [ ] E10 — Vérifier collisions, trottoirs, barrières, voitures et mobilier à plusieurs vitesses.
- [ ] E11 — Ajouter un mode de calibration/telemetry pour enregistrer vitesse, angle de dérive, charge des pneus, accélération et amortissement.
- [ ] E12 — Faire tester la même manœuvre avec plusieurs voitures et comparer les résultats pour éviter un comportement unique artificiellement partagé.

### F. Caméra, HUD et feedback de conduite — P2
- [ ] F01 — Refaire la caméra poursuite : voiture entière visible, distance adaptée à la vitesse et anticipation du virage.
- [ ] F02 — Ajouter amortissement de caméra, léger décalage latéral en drift et compression verticale sur bosses.
- [ ] F03 — Ajouter les vues poursuite proche, poursuite éloignée, capot et cockpit si les modèles le permettent.
- [ ] F04 — Refaire le compteur de vitesse, régime, rapport et jauge avec hiérarchie visuelle lisible.
- [ ] F05 — Afficher score, multiplicateur, angle, durée de drift et gains sans masquer le véhicule.
- [ ] F06 — Refaire le minimap avec route réelle, orientation, position, adversaires et objectifs.
- [ ] F07 — Rendre les commandes clavier/manette/tactile cohérentes et configurables.
- [ ] F08 — Vérifier l'échelle HUD à toutes les résolutions et le bon fonctionnement en plein écran.

### G. Circuits et routes — P3
- [ ] G01 — Créer une identité visuelle propre à chaque famille : drift park, ville, route de campagne, montagne, autoroute et endurance.
- [ ] G02 — Refaire la chaussée : textures PBR, relief, granulométrie, joints, réparations, fissures et déformations.
- [ ] G03 — Définir des largeurs réalistes, lignes centrales, lignes de rive, zébras, flèches et zones de freinage.
- [ ] G04 — Construire des accotements cohérents : bordures, fossés, talus, glissières et transitions avec le terrain.
- [ ] G05 — Ajouter relief continu et terrain raccordé aux routes, sans grandes dalles ou murs de remplacement visibles.
- [ ] G06 — Supprimer les éléments décoratifs qui flottent, traversent la route ou sont surdimensionnés.
- [ ] G07 — Refaire les stands, paddocks, portiques, murs de sécurité et infrastructures sur les circuits qui en ont besoin.
- [ ] G08 — Donner à chaque circuit des points de repère uniques et des sections mémorables.
- [ ] G09 — Ajouter des routes de montagne avec dénivelés, épingles, parapets, rochers et végétation propre à la région.
- [ ] G10 — Ajouter des routes rapides avec échangeurs, glissières, panneaux, éclairage, sorties et circulation.
- [ ] G11 — Donner une vraie prévisualisation 3D à chaque circuit avant le départ.
- [ ] G12 — Tester chaque circuit en boucle complète : départ, premier virage, collisions, limites, arrivée et retour au menu.

### H. Villes et circulation — P3
- [ ] H01 — Distinguer visuellement Tokyo, Paris, Los Angeles, Yokohama, Londres, Séoul, Dubaï, Neo Tokyo, New York, Barcelone, Rome et Sydney.
- [ ] H02 — Construire des façades variées à l'échelle de la rue, avec portes, vitrines, étages, balcons, climatiseurs et enseignes.
- [ ] H03 — Ajouter des boutiques, restaurants, panneaux, vitrines lumineuses et éléments locaux cohérents.
- [ ] H04 — Ajouter trottoirs, passages piétons, potelets, bouches d'égout, bancs, poubelles, abribus et distributeurs.
- [ ] H05 — Ajouter arbres, massifs, jardinières, haies et végétation selon la ville.
- [ ] H06 — Améliorer la circulation : modèles variés, feux, trajectoires, voies, intersections et règles de déplacement.
- [ ] H07 — Améliorer les piétons : modèles riggés, animations, trajectoires, trottoirs et distances de sécurité.
- [ ] H08 — Créer des quartiers avec densité et silhouettes différentes plutôt qu'une répétition du même bloc.
- [ ] H09 — Conserver Shinjuku réel comme zone phare avec données PLATEAU, orthophotos et décoration locale.
- [ ] H10 — Garantir que la rue de secours soit visuellement crédible et ne devienne pas l'environnement permanent après un échec réseau.
- [ ] H11 — Éviter les routes qui se confondent avec trottoirs, façades, murs ou emprises d'autres secteurs.
- [ ] H12 — Vérifier que les bâtiments et accessoires disposent de collisions adaptées, sans bloquer la route.

### I. Lumière, météo et effets — P3/P4
- [ ] I01 — Établir des profils jour, coucher du soleil, nuit claire, nuit humide et nuit sous la pluie.
- [ ] I02 — Calibrer exposition, brouillard, contraste, bloom, ombres et températures des lumières.
- [ ] I03 — Rendre phares, feux, lampadaires et enseignes visibles sans halos gigantesques.
- [ ] I04 — Ajouter reflets humides, flaques, projections d'eau et transitions de grip.
- [ ] I05 — Ajouter traces de pneus persistantes et correctement posées sur le sol.
- [ ] I06 — Rééquilibrer fumée de pneus : taille, densité, transparence, vent, durée et dissipation.
- [ ] I07 — Ajouter poussière, gravillons, étincelles, fumée mécanique et projections selon le revêtement.
- [ ] I08 — Ajouter dégâts visuels lisibles : pare-chocs, carrosserie, vitres, roues et éléments mécaniques.
- [ ] I09 — Faire correspondre l'intensité des effets à la vitesse et au contact au sol.

### J. Audio et ambiance — P4
- [ ] J01 — Distinguer les signatures moteur selon les catégories de véhicules.
- [ ] J02 — Rendre la montée en régime, le changement de rapports, le rupteur et le turbo plus crédibles.
- [ ] J03 — Ajouter sons de transmission, frein, pneu, gravier, pluie, collision et suspension.
- [ ] J04 — Ajouter ambiance de ville, circulation, atelier et circuit.
- [ ] J05 — Synchroniser le volume du moteur avec la caméra, la vitesse, l'accélérateur et le régime.
- [ ] J06 — Prévoir volumes séparés : moteur, pneus, environnement, interface et musique.

### K. Modes, progression et économie — P4
- [ ] K01 — Clarifier les objectifs de chaque mode avant de lancer une session.
- [ ] K02 — Donner aux courses une grille de départ, des tours, des checkpoints et des résultats fiables.
- [ ] K03 — Donner au drift des zones de score, transitions, multiplicateurs, combo et critères de qualité.
- [ ] K04 — Donner au Free Roam des points d'intérêt, événements et trajets courts.
- [ ] K05 — Donner à l'autoroute du trafic, dépassements, densité et défis de vitesse.
- [ ] K06 — Refaire les récompenses : crédits, bonus, records et progression.
- [ ] K07 — Construire une économie cohérente avec prix de voitures et pièces.
- [ ] K08 — Sauvegarder profil, voitures, pièces, réglages, paramètres et records de façon versionnée.
- [ ] K09 — Afficher l'écran de résultats après chaque session et permettre de relancer directement.

### L. Performances, accessibilité et assurance qualité — P0 à P5
- [ ] L01 — Définir des budgets de triangles, textures, draw calls, mémoire et FPS par profil.
- [ ] L02 — Limiter le nombre de lumières dynamiques, ombres et effets coûteux à proximité du joueur.
- [ ] L03 — Utiliser LOD, instancing, fusion de géométrie et streaming par distance.
- [ ] L04 — Éviter les allocations inutiles et les reconstructions de décor à chaque frame.
- [ ] L05 — Tester économie, équilibré, élevé et Ultra sur différents matériels.
- [ ] L06 — Tester clavier, manette, écran tactile, plein écran et fenêtres redimensionnées.
- [ ] L07 — Tester menus, sélection de voitures, garage, pièces, météo, circuits, pause, redémarrage et sauvegarde.
- [ ] L08 — Ajouter une capture de référence pour le menu, le garage, le circuit campagne, le drift et la ville.
- [ ] L09 — Comparer systématiquement les captures aux vidéos de référence, aux mêmes résolutions et au même angle.
- [ ] L10 — Ne publier un lot que si les tests unitaires, contrôles source, build, Chromium et parcours de jeu sont verts.

## Critères d'acceptation globaux

1. Le menu présente une vraie voiture 3D de grande taille dans un environnement de garage crédible.
2. Chaque voiture sélectionnée est réellement chargée en GLB ; aucun retour silencieux à un véhicule simplifié.
3. Le démarrage montre toujours une scène jouable ; aucune session ne reste sur un écran noir.
4. Les circuits ont des identités reconnaissables et une route construite à l'échelle du véhicule.
5. Les villes possèdent des façades, trottoirs, vitrines, végétation, mobilier et circulation cohérents.
6. La voiture reste visible en conduite ; les effets et l'interface ne masquent ni le véhicule ni la route.
7. Le drift est progressif, récupérable et différent selon le châssis et la surface.
8. Le jeu reste fluide avec un profil graphique adapté au matériel.
9. Les principaux parcours sont reproductibles dans Chromium avec screenshots, métriques et rapport.
10. Aucune mise en production ne se fait avec un test critique rouge.

## Ordre d'exécution concret

1. **Stabilisation des chargeurs et du lancement** (A01–A10).
2. **Garage/menu complet et sélection visuelle des contenus** (B01–B13, C01–C04).
3. **Renouvellement des modèles, roues et matériaux** (D01–D12, C05–C11).
4. **Calibration de la conduite et du cadrage** (E01–E12, F01–F08).
5. **Reconstruction des circuits, routes et villes** (G01–G12, H01–H12).
6. **Éclairage, météo, effets et audio** (I01–I09, J01–J06).
7. **Modes, progression, optimisation et recette finale** (K01–K09, L01–L10).

Ce plan est un backlog de livraison : une case ne doit être cochée qu'après modification, test et inspection visuelle.
