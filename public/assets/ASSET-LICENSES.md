# Third-party game assets

## Véhicules joueurs — Tevy CC0 1.0

Les huit modèles joueurs listés ci-dessous sont publiés par Tevy sous licence **CC0 1.0 Universal**. Les fichiers sont téléchargés en local au niveau de détail LOD0 par `npm run assets:download`. Les dimensions et nombres de triangles sont repris des fiches de chaque modèle ; les pivots de roues et éléments mobiles utilisent les noms de nœuds documentés.

| Véhicule | Fichier local | Dimensions | Triangles | Source |
|---|---|---:|---:|---|
| Supercar à moteur central | `models/mid-engine-supercar.glb` | 2,32 × 1,16 × 4,60 m | 159 952 | https://tevy.dev/models/supercar |
| Compacte rallye | `models/rally-hatchback.glb` | 2,08 × 1,49 × 4,05 m | 60 473 | https://tevy.dev/models/rally-car |
| Berline familiale | `models/executive-sedan.glb` | 2,10 × 1,45 × 4,91 m | 149 996 | https://tevy.dev/models/family-sedan |
| Coupé grand tourisme électrique | `models/electric-grand-tourer.glb` | 2,14 × 1,29 × 4,67 m | 125 676 | https://tevy.dev/models/electric-gt |
| Break sportif | `models/sport-wagon.glb` | 2,08 × 1,50 × 4,70 m | 44 776 | https://tevy.dev/models/estate-car |
| SUV sportif | `models/mid-size-suv.glb` | 2,14 × 1,70 × 4,65 m | 44 605 | https://tevy.dev/models/suv |
| Coupé classique des années 1970 | `models/heritage-gt-coupe.glb` | 2,00 × 1,30 × 4,65 m | 56 130 | https://tevy.dev/models/classic-coupe |
| Muscle car V8 | `models/v8-muscle-coupe.glb` | 2,16 × 1,31 × 4,90 m | 54 908 | https://tevy.dev/models/muscle-car |

Les modèles détaillent notamment les ensembles de roues nommés `wheel_FL`, `wheel_FR`, `wheel_RL`, `wheel_RR`, les pivots de direction et, selon le véhicule, les portes, le capot, le coffre et l'aileron. Les ressources trafic et mobilier utilisent également des modèles Tevy CC0. Licence : https://creativecommons.org/publicdomain/zero/1.0/


## Géométrie du Circuit des 24 Heures du Mans

La ligne centrale du circuit provient du jeu de données public [track-atlas](https://github.com/tobi/track-atlas), couche `tracks/circuit-de-la-sarthe/raw/layers/24h.geojson`. Le jeu utilise une projection locale en mètres et une simplification géométrique de 0,6 m pour construire sa spline de conduite.

La géométrie dérivée d'OpenStreetMap est soumise à l'[ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) et doit porter l'attribution « © OpenStreetMap contributors ». Les données de surface documentées par track-atlas s'appuient également sur l'IGN BD ORTHO 2022, sous [Licence Ouverte / Open Licence Etalab 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) — attribution « © IGN ».
