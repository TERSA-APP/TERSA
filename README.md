# Tersa

Application de suivi quotidien : finances en FCFA, épargne, sport, études, prières, travail et rappels.
Chaque personne invitée a son propre portail privé.

- **Application web installable** (PWA) : elle s'ouvre comme une application depuis l'écran d'accueil du téléphone.
- **Sauvegarde en ligne** avec Supabase (gratuit pour démarrer).
- **Sans Supabase**, Tersa fonctionne en *mode démo* : les données restent sur l'appareil.

## Mise en route (une seule fois)

### 1. Créer la base de données Supabase
1. Créez un compte gratuit sur https://supabase.com puis **New project** (région : la plus proche, par ex. *West EU*).
2. Dans le projet : **SQL Editor › New query**, collez tout le fichier `supabase/schema.sql`, cliquez **Run**.
3. Dans **Project Settings › API**, notez :
   - *Project URL* → `VITE_SUPABASE_URL`
   - *anon public key* → `VITE_SUPABASE_ANON_KEY` (cette clé est publique, c'est normal ; la sécurité est assurée par la base).
4. Dans **Authentication › URL Configuration**, mettez l'adresse du site (étape 2) dans *Site URL*.

### 2. Publier sur GitHub Pages
1. Créez un dépôt GitHub `tersa` et envoyez-y ce dossier.
2. **Settings › Secrets and variables › Actions** : ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.
3. **Settings › Pages › Source : GitHub Actions**.
4. Chaque envoi sur `main` publie le site à l'adresse `https://emmanuelbonmane1-eng.github.io/TERSA/ (attention aux majuscules : même nom que le dépôt)`.

### 3. Premier compte = administrateur
Ouvrez le site, choisissez **Créer mon portail** et laissez le code d'invitation vide :
le tout premier compte devient l'administrateur. Ensuite, personne ne peut s'inscrire sans un code que **vous seul** créez
(écran *Accès et portails*), dans la limite du nombre de places que vous fixez. Vous pouvez désactiver ou réactiver un accès à tout moment.

### 4. Installer sur le téléphone
- **Android (Chrome)** : menu ⋮ › *Ajouter à l'écran d'accueil*.
- **iPhone (Safari)** : bouton Partager › *Sur l'écran d'accueil*.

## Développement
```bash
npm install
cp .env.example .env.local   # facultatif : relier Supabase en local
npm run dev
```

## Organisation du code
- `src/screens/` : les écrans (Accueil, Finances, Épargne, Activités, Prières et rappels, Journal, Portail, Personnaliser, Connexion)
- `src/components/AddSheet.jsx` : le formulaire « Ajouter » pour tout type d'activité
- `src/lib/store.jsx` : données (Supabase ou mode démo) et comptes
- `src/lib/prayer.js` : calcul des heures de prière (bibliothèque *adhan*)
- `src/lib/reminders.js` : rappels et notifications
- `supabase/schema.sql` : tables, invitations, limites de places et règles de confidentialité

## À savoir sur les rappels
Les notifications sont envoyées par l'application quand elle est ouverte ou en arrière-plan récent.
Pour des rappels garantis même téléphone verrouillé depuis longtemps, une prochaine étape est d'ajouter
des notifications « push » envoyées par le serveur (Supabase Edge Functions).
