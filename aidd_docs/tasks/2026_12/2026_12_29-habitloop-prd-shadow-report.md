---
source: aidd_docs/tasks/2026_12/2026_12_29-habitloop-prd.md
generated_at: 2026-12-29T14:10:47+01:00
status: clean
---

# Shadow Areas Report

Source: `aidd_docs/tasks/2026_12/2026_12_29-habitloop-prd.md`
Generated: `2026-12-29T14:10:47+01:00`

Total gaps: 0 | Blocker: 0 | Major: 0 | Minor: 0

---

## Gaps by Category

### unstated assumption

#### Closed

**[major]** Does the device's local timezone define the day boundary for streaks and task rollover?
> Une journée due est manquée dès qu'au moins une habitude ou tâche due ce jour-là n'est pas complétée ; une journée sans rien de dû compte comme journée complète et prolonge la streak globale.

**[major]** Is each habit or task occurrence completable only once per day, with XP granted at most once?
> Cocher ou décocher une entrée met immédiatement à jour la liste du jour, le calendrier, la heatmap, les statistiques, l'XP et les streaks, sans action manuelle supplémentaire.

**[minor]** Is the system category « Non catégorisé » protected from renaming and deletion?
> Une catégorie système « Non catégorisé » recueille les entrées sans catégorie et celles dont la catégorie a été supprimée.

### ambiguous term

#### Closed

**[major]** What base threshold and linear increment define the XP required to reach each level?
> le nombre d'XP requis pour passer au niveau suivant croît linéairement avec le niveau.

**[major]** Which metric does each heatmap cell encode: habits only, tasks included, or total XP?
> Rendre la régularité visible : heatmap façon GitHub, vues calendaires jour / semaine / mois, streaks.

**[major]** What are the names and ranking order of the three criticality levels?
> Permettre de hiérarchiser les habitudes et les tâches avec trois niveaux de criticité (urgence), qui trient la liste du jour et sont mis en évidence visuellement.

**[major]** What behavior differs between a fixed-time entry and an all-day entry beyond notification timing?
> En tant qu'utilisateur, je veux créer une habitude récurrente (quotidienne, certains jours de la semaine, ou mensuelle) avec sa planification (heure fixe ou simple journée), sa catégorie et son niveau de criticité, afin de la retrouver au bon moment et avec la bonne priorité.

**[major]** Does « l'ensemble des données de suivi » include categories, XP, levels, streaks, and deleted-habit history?
> L'export JSON produit un téléchargement local d'un fichier valide contenant l'ensemble des données de suivi ; la restauration de ce fichier rétablit ces données en remplaçant les données existantes.

**[minor]** How many weeks of continuous use define the success target?
> l'utilisateur peut gérer son quotidien complet (habitudes, tâches, priorités, rappels) depuis l'app pendant plusieurs semaines sans friction, avec une fiabilité totale des données après redémarrage.

### missing edge case

#### Closed

**[major]** Which date does a monthly habit scheduled for the 29th, 30th, or 31st use in a shorter month?
> Une habitude se planifie selon l'une des trois récurrences : quotidienne, jours choisis de la semaine, mensuelle, avec en plus une planification à heure fixe ou sur la journée.

**[major]** When during the day is an incomplete day first counted as missed for the global streak?
> Une journée due est manquée dès qu'au moins une habitude ou tâche due ce jour-là n'est pas complétée ; une journée sans rien de dû compte comme journée complète et prolonge la streak globale.

**[major]** What happens to the original due date in the calendar and history when an incomplete task is rolled over?
> Toute tâche ponctuelle non complétée est automatiquement reportée au lendemain, en conservant sa criticité et son éventuel rappel, qui se décale avec le report.

**[minor]** What happens when a weekly habit is saved with no weekday selected?
> En tant qu'utilisateur, je veux créer une habitude récurrente (quotidienne, certains jours de la semaine, ou mensuelle) avec sa planification (heure fixe ou simple journée), sa catégorie et son niveau de criticité, afin de la retrouver au bon moment et avec la bonne priorité.

**[minor]** What happens when a category is created or renamed with the same name as an existing category?
> les catégories peuvent être ajoutées, renommées et supprimées.

**[minor]** What happens when a one-off task is planned on a past calendar date?
> je veux naviguer dans un calendrier jour / semaine / mois, afin de consulter et planifier mes entrées dans le temps.

### missing failure mode

#### Closed

**[major]** What does the app do when the user denies or revokes notification permission?
> Autorisations système Android pour les notifications et les rappels à heure fixe, accordées par l'utilisateur.

**[major]** What does the app return when the selected restore file is malformed, truncated, or from an incompatible schema version?
> la restauration de ce fichier rétablit ces données en remplaçant les données existantes.

**[major]** How are pending reminders rescheduled after a device reboot or app update?
> Un rappel est configurable individuellement par habitude et par tâche ; à l'échéance, aucune notification n'est envoyée si l'élément est déjà complété.

**[minor]** What does the app show when writing the JSON export fails because device storage is full?
> L'export JSON produit un téléchargement local d'un fichier valide contenant l'ensemble des données de suivi ; la restauration de ce fichier rétablit ces données en remplaçant les données existantes.

### missing acceptance criterion

#### Closed

**[major]** Which acceptance criterion verifies the heatmap cells and statistics values against a known completion history?
> En tant qu'utilisateur, je veux visualiser une heatmap et mes statistiques (niveau, XP, streak globale, streak par habitude), afin de constater ma régularité et rester motivé.

**[major]** How soon after the scheduled time must the notification for an incomplete entry arrive?
> Un rappel est configurable individuellement par habitude et par tâche ; à l'échéance, aucune notification n'est envoyée si l'élément est déjà complété.

**[minor]** Which frame-rate threshold and reference device prove that an animation is « fluide »?
> Les transitions, micro-interactions et retours haptiques sont présents sur les actions principales, avec une animation fluide sur un appareil Android 14+.

### missing dependency

#### Closed

**[major]** Which local notification scheduling mechanism (AlarmManager, WorkManager, or expo-notifications) delivers fixed-time reminders on Android 14?
> En tant qu'utilisateur, je veux configurer un rappel local par habitude ou tâche, qui ne m'alerte que si l'élément n'est pas encore complété, afin de ne pas être dérangé inutilement.

**[major]** Which Android storage API and folder receive the exported JSON file and provide it back during restore?
> En tant qu'utilisateur, je veux exporter mes données en JSON en téléchargement local et pouvoir les restaurer en remplaçant les données existantes, afin de sauvegarder ou retrouver mon suivi.
