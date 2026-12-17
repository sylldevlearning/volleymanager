# Journal du test fermé — Zone1 Volley (piste « Alpha »)

À compléter jusqu'au **13/12/2026**, date à laquelle on pourra redemander l'accès en production
(14 jours de test fermé avec au moins 12 testeurs, comptés depuis l'examen du 29/11/2026).

## Accès en production

| Date | Événement |
|---|---|
| 28/11/2026 17:36 | Première demande d'accès en production envoyée |
| 29/11/2026 17:03 | **Refus** : « Votre appli nécessite plus de tests pour l'accès en production sur Google Play ». Condition restante : exécuter le test fermé avec au moins 12 testeurs pendant 14 autres jours à partir de la date d'examen (12 testeurs inscrits, 1 jour au compteur le 01/12). |
| 01/12/2026 04:31 | 1.2.5 (15) publiée sur Alpha (EAS submit, build `0b95c9c5`), notes de version en 11 langues, **envoyée pour examen** (remplace la 1.2.2 sur la piste) |
| 08/12/2026 | Relevé : « 12 testeurs sont actuellement inscrits pour 9 jours sans interruption ». Bouton « Demander à publier en production » désactivé. |
| 08/12/2026 | 1.2.6 (16) publiée sur Alpha (EAS build `cdcab02a`, submit `e6f057be`), notes de version en 11 langues, **envoyée pour examen** avec la déclaration Annonces passée à « Non » (l'examen de la déclaration, lancé le même jour, a été relancé pour les regrouper) |
| 13/12/2026 | Relevé : « 12 testeurs sont actuellement inscrits pour 13 jours sans interruption ». Bouton encore désactivé. Réponses au questionnaire préparées dans `docs/demande-production.md`. |
| 14/12/2026 | Les 3 critères sont cochés et le bouton « Demander à publier en production » est **actif** |
| 15/12/2026 | **Demande d'accès en production envoyée** à 06:13 (« Nous avons reçu votre demande… en cours d'examen », délai annoncé : 7 jours ou moins, réponse par e-mail). Réponses envoyées : `docs/demande-production.md`. |
| 15/12/2026 | **Accès en production accordé.** Release de production 1.2.7 (18) créée par promotion depuis l'Alpha (notes 11 langues reprises), 177 pays/régions + reste du monde, déploiement complet. **Envoyée pour examen** le 15/12. |
| 15/12/2026 | **Publiée en production** : examen accepté, « Mise à jour de l'appli publiée ». Fiche publique en ligne (PEGI 3, 10+ téléchargements). |

## Versions de production

| Date | Version | versionCode | Contenu principal | État |
|---|---|---|---|---|
| 15/12/2026 | 1.2.7 | 18 | Première version de production (promue depuis l'Alpha), 177 pays/régions + reste du monde | Publiée le 15/12 |
| 17/12/2026 | 1.3.0 | 19 | Nouveau design plus lisible (échelle de 6 tailles, `Button` commun, mode clair nettoyé), rotation libre sur tous les appareils, écrans de match en paysage (fenêtres en panneau latéral), autres écrans utilisables en paysage (défilement, largeur lisible, bords sûrs), champs toujours au-dessus du clavier, tableau tactique et planning tournoi en paysage, lien « Noter l'appli / proposer une idée » dans Réglages, ballon de l'accueil sans marque. EAS build `13600f6a` (AAB), submit `751e1eb1` sur la piste production en **brouillon** (100 %, tous les pays ciblés). Notes en 11 langues : `docs/release-notes/1.3.0.txt`. Avertissement console : pas de fichier de désobscurcissement (comme les versions précédentes). APK de test (build `1aac0dd9`) validé par le développeur le 17/12. | Envoyée pour examen le 17/12, **publiée le 17/12** (« Mise à jour de l'appli publiée », 100 %, plus rien en attente). |

## Versions publiées en test fermé

| Date | Version | versionCode | Contenu principal |
|---|---|---|---|
| 19/10/2026 | 1.0.1 | 7 | Mode arbitrage autonome (règles FIVB, remplacements, libéro, sanctions, reprise de match), bannières AdMob avec consentement |
| 17/11/2026 | 1.2.2 | 12 | Petits écrans (S7) : scores, +1 / −1 et « Fin du match » toujours visibles ; police plafonnée, zones sûres, carte de temps mort adaptative. Depuis la 1.0.1 : 11 langues (langue du téléphone par défaut), tournois, tableau tactique, apparence clair / sombre, sauvegarde Google Drive |
| 01/12/2026 | 1.2.5 | 15 | Statistiques d'équipe et taux de réussite, données d'exemple au premier lancement, match arrêté affiché correctement, corrections diverses (type de sanction en premier, nom Zone1 Volley, plus de vrais noms de joueurs dans les exemples) |
| 08/12/2026 | 1.2.6 | 16 | Mode sombre par défaut (premier lancement ; un choix déjà enregistré est conservé), publicité désactivée (`ADS_ENABLED = false` : AdMob non initialisé, aucune bannière ; code conservé), corrections diverses. |
| 14/12/2026 | 1.2.7 | 18 | Autorisations publicitaires retirées du manifeste (`AD_ID`, `ACCESS_ADSERVICES_AD_ID/_ATTRIBUTION/_TOPICS` dans `blockedPermissions`), notes en 11 langues. Bundle 17 remplacé par le 18 (il gardait les autorisations Privacy Sandbox). Envoyée pour examen sur Alpha le 14/12, **acceptée et publiée le 14/12** (date de sortie 14 déc. 01:00). Publiée aussi en test interne (remplace la 1.2.2 (12), qui contenait `AD_ID` et bloquait l'envoi). |

## Relevés de la console

### 08/12/2026 (lecture seule)

- **Tableau de bord** : encadré « Votre appli nécessite plus de tests pour l'accès en production sur Google Play », « Examinée le 29 nov., 17:03 ». Étapes 1 et 2 cochées (version de test fermé publiée, au moins 12 testeurs inscrits). Étape 3 : « Exécuter votre test fermé avec au moins 12 testeurs pendant 14 autres jours à partir de la date d'examen » — « 12 testeurs sont actuellement inscrits pour 9 jours sans interruption ». Bouton « Demander à publier en production » **désactivé**.
- **Test fermé › Alpha** : canal actif, 178 pays/régions. 1.2.5 (code 15) : « Disponible pour certains testeurs », date de sortie 1 déc. 04:31, aucun refus. Liens : Android https://play.google.com/store/apps/details?id=com.sylldevlearning.volleymanager · Web https://play.google.com/apps/testing/com.sylldevlearning.volleymanager
- **Vue d'ensemble de la publication** : aucune modification en attente ni en cours d'examen (« Publication gérée désactivée », dernière publication le 1 décembre 2026).
- **Commentaires des testeurs** : aucun nouveau depuis le 29/11 (le plus récent date du 17/11, version 1.2.2).
- **Contenu de l'appli** (après la 1.2.6) : Annonces → « Non, mon appli ne contient pas d'annonces » (envoyé pour examen). Laissés tels quels à dessein : Identifiant publicitaire « Oui » (Analyse, Publicité ou marketing, Prévention des fraudes ; le manifeste contient encore `AD_ID` via le SDK AdMob) et Sécurité des données (partage : position approximative, diagnostics, interactions, ID de l'appareil). À revoir si la pub reste désactivée (tâche dans `docs/plans/1.3.md`).

### 14/12/2026 (1.2.7)

- **Identifiant publicitaire** : « Non ».
- **Sécurité des données** : retirés Position approximative, Interactions avec l'appli, Diagnostics, ID de l'appareil. Restent collectés : Nom, Autre contenu généré par l'utilisateur ; aucune donnée partagée.
- Envoi bloqué d'abord par « Déclaration d'identifiant publicitaire incomplète » : la 1.2.2 (12) active en test interne contenait `AD_ID`. Débloqué après la publication de la 1.2.7 (18) en test interne.
- Envoyé pour examen : 1.2.7 sur Alpha + Sécurité des données (+ déclaration Identifiant publicitaire).
- Examen terminé le 14/12 : « Mise à jour de l'appli publiée », plus rien en attente. Bouton « Demander à publier en production » toujours actif. Aucun nouvel avis testeur depuis le 09/12.
- Quand la pub reviendra : voir `docs/plans/1.2.7.md`.

### 17/12/2026 soir (référence pour les prochains relevés)

- **Publication** : 1.3.0 (19) publiée en production (notification « Mise à jour de l'appli publiée » du 17 déc.), déploiement 100 %, aucune modification en attente.
- **Avis publics** : 0 (aucune note Google Play).
- **Commentaires des testeurs** : aucun nouveau, le plus récent reste celui du 09/12 (Sal Syl, 5/5, 1.2.6).
- **Statistiques (28 derniers jours vs 28 précédents)** : acquisitions d'appareils 13 (−7 %), premières ouvertures par appareil 3 (−40 %), appareils actifs par mois 6 (+20 %). Taux de plantages / ANR : pas encore de données.
- **Nouveaux utilisateurs (Statistiques › Acquisition d'utilisateurs › Nouveaux, depuis le 01/10, données jusqu'au 16/12)** : 23 au total. Période test fermé (19/10 → 01/12) : 19 (testeurs). Depuis la production (15/12) : **4**, un chacun aux Émirats arabes unis, en Inde, au Népal et en Russie ; 0 le 16/12.
- **Notifications** : rien de nouveau hormis la publication (rappels « règles Google Play » du 14/12 et « taxes en Tanzanie » du 01/12, déjà connus). Bandeau compte : « Déclarez votre statut de professionnel d'ici février 2027 » (action requise, non faite).

## Testeurs de la piste Alpha

- Groupe Google : `testers-community@googlegroups.com` (lu par l'API le 01/12).
- **17/12/2026 : canal Alpha mis en veille** (« Suspendre le canal » → « Suspendre le test »). La piste et la liste de testeurs sont conservées ; la piste affiche « Ce canal est suspendu », état « Inactif », dernière release 1.2.7. Réactivation possible par « Reprendre le test ». La modification « Tests fermés - Alpha : Suspendre le canal » est dans la vue d'ensemble de la publication, **pas encore envoyée pour examen** (en attente de l'accord du développeur).
- Lien d'inscription (opt-in) : https://play.google.com/apps/testing/com.sylldevlearning.volleymanager
  (le testeur doit être membre du groupe ou d'une liste d'e-mails de la piste, avec le même compte Google).

## Retours des testeurs et corrections

| Date | Testeur (appareil) | Version | Retour | Correction | Réponse |
|---|---|---|---|---|---|
| 19/10 | Maxim Cucerenco (Galaxy S7 edge, Android 8.0) — 3/5 | 1.0.1 | Barre de service qui cache les « +1 » | 1.2.1 : zone de score qui rétrécit pour tenir sur 360 dp | Publiée le 29/11 11:03 |
| 19/10 | Maxim Cucerenco | 1.0.1 | Onglets des sets par-dessus les scores après le 1er point | 1.2.1 : onglets compacts sous 370 dp, carré de score ajusté à sa colonne | (même réponse) |
| 19/10 | Maxim Cucerenco | 1.0.1 | Bouton en bas à droite coupé | 1.0.2 : « Fin du match » plus coupé ; 1.2.1 : barre d'actions fixe à 4 colonnes | (même réponse) |
| 19/10 | Maxim Cucerenco | 1.0.1 | Appli uniquement en français | 1.1.0 : 9 langues de plus (11 au total), langue du téléphone par défaut | (même réponse) |
| 19/10 | vedat Saçlı (Redmi Note 10S, Android 13) — 4/5 | 1.0.1 | Signes + et − masqués | 1.2.1 : badges +1 / −1 toujours visibles | Publiée le 29/11 11:03 |
| 19/10 | Buffagon (Huawei Y9 2019, Android 9, vietnamien) — 4/5 | 1.0.1 | « bad » (traduit « Mauvais »), sans détail | — | Publiée le 12/12 17:39 (anglais : corrections depuis la 1.0.1, demande de précisions) |
| 25/10 | Sal Syl (Redmi Note 12 Pro 5G, Android 14) — 5/5 | ? | « Super, outils indispensables pour le volley-ball » | — | Publiée le 12/12 17:39 |
| 17/11 | ohmitongue (Galaxy S25 Ultra, Android 17) — 4/5 | 1.2.2 | « Cool » | — | Publiée le 12/12 17:36 (anglais) |
| 17/11 | 颜艳 (Oppo série A, Android 14) — 5/5 | 1.2.2 | « look great! » (traduit « Superbe ! ») | — | Publiée le 12/12 17:39 (anglais) |
| 09/12 | Sal Syl (POCO F6 Pro, Android 16) — 5/5 | 1.2.6 | « parfait » | — | Publiée le 12/12 17:34 |

## À suivre

- Garder au moins 12 testeurs inscrits sans interruption (compteur dans le tableau de bord).
- Noter ici chaque nouveau retour (date, appareil, version), la correction et la réponse publiée.
- Noter chaque nouvelle version publiée en test fermé.
- Pour le questionnaire de la prochaine demande : s'appuyer sur ce journal (retours reçus → corrections livrées).
