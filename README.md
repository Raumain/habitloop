# HabitLoop

Application Android personnelle de suivi d’habitudes récurrentes et de tâches ponctuelles, 100 % hors-ligne, sans compte et sans réseau au runtime. Interface en français, thèmes clair et sombre.

## Prérequis

- Node.js LTS et npm
- Bun (tests unitaires)
- JDK 17, Android Studio avec SDK Android (API 35+) et un appareil ou émulateur Android 14+ pour un build natif
- Compte Expo ou build local Gradle (voir `aidd_docs/INSTALL.md`)

## Installation

```bash
npm install
```

## Commandes

```bash
npm start            # démarre le serveur de développement Expo
npm run android      # lance l’application sur un appareil/émulateur Android
npm run typecheck    # vérifie les types TypeScript (tsc --noEmit)
bun test             # exécute les tests unitaires (validation, récurrence, migration SQL)
npm run lint         # vérifie le code avec ESLint (config Expo)
npm run db:generate  # génère une migration Drizzle après modification du schéma
```

L’export d’un bundle Android peut être vérifié sans appareil :

```bash
npx expo export --platform android --output-dir dist
```

## Architecture

- `app/` — routes `expo-router` : liste Aujourd’hui (`index.tsx`), gestion des habitudes (`habits.tsx`, formulaire `habit/[id].tsx`), tâches (`tasks.tsx`, `task/[id].tsx`), calendrier (`calendar.tsx`), statistiques (`stats.tsx`) et réglages (`settings.tsx`, `category/[id].tsx`)
- `src/db/` — client `expo-sqlite` (`enableChangeListener: true`), schéma Drizzle, migrations SQL bundlées via Metro et repositories typés
- `src/modules/habits/` — types, validation, description française, calcul de récurrence (`isHabitDueOnDate`) et service de persistance
- `src/modules/today/` — composition et tri de la liste du jour (habitudes dues et tâches à échéance) et bascule de complétion persistée
- `src/modules/streaks/` — calcul local des séries (série globale de journées complètes et série par habitude sans manquement) à partir de l’historique `habits`, `tasks` et `completions`
- `src/modules/stats/` — calcul local de la heatmap d’activité (une case par jour, du lundi au dimanche, sur les dernières semaines) à partir des complétions enregistrées, filtrable sur les habitudes et les tâches
- `src/modules/quick-add/` — options du choix d’ajout rapide (Tâche / Habitude), routes des formulaires existants et onglet d’accueil cible
- `src/theme/` — tokens clair/sombre, préférence de thème persistée et thème de navigation aligné sur la palette
- `src/components/` — primitives d’interface (boutons avec retour haptique, champs, cartes, bascule de thème, feuille d’ajout rapide)
- `drizzle/` — migrations SQL générées et `migrations.js` consommé par `useMigrations`

Les écrans ne dépendent que des modules métier ; aucune requête réseau n’est effectuée.

## Story #1 — Planifier une habitude récurrente

- Création et modification d’une habitude avec nom, récurrence (quotidienne, jours choisis de la semaine avec au moins un jour, ou mensuelle avec repli sur le dernier jour du mois) et créneau (heure fixe `HH:MM` ou sur la journée).
- Données conservées localement dans SQLite ; suppression logique (`deleted_at`) pour préserver l’historique.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; les validations exécutées sont le typecheck, les tests unitaires, le lint et l’export du bundle Android.

## Story #2 — Gérer ses catégories

- Accès aux réglages depuis l’écran Aujourd’hui (bouton ⚙︎), liste des catégories et formulaire de création / renommage / suppression (`app/settings.tsx`, `app/category/[id].tsx`).
- Données stockées localement dans la table SQLite `categories` (migration `drizzle/0001_categories.sql`) ; aucune requête réseau.
- Catégorie système « Non catégorisé » semée par la migration, non renommable et non supprimable ; suppression d’une catégorie utilisateur : les habitudes liées retombent sur « Non catégorisé ».
- Unicité des noms contrôlée sans tenir compte de la casse ni des espaces superflus, en plus d’un index unique SQL.
- Convention de données : « sans catégorie » est représenté par `category_id NULL` (catégorie système uniquement affichée) ; les habitudes supprimées logiquement conservent leur `category_id` d’origine pour leur historique.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #3 — Ajouter une tâche ponctuelle catégorisée

- Accès à la liste des tâches depuis l’écran Aujourd’hui (bouton « Tâches »), création / modification / suppression dans `app/tasks.tsx` et `app/task/[id].tsx`.
- Une tâche porte un nom, une date d’échéance (`JJ/MM/AAAA` saisie, stockée en date locale `AAAA-MM-JJ` dans `tasks.due_date`), une criticité (`normal`, `important`, `urgent`) et une catégorie existante (sélection parmi les catégories ; « Non catégorisé » stocké comme `category_id NULL`, suppression d’une catégorie → tâches liées décatégorisées).
- Validation : date d’échéance obligatoire et jamais dans le passé (une tâche déjà en retard peut conserver sa date existante lors d’une modification) ; catégorie existante vérifiée.
- Migration `drizzle/0002_amusing_tyrannus.sql` (table `tasks` et index sur `due_date` et `category_id`), module `src/modules/tasks/`, repository `src/db/repositories/tasks.ts`.
- Données conservées localement dans SQLite, aucune requête réseau.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #4 — Suivre sa journée

- La route racine (`app/index.tsx`) affiche la liste « Aujourd’hui » : habitudes planifiées le jour courant et tâches dont la date d’échéance est aujourd’hui, triées urgent puis important puis normal, avec mise en évidence des entrées urgentes (bordure et badge).
- Chaque entrée se coche ou se décoche en un geste (case accessible avec retour haptique) ; l’état est visible immédiatement et conservé localement dans la table SQLite `completions` (migration `drizzle/0003_completions.sql`), avec une seule complétion par occurrence et par jour local.
- Un compteur et une barre d’avancement résument les entrées faites sur le total du jour ; les entrées se modifient en appuyant sur leur contenu.
- La gestion des habitudes est déplacée vers `app/habits.tsx`, accessible depuis l’en-tête d’Aujourd’hui avec les tâches et les réglages ; aucune requête réseau n’est effectuée.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #5 — Recevoir des rappels locaux

- Module `src/modules/notifications/` : planification pure (`plan.ts`, testable hors appareil) et service Android (`service.ts`, seul point de contact avec `expo-notifications`). Tous les rappels sont locaux : aucune requête réseau ni jeton push, fonctionnement hors ligne garanti.
- Migration `drizzle/0004_dusty_ben_grimm.sql` : champs `reminder_enabled` et `reminder_time` sur `habits` et `tasks`. Une habitude à heure fixe rappelle à son heure fixe ; une habitude sur la journée ou une tâche utilise l’heure de rappel configurée.
- Formulaires d’habitude et de tâche : interrupteur « Rappel local » (et heure de rappel dédiée hors heure fixe). L’activation demande l’autorisation de notifications (`POST_NOTIFICATIONS`, Android 14+).
- En cas de refus, l’application reste utilisable : aucun rappel n’est programmé et un message d’erreur indique que sans ces permissions elle ne peut pas fonctionner (formulaire et Réglages).
- Une entrée déjà complétée le jour prévu ne reçoit aucune notification : le rappel est retiré à la complétion et la planification exclut les dates complétées.
- Alarmes exactes : `SCHEDULE_EXACT_ALARM` / `USE_EXACT_ALARM` déclarées ; avec l’autorisation système le rappel est exact, sinon Android le programme de façon inexacte (état affiché dans les Réglages).
- Réconciliation idempotente au lancement (après migrations) et à chaque retour au premier plan : les 14 prochains jours de rappels sont alignés sur les données (et replanifiés après redémarrage ou mise à jour de l’application).
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #6 — Consulter son calendrier

- Écran `app/calendar.tsx`, accessible depuis l’en-tête d’Aujourd’hui (bouton « Calendrier »), avec bascule entre trois vues : jour, semaine (lundi → dimanche) et mois (grille mensuelle commençant le lundi, sélection du jour et détail des entrées).
- Chaque vue affiche les habitudes planifiées sur la période (quotidiennes, jours choisis, mensuelles avec repli sur le dernier jour du mois, à partir de leur jour de création) et les tâches dont la date d’échéance tombe dans la période, toutes statuées « Prévu », « Fait » ou « Manqué » selon la complétion enregistrée et la date du jour.
- Navigation par période précédente / suivante et retour à « Aujourd’hui » ; un appui sur une entrée ouvre son formulaire de modification, et les vues se mettent à jour au retour sur l’écran.
- Module `src/modules/calendar/` : calculs purs des bornes de période, grille mensuelle, libellés français et composition des entrées (`build.ts`, `dates.ts`), testable hors appareil ; repository `src/db/repositories/tasks.ts` étendu avec `listTaskRowsBetween`.
- Données lues uniquement depuis SQLite local (`habits`, `tasks`, `completions`), aucune requête réseau : le calendrier fonctionne hors ligne.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #7 — Gagner de l’XP et monter de niveau

- Module `src/modules/gamification/` : calcul pur et testable hors appareil (`xp.ts`) — 10 XP par habitude complétée, 5 XP par tâche complétée, niveau 1 à 0 XP et seuil cumulé `100 × (n − 1)` pour le niveau n (100 XP par niveau, progression linéaire). L’XP n’est comptée qu’une fois par occurrence et par jour.
- L’XP cumulée est dérivée de l’historique local `completions` (aucune table supplémentaire) : cocher ou décocher une entrée met immédiatement à jour l’XP et le niveau, et le calcul fonctionne hors ligne.
- Seules les complétions des entrées actives comptent (`src/modules/completions/active.ts`, partagé par l’XP, la heatmap, les statistiques et les séries). Supprimer une tâche ou une habitude déjà complétée retire l’XP gagnée pour ses complétions et déclenche un recalcul complet : XP totale, niveau (qui peut redescendre sous un seuil), heatmap, statistiques et streaks. Supprimer un élément incomplet n’a aucun impact sur l’XP ; ses complétions éventuelles restent en base pour l’export.
- Conséquence assumée sur les séries (lecture littérale de la spec) : les complétions d’une entrée supprimée ne comptant plus, ses jours passés restent dus et deviennent manqués ; la série globale et son record sont donc recalculés et peuvent redescendre. L’annulation de la suppression restaure la série exactement comme avant.
- Annuler la suppression restaure l’élément logiquement supprimé (`restoreHabit` / `restoreTask`, reposant sur `restoreHabitRow` / `restoreTaskRow`) ainsi que son XP et les données recalculées. Les formulaires d’habitude et de tâche proposent une snackbar globale « Annuler » (`src/components/undo-snackbar.tsx`, état dans `src/store/undo-store.ts`) pendant quelques secondes après la suppression ; l’annulation publie un signal `revision` qui recharge immédiatement Aujourd’hui, Habitudes, Tâches, Calendrier et Stats. Les opérations de rappel d’une même entrée sont sérialisées pour que suppression et annulation ne se volent pas leur replanification. Le glissement vers la gauche pour supprimer est porté par la story #15.
- Écran `app/(tabs)/stats.tsx` : niveau courant, XP cumulée, barre de progression vers le niveau suivant et détail par habitudes et tâches, rechargés à chaque affichage après suppression ou annulation.
- Règles alignées sur la spec (contrainte dure) et le PRD : 10 XP par habitude complétée, 5 XP par tâche complétée, nombre de complétions unique par occurrence et par jour, seuil cumulé `100 × (n − 1)` pour atteindre le niveau n.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #8 — Suivre ses séries

- Module `src/modules/streaks/` : calcul pur et testable hors appareil (`compute.ts`) et lecture de l’historique local via les repositories (`service.ts`), sans table supplémentaire ni requête réseau.
- Une journée est complète lorsque toutes les habitudes planifiées ce jour-là et toutes les tâches à échéance ce jour-là sont cochées ; la série globale progresse pour chaque journée complète consécutive et une journée sans rien de dû compte comme complète.
- Une habitude ne compte que sur ses jours planifiés (quotidiens, jours choisis, mensuels avec repli sur le dernier jour du mois, à partir de son jour de création) : sa série progresse quand elle y est faite, s’interrompt sur un manquement planifié et un jour non planifié reste neutre.
- Journée en cours : le manquement n’est constaté qu’au passage au jour suivant (00h00 locales), donc une journée du jour encore incomplète ne casse pas encore la série globale ou par habitude.
- Habitudes supprimées : leur historique est conservé en base et dans l’export, mais leurs complétions ne comptent plus dans les séries (elles apparaissent « Supprimée » avec une série à 0) ; annuler la suppression réactive leurs complétions et recalcule les séries.
- Tâches supprimées : la suppression est logique (`deleted_at`, migration `drizzle/0005_soft_delete_tasks.sql`), comme pour les habitudes. Une tâche disparaît des listes, du calendrier et des rappels, mais son échéance et ses complétions restent dans l’historique ; ses complétions sont exclues du calcul actif des séries, de l’XP et de la heatmap, et restaurées en cas d’annulation de la suppression.
- Arbitrage assumé : modifier la récurrence ou la date d’échéance d’une entrée existante recalcule son historique sur la définition actuelle (pas d’historique de versions de récurrence) ; à réévaluer si le report automatique des tâches à 00h00 est implémenté.
- Écran `app/stats.tsx` : carte « Série globale » (série en cours, état de la journée, record) et carte « Séries par habitude » (série en cours et record de chaque habitude), rechargées à chaque affichage pour refléter immédiatement une coche ou une décoche.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #9 — Visualiser sa heatmap d’activité

- Module `src/modules/stats/` : calcul pur et testable hors appareil (`compute.ts`) et lecture de l’historique local via le repository `src/db/repositories/stats.ts` (`service.ts`), sans table supplémentaire ni requête réseau.
- Heatmap façon GitHub affichée dans l’écran `app/stats.tsx` (`src/components/activity-heatmap.tsx`) : une colonne par semaine (lundi → dimanche, 20 dernières semaines), une case par jour dont la couleur traduit le nombre de complétions enregistrées ce jour-là, sur une échelle relative de 4 niveaux avec légende « Moins → Plus ».
- Par défaut la heatmap compte les habitudes et les tâches complétées ; un sélecteur permet de basculer sur les habitudes seules ou les tâches seules. Le jour courant est mis en évidence et un appui sur une case affiche le détail du jour (nombre de complétions, habitudes et tâches) avec retour haptique.
- Les complétions des habitudes et tâches supprimées restent comptées (leur historique est conservé dans la table `completions`), et le calcul est dédoublonné par occurrence et par jour. Les complétions sont relues à chaque affichage de l’écran : cocher ou décocher une entrée met la heatmap à jour immédiatement.
- Données lues uniquement depuis SQLite local (`completions`), aucune requête réseau : la heatmap fonctionne hors ligne. Palette dédiée en thème clair et en thème sombre.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #12 — Supprimer le flash blanc des transitions

- Thème React Navigation (`ThemeProvider`, `DefaultTheme`/`DarkTheme`) aligné sur la palette de l’application (`src/theme/navigation.ts`) : `background` et `card` reprennent le fond clair ou sombre au lieu du blanc/gris par défaut du thème clair de React Navigation.
- Pile native et onglets configurés avec ce fond thémé (`contentStyle` de toutes les routes, `sceneStyle` des onglets), y compris pendant les retours système et in-app.
- Fond de la vue racine Android mis à jour avec `expo-system-ui` (`SystemUI.setBackgroundColorAsync`) à chaque changement de thème, avant de masquer le splash screen ; `backgroundColor` global déclaré dans `app.json` pour la fenêtre Android.
- Préférence de thème hydratée de façon synchrone après les migrations, avant le premier rendu de la navigation, afin d’éviter un flash du thème système au démarrage.
- Aucune requête réseau ajoutée ; les transitions existantes (`slide_from_right`) restent actives et fluides hors ligne.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #13 — Ajouter rapidement une tâche ou une habitude

- Bouton d’ajout rapide (`+`) toujours accessible sur l’accueil (`app/(tabs)/index.tsx`), au-dessus de la barre d’onglets ; il ouvre une feuille de choix thémée (`src/components/quick-add-sheet.tsx`) proposant exactement « Tâche » ou « Habitude », plus « Annuler ».
- Choisir « Tâche » ouvre le formulaire complet existant `/task/new` ; choisir « Habitude » ouvre `/habit/new`. Les options et leurs routes sont décrites dans le module testable `src/modules/quick-add/`.
- Valeurs par défaut sans champ nouveau (`src/modules/tasks/defaults.ts`, `src/modules/habits/defaults.ts`) : tâche à la date du jour (fuseau local), criticité « normal » et catégorie système « Non catégorisé » (`category_id NULL`) ; habitude quotidienne, sur la journée, sans rappel.
- À la sélection d’un type, l’onglet correspondant de l’accueil devient actif : après enregistrement, le retour (`router.back()`) ramène sur l’accueil avec l’élément créé visible (rechargement au focus). Les formulaires de création proposent aussi un bouton « Annuler » explicite, en plus du retour, et n’écrivent rien tant que l’enregistrement n’a pas lieu.
- Aucune requête réseau ajoutée : les créations passent par les services et repositories SQLite existants et sont conservées localement sur l’appareil.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #14 — Compléter au tap et modifier par appui long

- Sur l’accueil (`app/(tabs)/index.tsx` via `src/components/today-item-card.tsx`), l’écran Tâches (`app/tasks.tsx` via `src/components/task-card.tsx`) et l’écran Habitudes (`app/habits.tsx` via `src/components/habit-card.tsx`), un tap n’importe où sur la carte complète ou décoche l’élément, avec retour visuel optimiste immédiat et retour haptique ; un re-tap décoche.
- Un appui long sur la carte ouvre le formulaire de modification de l’élément sans le compléter (`onPress` + `onLongPress` sur un unique `Pressable` racine, `delayLongPress` 450 ms ; `onPress` n’est pas déclenché après `onLongPress`).
- Plus de case dédiée : toute la carte est une cible unique (un seul `Pressable` par carte, aucune case ni `Pressable` imbriqué) ; la pastille `✓` est purement visuelle.
- L’action « Modifier » reste accessible aux lecteurs d’écran via les actions d’accessibilité dédiées (« Cocher »/« Décocher » et « Modifier »), décrites dans le module pur `src/modules/today/interaction.ts` et branchées via `accessibilityActions` + `onAccessibilityAction` ; l’indication d’usage est « Tapez pour cocher ou décocher, appui long pour modifier ».
- Les écrans Tâches et Habitudes lisent l’état complété depuis le module `today` (`listTaskCompletionStates`, `listCompletedHabitIds`) et persistent chaque bascule via `toggleTodayItemCompleted` (table `completions`), ce qui garde la cohérence avec le calendrier, la heatmap, les statistiques, l’XP et les séries ; les erreurs de mise à jour sont affichées dans une carte d’erreur thémée.
- État local et hors ligne uniquement, aucune requête réseau : les complétions sont stockées dans SQLite local et relues au retour sur chaque écran (rechargement au focus).
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.

## Story #15 — Supprimer une entrée par glissement

- Sur l’accueil (`app/(tabs)/index.tsx` via `src/components/today-item-card.tsx`), l’écran Tâches (`app/tasks.tsx` via `src/components/task-card.tsx`) et l’écran Habitudes (`app/habits.tsx` via `src/components/habit-card.tsx`), glisser n’importe quelle carte vers la gauche révèle un bouton « Supprimer ». Le geste fonctionne aussi pour les éléments terminés repliés en bas de chaque catégorie, et reste disponible hors ligne.
- Le glissement est porté par le composant réutilisable `src/components/swipe-to-delete.tsx` (`ReanimatedSwipeable` avec `renderRightActions`, largeur d’action `96` et retour haptique) ; il s’oppose verticalement au défilement des listes et enveloppe la carte sans ajouter de `Pressable` racine, afin de préserver le tap et l’appui long de la story #14.
- Un tap sur « Supprimer » supprime logiquement l’élément via le module `src/modules/deletion/` (`deleteItemWithUndo` → `deleteHabit` / `deleteTask`) puis propose une annulation dans la snackbar globale `src/components/undo-snackbar.tsx` pendant quelques secondes. L’annulation restaure l’élément (`restoreHabit` / `restoreTask`) ainsi que son XP et les données recalculées.
- Supprimer une tâche ou une habitude déjà complétée retire l’XP gagnée pour ses complétions et recalcule XP totale, niveau (qui peut redescendre sous un seuil), heatmap, statistiques et séries ; supprimer un élément incomplet ne change pas l’XP. L’annulation restaure l’élément, son XP et les données recalculées ; les écrans se rechargent immédiatement après suppression et sur le signal `undoRevision` après annulation.
- Aucune requête réseau : suppression, annulation et recalculs reposent uniquement sur SQLite local et les modules métier existants.
- Limite de validation : l’émulateur Android n’est pas disponible dans l’environnement de la story ; validations exécutées : typecheck, tests unitaires, lint et export du bundle Android.
