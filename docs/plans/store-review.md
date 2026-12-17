# Plan — Demande de notation Google Play

## Règles
- API officielle in-app review (`expo-store-review`), affichée directement :
  **pas de question préalable** (« Aimez-vous l'app ? » est interdit par Google Play).
- Déclenchée après un moment positif : la fin **naturelle** (match gagné) d'un
  3e match terminé ou plus, arbitrage ou match rapide / nouveau match.
  Un match arrêté via « Terminer le match » ne compte pas (abandon possible).
- Au moins **3 jours** après le premier lancement.
- **Jamais pendant un match** : uniquement sur l'écran de résumé atteint juste
  après la fin (`/match/[id]/summary?justFinished=1`), pas depuis l'historique.
- **Une seule fois** : le drapeau est posé avant l'appel, même si le dialogue
  échoue ou est refusé. « Revoir l'aide » ne le réinitialise pas.
- Si l'API n'est pas disponible (pas de Play Store), on retente au match suivant.

## Date d'installation
Pas de dépendance native en plus : `firstLaunchAt` est posé au premier lancement
après hydratation des réglages. Pour les utilisateurs déjà installés, le délai de
3 jours part de la mise à jour (plus prudent, jamais plus tôt).

## Fichiers
```
src/features/review/reviewPrompt.ts   # shouldRequestReview (pur) + maybeRequestReview
src/stores/settingsStore.ts           # finishedMatchCount, countedMatchIds, firstLaunchAt, hasRequestedReview
app/_layout.tsx                       # ensureFirstLaunchAt
app/match/[id]/referee.tsx            # recordMatchFinished + justFinished
app/match/[id]/arbitrage.tsx          # idem
app/match/[id]/summary.tsx            # maybeRequestReview (1,5 s après affichage)
__tests__/reviewPrompt.test.ts
```

## Note
Google limite lui-même l'affichage (quota) : l'appel peut ne rien montrer, c'est normal.
En test, le dialogue n'apparaît que pour une app installée depuis le Play Store
(piste de test interne).

## 1.3 — Lien « Noter l'appli / proposer une idée » et tournois (15/12/2026)

Décision : les idées d'amélioration passent par les **avis Google Play** (pas d'e-mail,
pas de formulaire). L'appli reste hors ligne, la Sécurité des données ne change pas.

### Lien permanent dans Paramètres
- Nouvelle section « Votre avis » : ligne « Noter l'appli et proposer une idée ».
- Ouvre la fiche Play Store (`market://details?id=…`, repli `https://play.google.com/store/apps/details?id=…`).
- **Pas** l'API in-app review : Google interdit de la déclencher depuis un bouton
  (le quota peut ne rien afficher, l'utilisateur croirait à un bug).
- Texte d'aide sous la ligne : la note et les idées sont publiées sur Google Play,
  le développeur les lit et y répond.
- Toujours visible, même après la demande automatique.

### Tournoi terminé = moment positif
- Un tournoi qui passe à « terminé » (dernier résultat saisi à la main ou par QR)
  compte : **1 tournoi terminé suffit** (un organisateur ne fait pas 3 tournois).
- Le tournoi d'exemple ne compte jamais.
- Chaque tournoi compte une seule fois (`countedMatchIds` avec la clé `tournament:<id>`).
- Mêmes garde-fous : ≥ 3 jours après le premier lancement, une seule demande,
  jamais pendant un match ; la demande part 1,5 s après le message de fin.

### Fichiers
```
src/features/review/reviewPrompt.ts   # + finishedTournamentCount, tournamentJustFinished
src/features/review/storeLink.ts      # openStoreListing
src/stores/settingsStore.ts           # + finishedTournamentCount, recordTournamentFinished
app/tournament/[id]/match/[matchId].tsx, app/tournament/[id]/scan-result.tsx
app/(tabs)/settings.tsx               # section « Votre avis »
src/i18n/*.json                       # settings.feedback.* (11 langues)
__tests__/reviewPrompt.test.ts, __tests__/storeLink.test.ts
```
