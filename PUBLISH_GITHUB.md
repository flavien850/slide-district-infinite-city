# Publier SLIDE DISTRICT sur GitHub Pages

Le connecteur GitHub disponible dans cette session sait lire et modifier les fichiers d'un dépôt existant, mais ne propose pas l'opération de création d'un dépôt vide. Pour publier sans toucher au dépôt existant `elunea-ai`, crée une seule fois le nouveau dépôt :

1. Ouvre https://github.com/new avec le compte `flavien850`.
2. Nom : `slide-district-infinite-city`.
3. Visibilité : Public.
4. Ne coche pas README, .gitignore ni licence (dépôt entièrement vide).
5. Crée le dépôt.

Ensuite, depuis le dossier décompressé du jeu :

```bash
git init -b main
git add .
git commit -m "Initial SLIDE DISTRICT project"
git remote add origin https://github.com/flavien850/slide-district-infinite-city.git
git push -u origin main
```

Git demandera une authentification GitHub ; ne mets jamais de mot de passe ou de jeton dans le code ou dans le chat. Une fois les fichiers poussés, le workflow `.github/workflows/deploy.yml` installe Node, vérifie le code, exécute les tests, télécharge les ressources CC0 facultatives, compile avec Vite et déploie le dossier `dist/` sur GitHub Pages.

Dans le nouveau dépôt, ouvre **Settings → Pages** et sélectionne **GitHub Actions** comme source si nécessaire. Surveille ensuite l'onglet **Actions** : le site ne sera disponible qu'après la réussite du workflow.

URL attendue : `https://flavien850.github.io/slide-district-infinite-city/`.

Le dépôt `elunea-ai` n'est pas modifié par ces instructions.
