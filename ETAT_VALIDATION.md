# État de validation — SLIDE DISTRICT REMASTER PC

Dernière vérification : 29 décembre 2026.

## Vérifications réellement effectuées — version 1.2.0

- `node scripts/check-source.mjs` : réussi. 25 fichiers JavaScript/MJS passent `node --check`; entrée HTML, manifestes de ressources et contrôles de cohérence valides.
- `npm test` : **50 tests réussis, 0 échec**.
- `bash -n run-linux.sh` : réussi.
- `package.json` et `assets.json` : JSON valides.
- Les tests couvrent notamment l'accélération, le freinage, le burn-out, le transfert d'adhérence sec/mouillé, la direction, température/usure des pneus, les collisions orientées, les dégâts localisés, les réparations, les secteurs progressifs, le panneau de diagnostic, l'installateur ZIP, les cartes PBR, les véhicules de trafic, les objets urbains, les collisions du mobilier et la libération mémoire.

## Ce qui n'a PAS pu être validé ici

- La compilation Vite n'a pas pu être achevée : `npm run build` répond `vite: not found`, car les dépendances ne sont pas présentes dans cet environnement.
- La tentative d'installation npm s'est arrêtée sur `EAI_AGAIN registry.npmjs.org` (échec DNS du registre npm). Ce n'est pas une erreur de syntaxe du jeu : le PC qui fera le premier lancement doit pouvoir joindre le registre npm. Les lanceurs expliquent maintenant ce cas et recommandent `npm ping` pour vérifier la connexion.
- Le rendu WebGL complet n'a pas été validé visuellement sur un Chromebook/PC cible. Le jeu doit être essayé avec WebGL 2 et l'accélération matérielle activée.
- Les fichiers GLB, HDR et JPG haute définition ne sont pas inclus dans le ZIP source. `npm run assets:download` les récupère dans `public/assets/` ; `npm run assets:install` télécharge les ressources puis reconstruit `dist/` automatiquement. Le rapport réel est `public/assets/install-report.json`.

## Ressources et mécanismes de secours

- Six séries photogrammétriques Asphalt030, Asphalt033, Concrete047A, Bricks105, Ground107 et AsphaltDamage001 (couleur, normale OpenGL et rugosité) sont chargées en asynchrone. Les matériaux procéduraux restent visibles si les JPG ne sont pas installés ou si le téléchargement échoue.
- Les GLB de voitures, trafic, personnages, chantier, accessoires et deux scènes de quartier Tokyo CC0 sont chargés par petits lots. La voiture de secours et la géométrie de ville restent disponibles pendant les téléchargements.
- Les ressources répertoriées comme CC0 sont accompagnées de leurs sources et crédits dans `ASSETS.md`, `assets.json` et `ATTRIBUTION.txt`.

## Limites techniques

- Les dégâts utilisent une déformation de maillage localisée et des pertes de composants simulées ; ce n'est pas une simulation de crash par éléments finis.
- Les reflets utilisent matériaux PBR humides et environnement HDRI/PMREM ; pas de ray tracing ni de SSR complet.
- Les faisceaux nocturnes sont des volumes stylisés ; ils ne sont pas calculés par ray marching.
- Les modèles de véhicules sont des modèles temps réel génériques sous licence CC0, pas des scans photogrammétriques AAA de voitures de marque.
- Les tests unitaires ne certifient pas l'absence de bugs ni les performances sur tous les GPU.

## Lancement recommandé

Node.js 22.12+ et npm sont requis.

Linux / Chromebook :

```bash
chmod +x run-linux.sh
./run-linux.sh
```

Windows : double-cliquer sur `run-windows.bat`.

Pour installer les modèles et textures puis rebâtir le site :

```bash
npm run assets:install
```

Cette commande est incluse dans `package.json` et exécute le téléchargement suivi de `vite build`.

Le serveur de production local utilise `http://127.0.0.1:4173`.
