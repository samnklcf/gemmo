# Liseuse PDF

## Mise en route
1. Copiez votre PDF dans `pdf/` et nommez-le `document.pdf`.
2. Changez le titre dans `config.js`.
3. Lancez un serveur local dans ce dossier :  `python -m http.server 8000`  (ou `npx serve`)
4. Ouvrez http://localhost:8000

Un double-clic sur `index.html` ne fonctionne pas : le navigateur bloque la lecture du PDF.

## Mettre en ligne (pour que tout le monde y accède)
Déposez le dossier tel quel sur Netlify, Vercel, GitHub Pages ou tout hébergement web. Aucun backend.
Conseil : compressez le PDF (idéalement moins de 10 Mo) pour les connexions mobiles.

## Modifier le design
Le CSS est déjà compilé. Après un changement de classes Tailwind :
`npx tailwindcss@3 -i src/input.css -o css/style.css --minify`
