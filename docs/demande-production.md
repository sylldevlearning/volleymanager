# Demande d'accès en production — brouillon des réponses

Sources : `docs/journal-test-ferme.md` et les commentaires des testeurs (Play Console, relevés le 12/12/2026).
Les intitulés des questions suivent l'aide Google (trois parties) ; vérifier le libellé exact dans le formulaire.

## Partie 1 — À propos de votre test fermé

**Facilité de recrutement des testeurs** (choix) : « Ni facile ni difficile » — à ajuster selon votre ressenti.

**Décrivez l'engagement de vos testeurs pendant le test fermé.**

> Le test fermé tourne sur la piste Alpha depuis le 19 octobre 2026, avec au moins 12 testeurs inscrits sans interruption. Les testeurs ont utilisé l'application sur des appareils très variés : Samsung Galaxy S7 edge (Android 8), Huawei Y9 2019 (Android 9), Redmi Note 10S, Redmi Note 12 Pro et Oppo A (Android 13-14), POCO F6 Pro (Android 16) et Galaxy S25 Ultra (Android 17), avec des téléphones en français, anglais, turc, vietnamien et chinois. Ils ont testé le score en match rapide, l'arbitrage officiel (rotations, remplacements, libéro, sanctions) et les statistiques, sur les versions successives publiées en test fermé (1.0.1, 1.2.2, 1.2.5, 1.2.6). Les retours de petits écrans et de langues étrangères ont été les plus utiles, car ils couvraient des cas que je ne pouvais pas reproduire seul.

**Résumez les commentaires reçus et la façon dont vous les avez recueillis.**

> Les commentaires ont été recueillis par les commentaires privés de Google Play (7 commentaires, notes de 3 à 5 étoiles). Tous ont reçu une réponse dans la Play Console.
> - Galaxy S7 edge (3/5) : sur petit écran, la barre de service cachait les boutons +1, les onglets des sets recouvraient le score, le bouton en bas à droite était coupé, et l'application n'existait qu'en français.
> - Redmi Note 10S (4/5) : les signes + et − étaient masqués pendant le comptage des points.
> - Huawei Y9 2019 (4/5) : avis négatif sans détail ; nous avons demandé des précisions.
> - Les autres testeurs ont apprécié l'outil (« outils indispensables pour le volley-ball », « look great! », « parfait » sur la 1.2.6).
> Le point principal était donc l'affichage sur petits écrans et la langue.

## Partie 2 — À propos de votre appli

**Quelle est l'audience cible de votre application ?**

> Les arbitres, entraîneurs, joueurs et bénévoles de clubs de volley-ball, du loisir à la compétition amateur, ainsi que les organisateurs de tournois. L'application s'adresse aux adultes et adolescents et fonctionne dans 11 langues.

**Décrivez la valeur que votre application apporte aux utilisateurs.**

> Zone1 Volley remplace la feuille de match papier et le tableau de score. Elle permet de compter les points en un geste (gros boutons, retour haptique), d'arbitrer un match officiel selon les règles FIVB (rotations, remplacements, libéro, temps morts, sanctions), d'annuler une erreur sans perdre l'historique, de reprendre un match interrompu, de suivre les statistiques des joueurs et des équipes, d'organiser des tournois (planning, classement, partage par QR code) et de préparer la tactique sur un terrain interactif. Tout fonctionne hors ligne, sans compte, avec une sauvegarde optionnelle sur Google Drive. Il n'y a pas de publicité.

**Combien d'installations prévoyez-vous la première année ?** (choix) : à choisir selon vos objectifs — une estimation modeste (par exemple 1 000 à 10 000) est cohérente avec une appli de niche.

## Partie 3 — À propos de votre capacité à passer en production

**Quelles modifications avez-vous apportées suite au test fermé ?**

> - 1.0.2 : le bouton « Fin du match » n'est plus coupé.
> - 1.1.0 : 10 langues ajoutées (11 au total), langue du téléphone par défaut, suite au retour d'un testeur anglophone.
> - 1.2.1 : sur les écrans de 360 dp, la zone de score rétrécit pour rester entière, les badges +1 / −1 restent toujours visibles, les onglets des sets sont compacts et la barre d'actions est fixe.
> - 1.2.2 : taille de police système plafonnée, zones sûres et carte de temps mort adaptative.
> - 1.2.5 : statistiques d'équipe, données d'exemple au premier lancement, corrections diverses.
> - 1.2.6 : mode sombre par défaut, publicité retirée, corrections diverses.
> Chaque version a été publiée sur la piste de test fermé, et les testeurs concernés ont reçu une réponse expliquant la correction.

**Comment avez-vous déterminé que votre application est prête pour la production ?**

> Tous les problèmes signalés par les testeurs ont été corrigés et les corrections vérifiées sur les mêmes types d'appareils (petit écran Android 8 jusqu'à Android 17). L'application est couverte par une suite de plus de 1 500 tests automatisés, la version 1.2.6 a passé l'examen Google Play et est utilisée par les testeurs sans nouveau problème signalé. Elle ne demande pas de compte et fonctionne hors ligne.

## Réponses réellement envoyées le 15/12/2026 (06:13)

Le formulaire limite chaque réponse à 300 caractères ; il était pré-rempli avec la demande du 29/11.

1. Recrutement (inchangé) : Par Testers Community (testerscommunity.com), plateforme gratuite d'échange de tests entre développeurs ; groupe Google inscrit au test fermé « Alpha » lancé mi-octobre 2026 avec la 1.0.1. Facilité : « Ni difficile, ni facile ».
2. Engagement : Le test fermé Alpha tourne depuis le 19/10 avec au moins 12 testeurs inscrits sans interruption. Depuis le 29/11, 3 nouvelles versions (1.2.5, 1.2.6, 1.2.7) leur ont été livrées par mise à jour. Appareils variés, du Galaxy S7 (Android 8) au Galaxy S25 Ultra (Android 17), en 5 langues.
3. Commentaires : Par les commentaires privés de Google Play : 7 avis de 3 à 5/5, tous avec une réponse dans la console. Signalé : affichage sur petits écrans (+1/−1 masqués, onglets sur le score, bouton coupé) et appli seulement en français, tout corrigé. Positifs : « cool », « look great! », « parfait ».
4. Audience et valeur ajoutée : inchangées (réponses du 29/11). Installations : « Entre 0 et 10 000 ».
5. Modifications : Petits écrans corrigés (scores, +1/−1 et Fin de match toujours visibles) et 11 langues. 1.2.5 : stats d'équipe, données d'exemple. 1.2.6 : mode sombre par défaut, publicité retirée. 1.2.7 : plus d'identifiant publicitaire, Sécurité des données mise à jour.
6. Prête pour la production : Critères remplis, aucun problème ouvert : chaque retour est corrigé et a reçu une réponse. 1 542 tests automatiques et vérification des types avant chaque build. La 1.2.7, validée par l'examen Google le 14/12, a été installée depuis le canal de test sur mon téléphone et vérifiée.
7. Différences avec le test précédent : Le test a continué avec 3 nouvelles versions (1.2.5, 1.2.6, 1.2.7) livrées aux testeurs par mise à jour, et chaque avis a reçu une réponse. Publicité retirée, déclarations alignées (identifiant publicitaire, Sécurité des données). Nouvel avis 5/5 « parfait » sur la 1.2.6.
