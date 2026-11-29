# Phenix-Pronostic — données

Fichiers lus par l'application Phenix-Pronostic :
- `pronos.enc` : pronostics chiffrés (lisibles uniquement dans l'application)
- `version.json` : dernière version disponible de l'application

Mis à jour automatiquement.

---

# Nouvelle version (3.8) : web et robot

`pronos.enc` et `version.json` restent ceux de l’ancienne version.

## Phenix - Pronostics 3.4 (anciennement LONAB)

Application web responsive (PWA) + APK Android. Aucune API payante, aucun serveur obligatoire, aucune dépendance npm.

## PRIVÉ (zip des clés, séparé) — ne jamais publier ni donner
- `admin/Phenix-Generateur-Licence.html` : fabrique les licences (protégé par ton PIN).
- `signature/` : clé de signature de l'APK + mot de passe. À sauvegarder en deux endroits.
  Sans elle : plus de mise à jour possible, et les identifiants d'appareil (donc les licences) changent.

## Installer l'APK
1. Désinstalle l'ancienne version Phenix (la signature est différente).
2. Installe `dist/Phenix-Pronostics-3.8.apk` (autorise les sources inconnues).

## Mettre le web en ligne
Voir « Mise en ligne gratuite » plus bas.

## Envoyer le pronostic du jour aux clients
1. Dans `web/config.js`, mets `urlDonnees: 'https://TON-SITE/data.json'`, puis reconstruis l'APK.
2. Chaque matin : app > Saisie MANUEL > Enregistrer > « Afficher mes données » ; copie le texte dans `bulletin.json`.
3. `bash outils/publier.sh /chemin/du/depot-pages bulletin.json`
Les applications se mettent à jour à l'ouverture puis toutes les 30 min jusqu'à la course.
Sans hébergement : envoie le texte au client, qui le colle dans « Importer ».

## Vendre une licence
1. Le client envoie son identifiant (PHENIX-XXXX-XXXX), la marque et le modèle.
2. Vérifie que le paiement est reçu.
3. Ouvre le générateur (PC, Chrome/Edge), PIN, formule, « Générer », envoie le code.
Formules : semaine 7 j, mois 30 j, 3 mois 90 j, an 365 j. Prix et texte de paiement : `web/config.js`
(après modification : reconstruis l'APK ; pour les prix, relance aussi nouvelle-cle.mjs seulement si tu acceptes
d'annuler les anciennes licences, sinon corrige le bloc tarifs dans le générateur à la main).

## Changer le PIN (recommandé : il figure en clair dans ton dossier d'export)
    PHENIX_PIN='nouveau-pin-long' node outils/nouvelle-cle.mjs
Crée une nouvelle clé : à faire AVANT de vendre. Les anciens codes ne marcheront plus.

## Reconstruire / tester
    node test/test.js
    ANDROID_SDK=/chemin/sdk KEYSTORE_PASS=$(cat signature/mot-de-passe.txt) bash outils/build-apk.sh

## Règles de calcul
- Points 4-3-2-1 sur le Top 4. Égalité : nombre de sources, puis rang Nadiya.
- Synthèse qualifiée : au moins 2 Top 4. Élargie : au moins 3 sources (10 max).
- Indice Trio : % de jours avec au moins 2 chevaux du Trio dans les 5. Indice Quarté : au moins 3 du Quarté.
  Global = moyenne. Calculé dès 3 jours vérifiés ; avant, indice déclaré (data.js) ou OBSERVATION.
  Sous 50 % : hors synthèse qualifiée (Nadiya reste officielle).
- Prono 8 : classement élargi, complété par les chevaux les plus cités, piège Nadiya toujours gardé.
- DÉFINITIF : Nadiya + au moins une autre source qualifiée.
- Quarté régulier : calculé entre les sources du jour (les numéros changent de cheval d'une course à l'autre).

## Limites à connaître
- Collecte automatique : revue de presse seulement (voir ci-dessous). Nadiya et arrivées se saisissent dans GitHub.
- Essai « 1 par appareil » : sans serveur, effacer les données ou réinstaller redonne un essai.
- Le verrou de licence est local : il arrête un client normal, pas un technicien. data.json en ligne est lisible par tous.
- Une licence vendue ne peut pas être annulée à distance.
- Les licences de la version 2.0 ne sont pas reprises.
- Vérifie les règles locales sur la vente de pronostics avant de commercialiser.

## Revue de presse et historique (3.3)
Carte « Coller la revue de presse » : une source par ligne, plus la ligne `Arrivée` pour les courses passées. Les indices Trio / Quarté / Global sont recalculés à partir de 3 jours vérifiés. Sources gratuites utiles : pages « pronostics de la presse » de frequence-turf.fr (une page par date). 

## Recherche automatique (3.5)
Bouton « Mise à jour : sources + synthèse » : l'APK lit directement les sites et recalcule ; lancée aussi à l'ouverture (au plus toutes les 3 h).
Le web ne peut pas lire d'autres sites : il lit `data.json` produit par le robot.
Sources : frequence-turf.fr et prono-turf-gratuit.fr (pronostics), quinturf.fr et touslesresultats.com (arrivée, retenue si les deux concordent).
Les plus fiables (indice mesuré) passent en premier dans la synthèse. Nadiya reste à saisir.

## Mise en ligne gratuite (GitHub privé + Cloudflare Pages)
1. Dépôt GitHub PRIVÉ, branche `main` : contenu de `Phenix-github.zip`, y compris `.github`. Jamais les clés.
2. Cloudflare > Workers & Pages > Pages > connecter le dépôt. Framework : aucun. Commande de build : vide. Dossier de sortie : `web`.
3. GitHub > Actions > « Phenix - mise à jour » > Run workflow (si l'envoi du commit est refusé : Settings > Actions > General > Workflow permissions > Read and write).
4. `urlDonnees: 'https://PROJET.pages.dev/data.json'` dans `web/config.js`, puis reconstruire l'APK.
Le robot passe à 7h07, 9h07, 11h07, 13h07, 16h07, 19h07 ; chaque commit redéploie le site.
Nadiya et arrivée : Run workflow, remplir les cases. data.json reste public.
Ne pas utiliser Vercel Hobby (non commercial) ni GitHub Pages (pas prévu pour une activité commerciale).
