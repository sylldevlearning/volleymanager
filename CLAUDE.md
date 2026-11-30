# Zone1 Volley (ex-VolleyManager) — Mémoire Projet

Nom public : **Zone1 Volley: Arbitre & Coach** — package Android `com.sylldevlearning.volleymanager` (inchangé).

## Stack
Expo SDK 57 | React Native 0.86 | React 19.2 | TypeScript 6 strict | Tamagui v2 RC | Zustand v5 | expo-sqlite (async) | Expo Router | react-i18next (11 langues) | lucide-react-native | react-native-reanimated 4 | react-native-gesture-handler | react-native-svg | Jest + jest-expo

Android : `targetSdk` 36. Orientation **libre sur tous les appareils** depuis la 1.3 (`app.json` `"orientation": "default"`, pas de verrou) : la mise en page se décide sur la place disponible (`useWindowDimensions`, paysage = largeur > hauteur), jamais sur le type d'appareil. Chaque `Modal` passe `supportedOrientations={MODAL_ORIENTATIONS}` (iOS). Voir `docs/plans/1.3.md` §0.

## Architecture
**Event-sourcing** pour les matchs. Les événements (`match_events`) sont append-only et constituent la source de vérité. Le score se recalcule toujours depuis les events non annulés. L'undo n'efface pas : il marque `is_cancelled = 1` et ajoute un event `undo`.

## Structure clé
```
app/                    # Expo Router (screens)
  (tabs)/               # Bottom tabs: index (accueil), matches, teams, settings
  match/new.tsx         # match rapide (création)
  match/[id]/           # referee.tsx (match rapide) | arbitrage.tsx (arbitrage officiel) | coach.tsx
                        # lineup.tsx | stats.tsx | summary.tsx | player-stats/[playerId].tsx
  arbitrage/new.tsx     # création d'un match arbitré
  team/[id].tsx, new.tsx
  player/[id]/stats.tsx
  tournament/           # index, new, [id]/ (planning, matchs, classement, levels, round, schedule, qr, scan-result, export)
  onboarding.tsx, about.tsx, scan.tsx
src/
  components/           # ads/, arbitrage/, charts/, court/, qr/, scoring/, settings/, stats/, tactical/, tournament/, ui/
  features/             # match/, scoring/, rotation/, stats/, teams/, tournament/, tactical/, sample/, scanner/, backup/…
  hooks/                # useResponsive (small < 370 / medium < 768 / tablet), useSettingsHydrated
  i18n/                 # 11 langues : fr, en, es, de, it, pt-BR, pl, ru, tr, ja, zh-Hans + languages.ts
  models/
  services/             # database, match/event/team/player/tournament/sanction/substitution… services
  stores/               # scoringStore.ts (Zustand), settingsStore.ts
  theme/                # tokens.ts (palette fixe, spacing, radius, jerseyColors) · colors.ts (thèmes clair/sombre) · useAppTheme.ts
  utils/                # volleyball-rules.ts, constants.ts
__tests__/              # TDD tests (≈ 95 suites)
docs/plans/             # Plan .md pour chaque feature (workflow obligatoire)
```

## Conventions de code
- **Anglais** pour le code, **i18n** pour toutes les chaînes UI, **dans les 11 langues** (`src/i18n/*.json`)
- **Commits conventionnels** : `feat:`, `fix:`, `refactor:`, `test:`, `docs:`
- **TDD** : tests écrits AVANT le code (Jest + jest-expo)
- **Plan** dans `docs/plans/<feature>.md` AVANT chaque feature
- **Types stricts** : pas de `any`, `strict: true` dans tsconfig
- **StyleSheet.create** pour les styles (pas de Tamagui inline styles dans les écrans natifs)
- **lucide-react-native** pour les icônes (pas de @expo/vector-icons)
- **Text / TextInput** : importer ceux de `src/components/ui/Text.tsx` (police système plafonnée ×1,3), jamais ceux de `react-native` (test `layout-adaptive`)

## Design System
- **Clair / sombre** : réglage Apparence (Automatique / Clair / Sombre). Couleurs qui suivent le mode → `useAppTheme()` / `useThemedStyles(makeStyles)` (`src/theme/colors.ts`). Sombre : fond `#0D1117`, surfaces `#161B22`, rouge `#E63946` (boutons `#D62839`), bleu `#1D4ED8`.
- Couleurs **fixes** (identiques dans les deux modes) → `palette` de `tokens.ts` : couleurs d'équipe, maillots (`jerseyColors`), sanctions, `white`/`black`/`ink`, documents exportés. **Aucune couleur hexadécimale écrite à la main dans `app/`** (test `light-mode-cleanup`).
- Libéro et or du tournoi suivent le mode : `colors.libero`, `colors.gold` (jamais `palette.libero` hors tableau tactique).
- Fonts : Inter (Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, Inter_900Black)
- Boutons scoring ≥ 88dp (SCORE_BUTTON_SIZE = 88)
- Feedback haptique sur chaque point (paramétrable dans Settings)

## APIs critiques
- **expo-sqlite** : utiliser UNIQUEMENT l'API async (`openDatabaseAsync`, `withExclusiveTransactionAsync`) — l'API legacy est supprimée
- **Expo Router v6** : `router.navigate()` = alias de `push()` — utiliser `router.back()` / `router.replace()` selon le besoin
- **Zustand v5** : état initial non persisté dans AsyncStorage — vérifier hydration au démarrage
- **Reanimated 4** : babel plugin inclus dans `babel-preset-expo`, pas de config manuelle nécessaire
- **Tamagui v2 RC** : tous `@tamagui/*` doivent être à la même version (`^2.0.0-rc.41`)

## Pièges connus
- `GestureHandlerRootView` doit envelopper TamaguiProvider dans `_layout.tsx`
- `accentPrimaryMuted` est `rgba(230, 57, 70, 0.12)` — pas utilisable en token Tamagui (utiliser directement)
- expo-sqlite `execAsync` ne supporte pas les paramètres — toujours utiliser `runAsync` ou `prepareAsync` pour les requêtes paramétrées
- Supprimer les fichiers template Expo (two.tsx, modal.tsx, EditScreenInfo, Themed, etc.)

## Priorité features restantes
- [x] Composition de départ interactive (drag & drop sur terrain SVG)
- [x] Écran statistiques détaillé avec graphiques (radar, barres) — RadarChart + BarChart SVG
- [x] Filtres historique par équipe/date — status chips + team chips dans matches.tsx
- [ ] Export PDF du résumé de match
- [x] Light mode complet (thèmes clair/sombre, 1.2 ; nettoyage 1.3)
- [ ] 1.3 : audit design + paysage (tous appareils) — écrans de match en disposition paysage, autres écrans utilisables — `docs/plans/1.3.md`
- [ ] 1.4 : disposition paysage du tableau tactique + planning tournoi
- [ ] Notifications de fin de set

## Tests
```bash
npm test                    # Run all tests
npm run test:watch          # Watch mode
npx jest __tests__/volleyball-rules.test.ts  # Rules only
```

## Démarrage
```bash
npm start                   # Expo Dev Server
npm run android             # Android
npx expo start --tunnel     # Si device physique via Expo Go
```
