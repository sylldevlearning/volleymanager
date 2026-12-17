# Optimisation du code Android (R8) et fichier de mapping

**Échéance : février 2027** (date affichée par la Play Console, tableau de bord de la release de
production).

## Pourquoi

La Play Console signale depuis la 1.2.7 (relevé du 17/12/2026, release 1.3.0) :

- « L'optimisation du code DEX est inférieure à notre seuil » : obscurcissement 0 %. Sous 25 %
  dans une catégorie, la visibilité et les possibilités de publication peuvent être limitées après
  la date limite.
- Avertissement à chaque release : « Aucun fichier de désobscurcissement n'est associé à cet App
  Bundle ». Sans mapping, les plantages et ANR d'Android Vitals ne sont pas lisibles une fois le
  code obscurci.

## Tâches

- [ ] Activer R8 sur le build release via `expo-build-properties` (`android.enableMinifyInReleaseBuilds: true`,
      `android.enableShrinkResourcesInReleaseBuilds: true`). Pas de modification directe d'`android/`
      (généré, ignoré par git).
- [ ] Règles ProGuard nécessaires (`android.extraProguardRules`) : vérifier les modules natifs
      utilisés (expo-sqlite, react-native-reanimated, gesture-handler, react-native-svg,
      view-shot, expo-camera / scanner, AdMob même désactivé). Partir des règles fournies par
      chaque bibliothèque.
- [ ] APK de test (profil preview) : parcourir tous les écrans (match, arbitrage, tournoi, export
      PDF / image, scanner QR, sauvegarde Google Drive, tableau tactique) en portrait et en
      paysage. Un plantage au lancement ou à l'ouverture d'un écran signale une règle manquante.
- [ ] Vérifier que EAS téléverse le fichier `mapping.txt` avec l'AAB (`eas submit`), sinon le
      téléverser à la main dans la Play Console (Explorateur d'app bundles → la version →
      Téléchargements → Fichier de désobscurcissement).
- [ ] Release suivante : l'avertissement « fichier de désobscurcissement » disparaît, et le
      pourcentage d'obscurcissement du tableau de bord dépasse 25 %.
- [ ] Test (`__tests__/`) qui vérifie la configuration `expo-build-properties` dans `app.json`.

## Risques

- Plantage en production si une classe utilisée par réflexion est supprimée : d'où le parcours
  complet sur l'APK de test avant tout envoi.
- Build plus long, taille d'APK réduite (à noter dans le journal).
