# Dossier de référence — NIGHT FOR DRIFT

Date de recherche : 31 décembre 2026  
Jeu ciblé : **Night for drift**, Two Cups Games, version navigateur Yandex Games **408791**.  
But : guider une reconstruction indépendante, détaillée et proche de l'expérience, sans reprendre les binaires, les scripts, les images ou les sons propriétaires du jeu.

## 1. Identification : ne pas confondre les homonymes

La cible exacte est la fiche Yandex Games `night-for-drift-408791`, dont l'auteur affiché est **Two Cups Games**. La fiche date du **8 février 2025**. Le lecteur embarqué de cette fiche renvoie vers l'instance :

```text
https://app-408791.games.s3.yandex.net/408791/pvk800y1n6u9o39n9h44y4gjfobfdlb5/index.html?info=true&sdk=%2Fsdk%2F_%2Fv2.46a7a699416ad6db4c92.js#origin=https%3A%2F%2Fyandex.ru&app-id=408791&device-type=desktop
```

- Fiche Yandex : https://yandex.ru/games/app/night-for-drift-408791?info=true
- Image Open Graph associée à la fiche (référence visuelle, ne pas intégrer au projet sans autorisation) : https://static.games.yandex.net/opengraph/d6634a895f19a22d5babd395e69e375a0b2caf51e7d0f917644f65491f850962.png?v=1798675200000
- Logo servi depuis l'instance de jeu : https://app-408791.games.s3.yandex.net/408791/pvk800y1n6u9o39n9h44y4gjfobfdlb5/Images/logo.png
- Fiche de distribution miroir : https://www.brightestgames.com/game/night-for-drift
- Fiche complémentaire : https://www.vitalitygames.com/games/night-for-drift.html

**Homonyme à exclure :** l'application Android/iOS publiée sous le même titre par CrGame (package Google Play `com.CrGame.NightForDrift`) n'est pas la version Two Cups Games / Yandex 408791. Les captures et vidéos propres à cette application ne doivent donc pas servir de référence exacte.

## 2. Niveau de preuve — ce qui est connu et ce qui ne l'est pas

| Élément | Ce que les pages indiquent | Confiance / limite |
|---|---|---|
| Développeur et identifiant | Two Cups Games, Yandex app 408791 | Élevée : fiche de la plateforme |
| Date de sortie | 8 février 2025 | Élevée : date donnée par Yandex |
| Plateforme | Jeu navigateur ; fiches indiquant ordinateur et mobile | Élevée pour le navigateur, moyenne pour la parité des versions |
| Genre | Conduite / drift 3D, simulateur | Élevée |
| Ambiances | Villes nocturnes éclairées au néon, routes de montagne sinueuses, axes urbains / autoroutes de nuit | Moyenne : descriptions de distributeurs |
| Voitures | Plusieurs voitures avec comportements annoncés comme distincts | Moyenne : détail du catalogue non observé |
| Personnalisation | Roues, aérodynamique et apparence de carrosserie mentionnées | Moyenne |
| Progression | Points, combos et déblocages de voitures / améliorations / éléments cosmétiques annoncés | Moyenne ; économie exacte inconnue |
| Dégâts | Dommages et effets de collision mentionnés | Moyenne ; modèle de dégâts exact inconnu |
| Météo | Conditions météorologiques dynamiques annoncées par BrightestGames | Faible à moyenne ; non confirmées dans le binaire |
| Moteur / format | Unity, orientation paysage, PC et Android | Élevée : fiche Playgama |
| Mise à jour Playgama | Septembre 2026 | Élevée : fiche Playgama consultée le 31 décembre 2026 |
| Classement | La fiche Playgama affiche un leaderboard quotidien (44 joueurs listés) | Moyenne : visible sur la fiche de distribution, à confirmer en jeu |
| Sauvegardes cloud | BrightestGames indique que les cloud saves ne sont pas pris en charge | Moyenne : dépend potentiellement du portail de diffusion |
| Modes | La fiche BrightestGames cite entraînement, défis chronométrés et épreuves de combo | Faible à moyenne ; liste de modes non vérifiée dans le jeu |
| Commandes PC | Flèche haut = accélérer ; gauche/droite = tourner ; bas ou espace = freiner | Moyenne à élevée : même mapping publié par Playgama et BrightestGames |
| Commandes mobiles | Boutons directionnels tactiles | Moyenne à élevée |
| HUD, menus et caméra | Aucun inventaire fiable de captures d'écran n'a pu être confirmé | Inconnu |
| Physique exacte | Pas de valeurs de pneus, masse, moteur, angles, différentiel ni coefficients vérifiés | Inconnu |

La fiche Yandex expose une URL de lecteur de jeu et un logo. Une fiche miroir FreeJoy porte explicitement la métadonnée `game-id=408791` et expose une série d'images hébergées par Playhop ainsi que des rubriques « Video » et « Screenshots ». La page est donc un meilleur point d'entrée de galerie que les résultats d'images génériques ; toutefois l'extraction actuelle ne fournit ni légende descriptive ni vidéo embarquée, et les images n'ont pas pu être inspectées visuellement ici. Traiter ces liens comme **médias associés à la fiche 408791, à vérifier manuellement avant toute analyse pixel-par-pixel**, pas comme une preuve du contenu exact de chaque image. Aucune vidéo consultée n'a été validée comme capture de gameplay de la build Two Cups Games 408791. **Ne pas présenter une vidéo de l'application CrGame ou un autre jeu de drift comme une capture de cette cible.**

## 3. Références externes à consulter

1. Yandex Games — identité, auteur, date et lecteur de la build :  
   https://yandex.ru/games/app/night-for-drift-408791?info=true
2. Playgama — version Unity, orientation paysage, plateformes, dernière mise à jour et leaderboard affiché :  
   https://playgama.com/EN/game/night-for-drift
3. BrightestGames — description des environnements, véhicules, personnalisation, points, dommages, plateformes et commandes :  
   https://www.brightestgames.com/game/night-for-drift
4. VitalityGames — description secondaire du drift, des circuits et de la progression :  
   https://www.vitalitygames.com/games/night-for-drift.html
5. Jopi — répétition des contrôles et personnalisation, autre page de distribution :  
   https://jopi.com/game/game/night-for-drift
6. Google Play — application homonyme CrGame, à ne pas prendre comme cible :  
   https://play.google.com/store/apps/details?id=com.CrGame.NightForDrift

## 4. Spécification de reconstruction indépendante

Les points ci-dessous constituent une **proposition de conception** à partir des fonctions décrites publiquement. Ils ne prétendent pas reproduire pixel pour pixel une interface qui n'a pas pu être inspectée.

### 4.1 Boucle de jeu

- Lancer rapidement une session de conduite, avec le choix de voiture et de parcours sans menus superflus.
- Donner la priorité à la conduite en drift : entrée en courbe, transfert de masse, angle de glisse, maintien de la dérive, transition gauche/droite et sortie propre.
- Récompenser une dérive continue par un score et un multiplicateur ; réinitialiser ou réduire le combo après perte de contrôle, choc ou retour prolongé en grip.
- Relier les récompenses aux voitures, pièces de performance et éléments cosmétiques, sans rendre les améliorations obligatoires pour jouer.
- Donner un accès distinct au réglage esthétique et aux paramètres de conduite.

### 4.2 Environnements

**Ville nocturne :** chaussée urbaine, blocs d'immeubles, vitrines, feux et lampadaires, signalisation lisible, reflets localisés et éclairage coloré. Les néons servent à guider le regard, pas à couvrir chaque façade. Prévoir des virages de rayon varié, des intersections lisibles et des espaces de drift.

**Route de montagne :** enchaînements d'épingles, dénivelé, bordures et glissières, murs rocheux, forêt, balises réfléchissantes et visibilité réduite par la nuit. La géométrie doit favoriser les transferts de drift et les transitions, sans virages artificiellement impossibles.

**Autoroute urbaine nocturne :** longues courbes, bretelles, trafic distant et lumières de skyline. Cette scène est une interprétation du thème d'autoroutes nocturnes cité par les distributeurs, pas une carte exacte confirmée.

### 4.3 Voitures et garage

- Collection de coupés, sportives compactes, berlines et véhicules plus lourds, en restant sur des modèles génériques libres.
- Chaque châssis doit modifier réellement la masse, l'empattement, la largeur de voie, la puissance, le couple, la transmission et l'adhérence.
- Personnalisation visible et fonctionnelle : peinture, jantes, hauteur de caisse, carrossage, déport, aileron, diffuseur et échappement.
- Améliorations de performance graduelles : moteur, différentiel, suspension, pneus et freins ; afficher l'effet chiffré sans promettre des données constructeur irréelles.
- Aperçu 3D de la voiture avec éclairage de studio, rotation à la souris / au toucher et vues avant, arrière et latérales.

### 4.4 Conduite et sensations

- Simulation à pas fixe, forces séparées par roue, transfert de charge, adhérence dépendant de l'état de surface, angle de dérive, freinage et frein à main.
- La direction doit être progressive à haute vitesse et réactive à basse vitesse ; la contre-braquage doit permettre de stabiliser la voiture sans annuler instantanément le drift.
- Le frein à main déclenche une rupture d'adhérence arrière temporaire, mais ne doit pas immobiliser la voiture par défaut.
- La caméra suit avec amortissement, recule légèrement avec la vitesse et ajoute une faible anticipation latérale pendant une dérive. Éviter les vibrations qui rendent la trajectoire illisible.
- Effets : fumée de pneus proportionnelle au glissement, poussière ou spray selon surface, traces de pneus, étincelles discrètes en collision et déformation visuelle limitée aux impacts.
- Audio : moteur réactif au régime et à la charge, crissement selon le glissement, vent lié à la vitesse, impact bref ; laisser les effets de pneus distincts du volume moteur.

Ces comportements sont des objectifs de gameplay, pas des mesures de la simulation propriétaire.

### 4.5 Interface proposée

La référence publique confirme des voitures personnalisables, des points/combo, des circuits et des commandes, mais ne documente pas la disposition des écrans. La proposition indépendante est donc :
- un menu principal nocturne concentré sur « Jouer », « Voitures » et « Réglages » ;
- une prévisualisation 3D dominante de la voiture sélectionnée ;
- une sélection de parcours avec trois familles clairement illustrées : ville, montagne, voie rapide ;
- un garage séparant « Apparence » et « Performance » ;
- en course, un HUD léger : vitesse, score, multiplicateur de combo, état de drift, chrono et rappel de commandes ;
- une pause claire avec reprendre, recommencer et retourner au garage ;
- sur mobile, commandes tactiles transparentes, espacées et non superposées au HUD.

### 4.6 Priorités de fidélité

1. **Indispensable :** conduite de drift plaisante, ville nocturne lisible, route de montagne, choix voiture/parcours, score et combo.
2. **Très important :** garage visuel, réglage jantes/aéro/couleur, silhouettes de véhicules différenciées et dommages de collision.
3. **Complément :** météo, circulation, épreuves chronométrées, campagne et environnements additionnels.
4. N'ajouter les systèmes secondaires qu'après validation de la boucle de drift et de la fluidité WebGL.

## 5. Ressources libres adaptées — ne pas aspirer les assets du jeu

Le dépôt conserve déjà un catalogue d'assets génériques CC0 référencé dans `ASSETS.md` et `assets.json`. Les sources suivantes peuvent compléter le projet :

- Poly Haven, **Asphalt 01** — albédo, normale, rugosité, jusqu'à 8K ; CC0 : https://polyhaven.com/a/asphalt_01
- Poly Haven, **Asphalt 03** — asphalte urbain usé, cartes PBR ; CC0 : https://polyhaven.com/a/asphalt_03
- Poly Haven, **Urban Street 01** — HDRI de rue urbaine ; CC0 : https://polyhaven.com/a/urban_street_01
- Poly Haven, **Urban Street 02** — rue urbaine couverte ; CC0 : https://polyhaven.com/a/urban_street_02
- Poly Haven, **Cobblestone Street Night** — référence nocturne / backplate ; CC0 : https://polyhaven.com/a/cobblestone_street_night
- Poly Haven, **Skidpan** — HDRI de surface d'essai automobile ; CC0 : https://polyhaven.com/a/skidpan
- Poly Haven, **Rural Asphalt Road** — référence environnement routier ; CC0 : https://polyhaven.com/a/rural_asphalt_road

Les conditions CC0 doivent être relues sur la page source à chaque nouvel asset. Garder attribution / URL / licence en métadonnées même lorsque l'asset est libre. Les références d'environnement ci-dessus ne constituent pas des captures de Night for drift.

## 6. Contrôles qualité à exécuter

### Fonctionnel
- Les flèches Haut/Gauche/Droite/Bas et Espace conduisent et freinent de manière cohérente.
- Les contrôles tactiles fonctionnent sans défilement de page accidentel.
- Une session peut être démarrée, mise en pause, reprise et quittée.
- Les transitions de drift, score et multiplicateur fonctionnent et se rompent correctement en cas de collision.
- Les choix de voiture, peinture, roues et aérodynamique persistent après rechargement.
- Les améliorations changent effectivement les paramètres de conduite et leur coût est visible.

### Visuel
- Menu utilisable en 16:9 desktop, fenêtres étroites, tablettes et mobiles portrait/paysage.
- Aucun bouton masqué par un bandeau, aucun clic intercepté, aucune carte qui déborde.
- Nuit lisible : phares, feux, route et limites de circuit restent visibles sans surexposer la carrosserie.
- La fumée ne masque pas complètement la voiture ; les reflets ne transforment pas l'asphalte en métal.
- Le garage conserve une silhouette lisible et un framerate acceptable.

### Performance et stabilité
- Construire le projet et exécuter l'ensemble des tests Node.
- Smoke test Chromium réel : démarrage, sélection d'un mode, entrée en conduite, commandes, capture d'écran et absence d'erreur console critique.
- Tester avec WebGL 2 sur GPU intégré et GPU dédié ; mesurer les FPS et mémoire.
- Vérifier les chargements GLB/HDR, l'absence de requêtes distantes pour des ressources absentes et les fallbacks procéduraux.
- Tester la libération des géométries, matériaux, textures, sons et listeners après retour au menu.

## 7. État de la branche de reconstruction au moment du dossier

La branche `night-for-drift-rebuild` possède déjà un moteur Three.js, une physique à quatre roues, effets de pneus, garage 3D, 12 modèles de voitures génériques, différents tracés, dommages, score et combos. Il s'agit d'une base riche à affiner plutôt que d'un projet vierge.

Le dernier workflow connu comportait **un test unitaire en échec sur 202** parce qu'une assertion réclamait encore `playwright install --with-deps chromium`, alors que le workflow avait été simplifié vers `playwright install chromium`. La correction de cette assertion est suivie dans le commit suivant. Ne considérer le smoke test Chromium comme réussi qu'après une exécution verte réelle.

La branche de refonte et sa pull request restent séparées de `main`. La publication de la branche de travail est désactivée dans le workflow.


### Galerie de médias associée à l'identifiant 408791 (inspection à confirmer)

La page https://freejoy.games/en/games/night-for-drift-408791.html expose `game-id=408791` dans ses métadonnées et une section « Screenshots ». L'extraction a relevé ces fichiers de la galerie Playhop. Leurs contenus visuels n'ont pas été décodés dans la présente inspection ; les liens sont conservés comme pistes et ne doivent pas être recadrés ou intégrés dans le jeu sans vérifier droits et provenance :

- Couverture : https://static.playhop.com/images/8852d_1881371_61987/825fecf06/2a000001956b04e6_fc87866/35511df724f1db712549_c7c182/cover1
- Image de galerie A : https://static.playhop.com/images/ef1d1_1881957_a3507/70cb2b8ee/2a00000194d744e3_6293058/468578e3d00370cf7178_63dc0f/orig
- Image de galerie B : https://static.playhop.com/images/01c1c_1892995_f74d9/722638a32/2a00000194d744fa_79177d7/03011e86eb0252eb6d52_03386b/orig
- Image de galerie C : https://static.playhop.com/images/102bf_1881957_61bf6/28bab6bf1/2a00000194d74523_43794db/d1f45bc44d01d0585dd8_32ed8d/orig
- Image de galerie D : https://static.playhop.com/images/101bf_1881957_843fb/94ccea216/2a00000194d74483_1c77d30/d05601359fffe6665df5_c99307/orig
- Image de galerie E : https://static.playhop.com/images/8268e_1881957_c1b1f/2fd01beeb/2a00000194d744a1_73948f5/3ece6f66eefdbf928a25_866f2d/orig
- Image de galerie F : https://static.playhop.com/images/53411_1881364_25145/56cb8111d/2a00000194d744b7_a26e204/b5229afe83688e08085e_79a1cc/orig

La page FreeJoy contient un titre « Video », mais l'extraction ne retourne pas de lien vidéo ni d'iframe pour cette rubrique. Le lien du lecteur Yandex direct reste la référence la plus fiable pour vérifier une scène en direct :
https://app-408791.games.s3.yandex.net/408791/pvk800y1n6u9o39n9h44y4gjfobfdlb5/index.html?info=true&sdk=%2Fsdk%2F_%2Fv2.46a7a699416ad6db4c92.js#origin=https%3A%2F%2Fyandex.ru&app-id=408791&device-type=desktop


## 8. Complément de recherche vérifié au 31 décembre 2026

Les fiches publiques consultées lors du dernier contrôle apportent les précisions suivantes :

- **Yandex Games** confirme l'auteur Two Cups Games, l'identifiant 408791, la date de sortie du 8 février 2025, la catégorie simulateur, l'âge 12+, une note de 4,2 fondée sur 65 évaluations et la description en russe/anglais. Les commandes indiquées sur la fiche sont Haut pour accélérer, Gauche/Droite pour tourner et Bas ou Espace pour freiner. Source : https://yandex.ru/games/app/night-for-drift-408791?info=true
- **Playgama** indique Unity, orientation paysage, PC et Android, sortie février 2025, mise à jour septembre 2026, 4,5/5 pour 957 votes et un classement quotidien (44 joueurs affichés dans la fiche consultée). La fiche décrit mégapoles, serpentins de montagne, pistes nocturnes, plusieurs voitures, réglages des roues/de l'aérodynamique/du design, combos et collisions. Source : https://playgama.com/EN/game/night-for-drift
- **BrightestGames** présente la version comme jouable dans un navigateur sur ordinateur et mobile, donne la même date du 8 février 2025, décrit des environnements urbains au néon, des routes de montagne et autoroutes nocturnes, des voitures avec comportements distincts, des éléments de personnalisation et des dégâts. La page mentionne également pratique, défis chronométrés et épreuves de combo ; cette liste est à traiter comme une description secondaire, pas comme un inventaire de modes confirmé par inspection directe du jeu. Source : https://www.brightestgames.com/game/night-for-drift
- **VitalityGames** corroborait au dernier contrôle le développeur Two Cups Games, le mois de sortie février 2025, les cartes urbaines lumineuses et montagneuses, les combos de drift, les voitures à débloquer et la personnalisation. Source : https://www.vitalitygames.com/games/night-for-drift.html

Les métriques (notes, votes, classement et joueurs) sont variables avec le temps ; elles ne servent pas à reconstruire la mécanique. Les informations de contrôle et d'identité sont plus solides que les affirmations marketing sur le degré de réalisme de la physique, le contenu exact des modes et les effets visuels.

### Ce que ces données impliquent pour le projet

- Conserver le format paysage comme disposition principale ; ajouter une adaptation mobile, mais ne pas concevoir le portrait comme la cible de référence.
- Donner la priorité aux flèches directionnelles, avec Espace pour freiner, en complément des touches ZQSD et du frein à main déjà prises en charge dans ce projet.
- Traiter le classement comme un système complémentaire : score, meilleure session et tableau des meilleurs, avec stockage local tant qu'aucun backend multijoueur n'est demandé.
- Faire en sorte que la progression récompense la continuité et la précision d'une glisse plutôt que la seule vitesse.
- Ne pas présenter « practice/time challenge/combo trial » comme les noms originaux exacts des modes tant qu'une observation directe de la build 408791 ne les confirme pas.


## 8. Complément de recherche — fiche Playgama du 31 décembre 2026

La version Playgama de la fiche consultée indique : **Unity**, orientation paysage, PC et Android, date de sortie février 2025 et dernière mise à jour septembre 2026. La même fiche affiche un tableau de classement quotidien avec 44 joueurs. La page ne permet pas de confirmer si ce leaderboard appartient au jeu lui-même ou à la couche de plateforme ; en reconstruction indépendante, prévoir au minimum un panneau de records personnels et une abstraction de classement en ligne qui pourra être branchée à un service lorsque l'hébergement le permettra.

Les contrôles PC sont explicitement publiés par Playgama et repris par BrightestGames : flèche haut pour l'accélération, gauche/droite pour tourner et flèche bas ou espace pour freiner. Le dépôt prend déjà en charge les flèches et les touches AZERTY/WASD ; le HUD indique actuellement Espace = frein à main. Ce point reste à régler après inspection directe de la build, car « frein » peut désigner frein de service ou frein à main selon le site et sa traduction. Ne pas supprimer l'accès au frein à main sans vérifier la conduite.

BrightestGames indique aussi que les cloud saves ne sont pas pris en charge sur sa version de distribution ; la sauvegarde locale de la branche est donc cohérente avec cette observation, mais il faudra adapter le stockage à la plateforme finale si une version Playgama/Yandex est visée.
