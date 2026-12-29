# Publication sur GitHub Pages

Le projet est prêt pour GitHub Pages, mais le dépôt doit d'abord exister.

1. Sur GitHub, connecté au compte `flavien850`, crée un nouveau dépôt public nommé `slide-district-infinite-city`.
2. Ne coche pas « Add a README », « .gitignore » ou « License » : le projet contient déjà ces fichiers.
3. Envoie tout le contenu de ce dossier sur la branche `main`.
4. Ouvre **Settings → Pages** et sélectionne **GitHub Actions** comme source.
5. Dans **Actions**, vérifie que « Build and publish SLIDE DISTRICT » termine sans erreur.
6. Le site sera alors disponible à `https://flavien850.github.io/slide-district-infinite-city/`.

Le workflow compile Vite puis publie le dossier `dist/`. Il n'envoie jamais les sources non compilées directement au navigateur.

## Importer le dossier depuis le terminal Linux

Après avoir créé le dépôt vide sur GitHub et copié le dossier dans Linux :

```bash
git init
git add .
git commit -m "Initial SLIDE DISTRICT web game"
git branch -M main
git remote add origin https://github.com/flavien850/slide-district-infinite-city.git
git push -u origin main
```

Git demandera une authentification GitHub via navigateur ou une clé/token configuré localement. Ne partage jamais de mot de passe ou de token dans le chat.

## Ajouter les modèles et textures au site public

Le workflow GitHub Actions exécute automatiquement `npm run assets:download` avant la compilation. Les ressources qui réussissent sont copiées depuis `public/assets/` vers `dist/assets/`. Les échecs individuels sont consignés dans `public/assets/install-report.json` sans bloquer la publication ; les ressources manquantes utilisent le modèle de secours. Pour les conserver localement sur ton PC, lance aussi `npm run assets:download` dans ton dossier de projet.

## Publication dans un nouveau dépôt

Le connecteur GitHub utilisé dans cette session expose la lecture et les écritures de fichiers dans les dépôts accessibles, mais ne propose pas l'action de création d'un dépôt vide. Pour publier sans toucher à `elunea-ai`, crée manuellement un dépôt vide nommé `slide-district-infinite-city` dans ton compte, puis pousse ce dossier avec `git remote add origin https://github.com/flavien850/slide-district-infinite-city.git` et `git push -u origin main`. Le workflow GitHub Actions de ce projet compile `dist/` puis déploie GitHub Pages.
