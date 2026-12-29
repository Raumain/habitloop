# HabitLoop

## Target

Permettre à un utilisateur unique de suivre ses habitudes récurrentes et ses tâches ponctuelles sur Android, entièrement hors-ligne et sans compte, avec des données conservées sur l'appareil.

## Hard constraints

- Application Android uniquement, cible Android 17, compatible Android 14+.
- Fonctionne 100 % hors-ligne au runtime, sans compte, sans authentification et sans aucune requête réseau.
- Toutes les données restent sur l'appareil et sont conservées après fermeture et redémarrage de l'application.
- Interface entièrement en français, avec thème clair ou thème sombre choisi par l'utilisateur.
- Aucune catégorie utilisateur n'est prédéfinie ; une catégorie système « Non catégorisé » recueille les entrées sans catégorie et celles dont la catégorie a été supprimée, et ne peut être ni renommée ni supprimée.
- Deux catégories ne peuvent pas porter le même nom.
- Trois niveaux de criticité ordonnés « normal » < « important » < « urgent » ; dans chaque catégorie de l'accueil, les éléments sont triés du plus urgent au moins urgent et chaque niveau est mis en évidence visuellement.
- La navigation principale repose sur une navbar fixe en bas de l'écran composée d'exactement trois onglets : Accueil, Calendrier et Stats ; l'onglet actif est visible, les Réglages restent accessibles depuis l'en-tête de l'accueil et aucune barre de navigation n'est affichée en haut de l'accueil. Les écrans complets Habitudes et Tâches restent accessibles depuis les onglets correspondants de l'accueil.
- Aucun flash blanc ni page blanche clignotante n'apparaît lors d'un retour ou d'une transition, en thème clair comme en thème sombre, pour toutes les navigations.
- L'accueil présente deux onglets séparés « Tâches » et « Habitudes » ; chaque onglet affiche un badge comptant les éléments incomplets en retard ou dus aujourd'hui (habitudes planifiées aujourd'hui, tâches dues aujourd'hui ou en retard). Les éléments sont groupés par catégorie, les catégories vides sont masquées et la catégorie système « Non catégorisé » apparaît en dernier. Les éléments terminés sont repliés en bas de chaque catégorie, barrés, et ne sont pas comptés dans le badge.
- Sur l'accueil, l'écran Tâches et l'écran Habitudes, un tap n'importe où sur la carte complète l'élément (retour visuel et haptique immédiat) et un re-tap le décoche ; un appui long ouvre l'édition de l'élément sans le compléter. L'action Modifier reste accessible aux lecteurs d'écran via une action d'accessibilité dédiée.
- Sur toute carte de tâche ou d'habitude (accueil onglets Tâches et Habitudes, écrans complets Tâches et Habitudes, y compris les éléments terminés), un glissement vers la gauche révèle un bouton Supprimer ; un tap sur ce bouton supprime l'élément, et une snackbar permet d'annuler la suppression pendant quelques secondes et restaure l'élément. Ce geste fonctionne hors ligne.
- Un bouton d'ajout rapide sur l'accueil propose le choix Tâche ou Habitude puis ouvre le formulaire complet existant de création ; après enregistrement, l'application revient à l'accueil avec l'élément visible, et une annulation n'entraîne aucune création.
- Une habitude se planifie selon une seule des trois récurrences : quotidienne, jours choisis de la semaine (au moins un jour sélectionné) ou mensuelle (si le jour choisi n'existe pas dans le mois, l'occurrence tombe le dernier jour du mois), avec en plus une planification à heure fixe ou sur la journée.
- La planification d'une tâche ponctuelle à une date passée est impossible.
- Chaque habitude complétée rapporte 10 XP et chaque tâche complétée rapporte 5 XP ; pour atteindre le niveau n (n ≥ 2), l'XP cumulé requis est de 100 × (n−1), le niveau 1 étant à 0 XP.
- Une occurrence d'habitude ou de tâche ne peut être complétée qu'une seule fois par jour ; l'XP correspondante n'est accordée qu'une fois par occurrence et par jour.
- Supprimer une tâche ou une habitude déjà complétée retire l'XP gagnée pour ses complétions et déclenche un recalcul complet : XP totale, niveau (qui peut redescendre si l'XP passe sous un seuil), heatmap, statistiques et streaks. Supprimer un élément incomplet n'a aucun impact sur l'XP. L'annulation d'une suppression restaure l'élément, son XP et les données recalculées.
- La journée est définie par le fuseau horaire local de l'appareil. Une journée due est manquée dès qu'au moins une habitude ou tâche due ce jour-là n'est pas complétée, constat établi à 00h00 au passage au jour suivant ; une journée sans rien de dû compte comme journée complète et prolonge la streak globale.
- La streak par habitude compte les jours consécutifs complétés parmi les jours où l'habitude est due ; un jour non planifié est neutre.
- Toute tâche ponctuelle non complétée est automatiquement reportée au lendemain à 00h00 : sa date d'échéance devient la date du jour, la date initialement prévue est conservée dans son historique, et sa criticité et son éventuel rappel sont conservés, le rappel se décalant avec le report.
- Un rappel est configurable individuellement par habitude et par tâche ; à l'échéance, aucune notification n'est envoyée si l'élément est déjà complété, sinon la notification arrive dans un délai maximal de 30 minutes après l'heure prévue.
- Une entrée planifiée à heure fixe envoie une notification au moment programmé ; une entrée planifiée sur la journée suit son rappel configuré.
- Si l'utilisateur refuse ou révoque la permission de notifications, l'application affiche un message d'erreur indiquant que sans ces permissions elle ne peut pas fonctionner.
- La suppression d'une habitude conserve son historique pour les statistiques ; les habitudes supprimées restent incluses dans les données exportées, mais leurs complétions ne comptent plus dans l'XP, le niveau, la heatmap, les statistiques et les streaks.
- L'export JSON inclut l'ensemble des données de suivi : habitudes, tâches, catégories, occurrences, XP, niveaux, streaks et historique des habitudes supprimées.
- Le thème clair ou sombre est choisi par l'utilisateur.
- Les transitions, micro-interactions et retours haptiques sont présents sur les actions principales, avec une animation fluide à au moins 60 fps sur l'appareil Android cible.
- Budget de 0 € : aucun service payant ni hébergement.

## Non-goals

- Multi-utilisateur, comptes, authentification.
- Synchronisation cloud, temps réel, partage social ou multi-appareils.
- Backend ou service hébergé.
- iOS, web, desktop.
- Intégrations externes (montres connectées, agrégateurs de santé, calendriers système).
- Monétisation, publicité, analyses réseau.
- Coaching ou suggestions automatiques par intelligence artificielle.
- Autres langues que le français.
- Autres règles de récurrence que quotidien, jours choisis de la semaine et mensuel.

## Done-when

- Créer, modifier et supprimer une habitude ou une tâche est possible, et les données sont conservées après fermeture et redémarrage de l'application.
- L'accueil présente deux onglets séparés « Tâches » et « Habitudes », chacun avec un badge du nombre d'éléments incomplets en retard ou dus aujourd'hui (habitudes planifiées aujourd'hui, tâches dues aujourd'hui ou en retard) ; les éléments sont groupés par catégorie, les catégories vides sont masquées, la catégorie système « Non catégorisé » apparaît en dernier et les éléments de chaque catégorie sont triés urgent puis important puis normal, avec les éléments urgents mis en évidence.
- Dans chaque catégorie de l'accueil, les éléments terminés apparaissent dans une section repliée en bas, barrés, et ne sont pas comptés dans le badge.
- Un tap n'importe où sur la carte d'un élément, depuis l'accueil, l'écran Tâches et l'écran Habitudes, complète l'élément avec un retour visuel et haptique immédiat, un re-tap le décoche, et un appui long ouvre l'édition sans le compléter ; l'action Modifier reste disponible pour les lecteurs d'écran via une action d'accessibilité dédiée.
- Sur toute carte de tâche ou d'habitude (accueil onglets Tâches et Habitudes, écrans complets Tâches et Habitudes, éléments terminés inclus), glisser vers la gauche révèle un bouton Supprimer ; un tap sur ce bouton supprime l'élément et une snackbar permet d'annuler pendant quelques secondes en restaurant l'élément et son XP. Le geste fonctionne hors ligne.
- Supprimer une tâche ou une habitude complétée retire l'XP gagnée pour ses complétions et recalcule XP totale, niveau (qui peut redescendre sous un seuil), heatmap, statistiques et streaks ; supprimer un élément incomplet ne change pas l'XP, et annuler une suppression restaure l'élément et son XP.
- Un bouton d'ajout rapide sur l'accueil propose le choix Tâche ou Habitude puis ouvre le formulaire complet existant de création ; après enregistrement, l'application revient à l'accueil avec l'élément visible, et une annulation n'entraîne aucune création.
- La navbar fixe en bas de l'écran comporte exactement trois onglets (Accueil, Calendrier, Stats), l'onglet actif est visible, les Réglages restent accessibles depuis l'en-tête de l'accueil et les écrans complets Habitudes et Tâches restent accessibles depuis les onglets correspondants de l'accueil.
- Aucun flash blanc ni page blanche clignotante n'apparaît lors d'un retour ou d'une transition, en thème clair comme en thème sombre, pour toutes les navigations.
- Cocher ou décocher une entrée met immédiatement à jour l'accueil, le calendrier, la heatmap, les statistiques, l'XP et les streaks, sans action manuelle supplémentaire.
- Les vues calendaires jour, semaine et mois affichent correctement les entrées planifiées, complétées et manquées.
- La heatmap affiche par défaut le nombre d'habitudes et de tâches marquées comme complétées pour chaque jour ; l'utilisateur peut basculer pour n'afficher que les habitudes ou que les tâches.
- Les statistiques affichent le niveau, l'XP, la streak globale et la streak par habitude, cohérents avec l'historique de complétion.
- Une entrée planifiée à heure fixe notifie au moment programmé ; une entrée sur la journée suit son rappel configuré ; aucune notification n'est émise pour un élément déjà complété ; la notification arrive au plus tard 30 minutes après l'heure prévue.
- Les catégories peuvent être ajoutées, renommées et supprimées ; deux catégories ne peuvent pas porter le même nom ; la catégorie système « Non catégorisé » ne peut être ni renommée ni supprimée.
- L'export ouvre un sélecteur système permettant de choisir le dossier de destination et y enregistre un fichier JSON valide sous un nom proposé.
- La restauration passe par le sélecteur de fichiers système : l'utilisateur choisit un fichier JSON ; l'application remplace les données existantes par celles du fichier s'il est valide, et affiche une erreur explicite indiquant la raison lorsque l'import n'est pas possible.
- En cas d'échec d'écriture de l'export (stockage plein, annulation), l'application affiche une erreur explicite.
- Après un refus ou une révocation de la permission de notifications, l'application affiche un message d'erreur indiquant qu'elle ne peut pas fonctionner sans ces permissions.
- Après un redémarrage ou une mise à jour de l'application, les rappels planifiés sont replanifiés.
- Toute tâche ponctuelle non complétée est reportée au lendemain à 00h00, avec la date initialement prévue conservée dans son historique, et sa criticité et son rappel conservés et décalés.
- La journée est évaluée dans le fuseau horaire local : une journée due avec au moins une entrée incomplète est manquée à 00h00, et une journée sans rien de dû est complète et prolonge la streak globale.
- Le thème clair ou sombre s'applique à toute l'interface, entièrement en français.
- Aucune requête réseau n'est effectuée au runtime et aucun compte n'est requis ; toutes les données restent sur l'appareil.
- Les transitions, micro-interactions et retours haptiques sont présents sur les actions principales, avec une animation fluide à au moins 60 fps sur l'appareil Android cible (Android 17).

## Open Questions

None

## Context

- PRD source : `aidd_docs/tasks/2026_12/2026_12_29-habitloop-prd.md`
- Rapport de zones d'ombre (aucun écart) : `aidd_docs/tasks/2026_12/2026_12_29-habitloop-prd-shadow-report.md`
- Backlog (15 stories) : `aidd_docs/backlog/stories/`
- Document de cadrage : `aidd_docs/INSTALL.md`
