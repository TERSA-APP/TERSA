# Tersa : mémoire du projet

Application de suivi quotidien d'Emmanuel (administrateur) : finances en FCFA, épargne, sport, études,
prières personnalisées (chrétien : heures choisies par chacun), travail, liste « À faire » et rappels.
Langue de l'interface et des échanges : **français**. Couleurs : **bleu et blanc** (style A des maquettes).

## Adresses
- Site : https://tersa-app.github.io/TERSA/ (organisation GitHub `TERSA-APP`, dépôt `TERSA` ; majuscules importantes)
- Base : Supabase, projet **tersa**, ref `yoiypuhlrwsfdkieeyyf`, région eu-west-1
- Site URL Supabase (Authentication › URL Configuration) = l'adresse du site ci-dessus
- Démo hors ligne (sans Supabase) : artefact Claude « Tersa — version démo »

## Technique
- Vite + React (JS), PWA (manifest + `public/sw.js`), routage par hash (`#/finances`…), `base: './'`.
- Publication : `.github/workflows/deploy.yml` → GitHub Pages à chaque push sur `main`.
- `src/lib/supabase.js` contient l'URL et la clé **publishable** (publique par conception). `VITE_DEMO=1` force le mode démo.
- Données : une seule table `items(kind, data jsonb)` par utilisateur. Sortes : op, account, budget, goal, saving,
  workout, study, work, rubrique, prayerSlot, prayer, reminder, todo, check, module, custom, settings.
- `supabase/schema.sql` : rejouable sans risque. Premier compte = admin ; inscription seulement avec code
  d'invitation (créé par l'admin seul), limite de places, désactivation/suppression de membres, RLS stricte
  (chacun ne voit que ses données ; l'admin voit la liste des membres, jamais leurs données).

## Pièges déjà rencontrés (ne pas les refaire)
- Push Apple : le « subject » VAPID doit être une vraie URL https (le site), pas un mailto fictif, sinon Apple refuse en silence. Les erreurs d'envoi sont dans `notification_queue.last_error`.
- Nouveaux projets Supabase : **pas de droits par défaut** sur les tables → `grant` explicites (dans schema.sql).
- `gen_random_bytes` (pgcrypto) introuvable avec `search_path = public` → utiliser `gen_random_uuid()`.
- iPhone : champs < 16px = zoom automatique → règle CSS `font-size: 16px !important` sur les champs ; rien ne doit dépasser 320px de large.
- L'adresse GitHub Pages respecte la casse du nom de dépôt.
- Ne jamais afficher l'e-mail ou le nom de l'utilisateur dans une adresse publique (raison du passage à l'organisation TERSA-APP).

## Sécurité (audit du 10/12/2026 : 34 tests de permissions réussis)
- Inscription refusée sans code valide (trigger `handle_new_user`), codes `TERSA-XXXX-XXXX-XXXX`.
- Limite 100 Ko par élément, CSP dans `index.html`, export CSV protégé contre les formules.
- À régler dans le tableau de bord Supabase : mot de passe ≥ 8 caractères, protection des mots de passe piratés.

## Fonctions ajoutées (10/12/2026)
- Statistiques (`#/stats`, composant `BarChart`), Factures et abonnements (`#/factures`, kind `bill`), Dettes et prêts (`#/dettes`, kind `debt`), Journal intime (`#/carnet`, kind `note`), mode sombre (`settings.theme` auto/clair/sombre, variables CSS `[data-theme=dark]`).
- Rappels push serveur : l'appli envoie les rappels des 14 prochains jours (`sync_notifications`), pg_cron appelle chaque minute la fonction `send-reminders` (clés VAPID dans le vault). Sur iPhone : seulement si Tersa est installée sur l'écran d'accueil (iOS 16.4+).
- Alarme : une web app ne peut pas régler l'Horloge du téléphone ; on propose un .ics avec alarme (iPhone + Android), un lien d'alarme Android (intent SET_ALARM) et une sonnerie WebAudio quand l'appli est ouverte.

## Tester
`npm run build` ; `VITE_DEMO=1 npx vite build` pour une version démo ; contrôler chaque écran sur 320/360/375/390 px sans débordement.
