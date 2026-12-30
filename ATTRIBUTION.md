# Attribution des données du Circuit des 24 Heures du Mans

La ligne centrale utilisée par SLIDE DISTRICT pour le tracé « Le Mans · Circuit des 24 Heures » est dérivée du jeu de données public **track-atlas**, fichier `tracks/circuit-de-la-sarthe/raw/layers/24h.geojson`.

Source : https://github.com/tobi/track-atlas/tree/main/tracks/circuit-de-la-sarthe

Le jeu de données décrit la géométrie mesurée de la piste à partir de l'imagerie IGN BD ORTHO 2022 et du LiDAR HD. La documentation de la source indique une précision horizontale de l'ordre de 1,44 m CE95. Les points de virages nommés sont issus des données cartographiques ouvertes mentionnées par le projet.

Crédits et licences :
- **IGN** — BD ORTHO 2022 / LiDAR HD, Licence Ouverte / Open Licence Etalab 2.0 : https://www.etalab.gouv.fr/licence-ouverte-open-licence/
- **OpenStreetMap contributors** — données sous Open Database License (ODbL) : https://www.openstreetmap.org/copyright et https://opendatacommons.org/licenses/odbl/
- **track-atlas** — dépôt et travail de structuration des données : https://github.com/tobi/track-atlas

La géométrie est transformée en coordonnées locales pour le moteur 3D et mise à l'échelle sur la distance nominale de 13 625,7 m. Le relief altimétrique complet n'est pas encore intégré : la surface actuelle reste un terrain procédural.
