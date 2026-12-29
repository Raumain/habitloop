# HabitLoop

Application Android personnelle de suivi d'habitudes récurrentes et de tâches ponctuelles, qui rend la régularité visible et motivante au quotidien, entièrement hors-ligne et sans compte.

## Vue d'ensemble

HabitLoop s'adresse à un utilisateur unique qui veut suivre ses habitudes et ses tâches au quotidien depuis son téléphone Android. La valeur vient de trois choses réunies : une vue claire de ce qu'il y a à faire aujourd'hui et de sa régularité dans le temps, une priorisation par niveau d'urgence (criticité), et une expérience soignée (esthétique, micro-interactions, transitions animées) qui donne envie d'ouvrir l'app chaque jour. Aucune donnée ne quitte l'appareil et l'app fonctionne sans réseau ni compte.

## Problème

Suivre ses habitudes et ses tâches au quotidien se disperse aujourd'hui entre plusieurs outils ou de simples notes : pas de vue unique, pas de visualisation de la régularité, aucune distinction d'urgence entre les choses à faire, et peu de motivation sur la durée. Les applications existantes demandent souvent un compte, une connexion réseau, ou sont chargées et peu agréables à utiliser. Le coût est mesurable : habitudes oubliées, tâches urgentes noyées dans la masse, abandon progressif faute de retour visible sur les progrès.

## Objectifs

- Permettre de savoir en un coup d'œil ce qu'il reste à faire aujourd'hui et de cocher une entrée en un geste.
- Rendre la régularité visible : heatmap façon GitHub (par défaut habitudes et tâches complétées, filtrable sur les habitudes seules ou les tâches seules), vues calendaires jour / semaine / mois, streaks.
- Entretenir la motivation par une gamification lisible : 10 XP par habitude complétée, 5 XP par tâche complétée, niveaux progressifs (100 XP par niveau ; seuil cumulé pour atteindre le niveau n : 100 × (n−1)), streak globale de journée complète, streak par habitude sans manquement. Supprimer un élément déjà complété retire l'XP gagnée et recalcule niveau, heatmap, statistiques et streaks (le niveau peut redescendre).
- Permettre une suppression rapide et réversible : glisser une carte de tâche ou d'habitude vers la gauche révèle un bouton Supprimer, avec une snackbar permettant d'annuler et de restaurer l'élément et son XP.
- Permettre de hiérarchiser les habitudes et les tâches avec trois niveaux de criticité (urgence) — « normal », « important », « urgent » — qui trient les éléments de chaque catégorie de l'accueil (le plus urgent en premier) et sont mis en évidence visuellement.
- Garantir une expérience perçue comme soignée : animations fluides (60 fps), transitions, micro-interactions et retours haptiques.
- Fonctionner 100 % hors-ligne, sans compte ni dépendance réseau au runtime, avec des données conservées sur l'appareil.
- Donner le contrôle sur ses données : catégories entièrement gérables, rappels configurables par entrée et notifiant seulement l'incomplet, export JSON téléchargeable et restaurable via un sélecteur système.
- Cible de réussite : l'utilisateur peut gérer son quotidien complet (habitudes, tâches, priorités, rappels) depuis l'app, avec une fiabilité totale des données après redémarrage.

## Hors périmètre

- Multi-utilisateur, comptes, authentification.
- Synchronisation cloud, temps réel, partage social ou multi-appareils.
- Backend ou service hébergé.
- iOS, web, desktop : Android uniquement (appareil cible Android 17, compatibilité Android 14+).
- Intégrations externes (montres connectées, agrégateurs de santé, calendriers système).
- Monétisation, publicité, analyses réseau.
- Coaching ou suggestions automatiques par intelligence artificielle.
- Autres langues que le français.
- Autres règles de récurrence que quotidien, jours choisis de la semaine et mensuel.

## User Stories

- En tant qu'utilisateur, je veux créer une habitude récurrente (quotidienne, certains jours de la semaine, ou mensuelle) avec sa planification (heure fixe ou simple journée), sa catégorie et son niveau de criticité, afin de la retrouver au bon moment et avec la bonne priorité.
- En tant qu'utilisateur, je veux créer une tâche ponctuelle catégorisée avec son niveau de criticité, afin de suivre ce que j'ai à faire une seule fois et d'identifier ce qui est urgent.
- En tant qu'utilisateur, je veux voir sur l'accueil deux onglets séparés « Tâches » et « Habitudes », chacun avec un badge comptant les éléments incomplets en retard ou dus aujourd'hui, les éléments groupés par catégorie (catégories vides masquées, « Non catégorisé » en dernier), triés par criticité (urgent, puis important, puis normal) avec les éléments urgents mis en évidence et les éléments terminés repliés en bas de chaque catégorie et barrés, afin de savoir quoi faire en priorité et de visualiser ce qu'il reste sur chaque onglet.
- En tant qu'utilisateur, je veux qu'un tap n'importe où sur la carte d'un élément (accueil, écran Tâches, écran Habitudes) le complète avec un retour visuel et haptique immédiat, qu'un re-tap le décoche et qu'un appui long ouvre son édition sans le compléter, afin de manipuler mes entrées vite et sans erreur, tout en gardant l'action Modifier accessible aux lecteurs d'écran.
- En tant qu'utilisateur, je veux ajouter rapidement une tâche ou une habitude depuis un bouton sur l'accueil qui me propose le choix Tâche ou Habitude puis ouvre le formulaire complet de création, afin de créer un élément en quelques gestes et de le retrouver aussitôt sur l'accueil.
- En tant qu'utilisateur, je veux naviguer avec une navbar fixe en bas de l'écran composée de trois onglets (Accueil, Calendrier, Stats) avec l'onglet actif visible et les Réglages accessibles depuis l'en-tête de l'accueil, afin de me repérer et d'accéder à l'essentiel d'un pouce.
- En tant qu'utilisateur, je veux qu'aucun flash blanc ni page blanche clignotante n'apparaisse lors d'un retour ou d'une transition, en thème clair comme en thème sombre, afin de profiter d'une expérience fluide et soignée.
- En tant qu'utilisateur, je veux que mes tâches ponctuelles non faites soient reportées au lendemain, afin de ne rien perdre de vue.
- En tant qu'utilisateur, je veux naviguer dans un calendrier jour / semaine / mois, afin de consulter et planifier mes entrées dans le temps.
- En tant qu'utilisateur, je veux visualiser une heatmap et mes statistiques (niveau, XP, streak globale, streak par habitude), afin de constater ma régularité et rester motivé.
- En tant qu'utilisateur, je veux configurer un rappel local par habitude ou tâche, qui ne m'alerte que si l'élément n'est pas encore complété, afin de ne pas être dérangé inutilement.
- En tant qu'utilisateur, je veux gérer mes catégories (aucune catégorie prédéfinie, ajout, modification, suppression), afin d'organiser mes entrées selon mes propres thèmes.
- En tant qu'utilisateur, je veux exporter mes données en JSON en choisissant la destination via un sélecteur système et pouvoir les restaurer via un sélecteur de fichier en remplaçant les données existantes, afin de sauvegarder ou retrouver mon suivi.
- En tant qu'utilisateur, je veux choisir entre thème clair et thème sombre, afin d'utiliser l'app selon ma préférence.
- En tant qu'utilisateur, je veux supprimer une tâche ou une habitude en glissant sa carte vers la gauche puis en tapant sur Supprimer, avec une snackbar permettant d'annuler pendant quelques secondes, afin de retirer un élément rapidement et sans risque de perte.
- En tant qu'utilisateur, je veux que supprimer une tâche ou une habitude déjà complétée retire l'XP gagnée pour ses complétions et recalcule niveau, heatmap, statistiques et streaks, afin que ma progression reste cohérente avec mes données.

## Critères d'acceptation

- Créer, modifier et supprimer une habitude ou une tâche est possible, et les données sont conservées après fermeture et redémarrage de l'app.
- Une habitude se planifie selon l'une des trois récurrences : quotidienne, jours choisis de la semaine (au moins un jour doit être sélectionné), mensuelle (si le jour choisi n'existe pas dans le mois, l'occurrence tombe le dernier jour du mois), avec en plus une planification à heure fixe ou sur la journée.
- Chaque habitude et chaque tâche porte un niveau de criticité parmi trois niveaux d'urgence nommés « normal », « important » et « urgent », dans cet ordre croissant.
- L'accueil présente deux onglets séparés « Tâches » et « Habitudes ». Chaque onglet affiche un badge/compteur du nombre d'éléments incomplets en retard ou dus aujourd'hui (habitudes planifiées aujourd'hui, tâches dues aujourd'hui ou en retard).
- Sur l'accueil, les éléments sont groupés par catégorie ; les catégories vides sont masquées et la catégorie système « Non catégorisé » apparaît en dernier. Dans chaque catégorie, les éléments sont triés par criticité (les éléments les plus urgents en premier : urgent, important, normal) et chaque niveau de criticité est mis en évidence visuellement. Les éléments terminés apparaissent dans une section repliée en bas de chaque catégorie, barrés, et ne sont pas comptés dans le badge.
- Depuis l'accueil, l'écran Tâches et l'écran Habitudes, un tap n'importe où sur la carte complète l'élément (retour visuel et haptique immédiat) et un re-tap le décoche ; un appui long ouvre l'édition de l'élément sans le compléter. Toute la carte est la cible (aucune case dédiée nécessaire) ; l'action Modifier reste accessible aux lecteurs d'écran via une action d'accessibilité dédiée.
- Un bouton d'ajout rapide sur l'accueil propose le choix Tâche ou Habitude puis ouvre le formulaire complet existant de création. Après enregistrement, l'app revient à l'accueil avec l'élément visible ; une annulation n'entraîne aucune création.
- La navigation principale se fait via une navbar fixe en bas de l'écran composée d'exactement trois onglets : Accueil, Calendrier et Stats. L'onglet actif est visible. Les Réglages restent accessibles depuis l'en-tête de l'accueil ; les boutons de navigation en haut de l'accueil disparaissent ; les écrans complets Habitudes et Tâches restent accessibles depuis les onglets correspondants de l'accueil (gestion complète).
- Aucun flash blanc ni page blanche clignotante n'apparaît lors d'un retour ou d'une transition, en thème clair comme en thème sombre, pour toutes les navigations.
- Une occurrence d'habitude ou de tâche ne peut être complétée qu'une seule fois par jour ; l'XP correspondante n'est accordée qu'une fois par occurrence et par jour. Cocher ou décocher une entrée met immédiatement à jour l'accueil, le calendrier, la heatmap, les statistiques, l'XP et les streaks, sans action manuelle supplémentaire.
- Chaque habitude complétée rapporte 10 XP et chaque tâche complétée rapporte 5 XP ; pour atteindre le niveau n (n ≥ 2), l'XP cumulé requis est de 100 × (n−1) (base = 100, k = 1, progression linéaire de 100 XP par niveau ; niveau 1 = 0 XP).
- La journée est définie par le fuseau horaire local de l'appareil. Une journée due est manquée dès qu'au moins une habitude ou tâche due ce jour-là n'est pas complétée, constat établi à 00h00 au passage au jour suivant ; une journée sans rien de dû compte comme journée complète et prolonge la streak globale.
- La streak par habitude compte les jours consécutifs complétés parmi les jours où l'habitude est due ; un jour non planifié est neutre.
- Toute tâche ponctuelle non complétée est automatiquement reportée au lendemain à 00h00 : sa date d'échéance devient la date du jour, mais la date initialement prévue est conservée dans son historique. Sa criticité et son éventuel rappel sont conservés, le rappel se décalant avec le report.
- Une entrée planifiée à heure fixe envoie une notification au moment programmé ; une entrée planifiée sur la journée suit son rappel configuré.
- Un rappel est configurable individuellement par habitude et par tâche ; à l'échéance, aucune notification n'est envoyée si l'élément est déjà complété, sinon la notification arrive dans un délai maximal de 30 minutes après l'heure prévue.
- Les vues calendaires jour, semaine et mois affichent correctement les entrées planifiées, complétées et manquées.
- Aucune catégorie utilisateur n'est prédéfinie ; les catégories peuvent être ajoutées, renommées et supprimées, et deux catégories ne peuvent pas porter le même nom. Une catégorie système « Non catégorisé » recueille les entrées sans catégorie et celles dont la catégorie a été supprimée ; elle ne peut être ni renommée ni supprimée.
- La suppression d'une habitude conserve son historique pour les statistiques ; les habitudes supprimées restent incluses dans les données exportées, mais leurs complétions ne comptent plus dans l'XP, le niveau, la heatmap, les statistiques et les streaks.
- Sur toute carte de tâche ou d'habitude (accueil onglets Tâches et Habitudes, écrans complets Tâches et Habitudes, y compris les éléments terminés), glisser vers la gauche révèle un bouton Supprimer ; un tap sur ce bouton supprime l'élément ; une snackbar permet d'annuler la suppression pendant quelques secondes et restaure l'élément et son XP. Le geste fonctionne hors ligne.
- Supprimer une tâche ou une habitude déjà complétée retire l'XP gagnée pour ses complétions et déclenche un recalcul complet : XP totale, niveau (le niveau peut redescendre si l'XP passe sous un seuil), heatmap, statistiques et streaks. Supprimer un élément incomplet n'a aucun impact sur l'XP. L'annulation d'une suppression restaure l'élément, son XP et les données recalculées.
- La planification d'une tâche ponctuelle à une date passée est impossible.
- La heatmap affiche par défaut le nombre d'habitudes et de tâches marquées comme complétées pour chaque jour ; l'utilisateur peut basculer pour n'afficher que les habitudes ou que les tâches. Les statistiques affichent le niveau, l'XP, la streak globale et la streak par habitude, cohérents avec l'historique de complétion.
- L'export JSON inclut l'ensemble des données de suivi : habitudes, tâches, catégories, occurrences, XP, niveaux, streaks et historique des habitudes supprimées.
- À l'export, l'app ouvre un sélecteur système permettant à l'utilisateur de choisir le dossier de destination ; l'app y enregistre un fichier JSON valide sous un nom proposé.
- La restauration se fait via le sélecteur de fichiers système : l'utilisateur choisit un fichier JSON ; l'app remplace les données existantes par celles du fichier s'il est valide, et affiche une erreur explicite indiquant la raison lorsque l'import n'est pas possible.
- En cas d'échec d'écriture de l'export (stockage plein, annulation), l'app affiche une erreur explicite.
- Si l'utilisateur refuse ou révoque la permission de notifications, l'app affiche un message d'erreur indiquant que sans ces permissions l'app ne peut pas fonctionner.
- Les rappels sont stockés dans les données de l'app. Après un redémarrage ou une mise à jour de l'app, les rappels planifiés sont replanifiés (via `expo-notifications`, complété par une réconciliation idempotente au lancement et au retour au premier plan).
- Le thème clair ou sombre est choisi par l'utilisateur, et toute l'interface est en français.
- Aucune requête réseau n'est effectuée au runtime et aucun compte n'est requis ; toutes les données restent sur l'appareil.
- Les transitions, micro-interactions et retours haptiques sont présents sur les actions principales, avec une animation fluide à au moins 60 fps sur l'appareil Android cible (Android 17).

## Dépendances

- Distribution personnelle sur un appareil Android 17 (compatible Android 14+) : build et installation d'un APK.
- Budget de 0 € (pas de service payant, pas d'hébergement).
- Autorisations système Android accordées par l'utilisateur : notifications (`POST_NOTIFICATIONS`), accès « Alarmes et rappels » pour les rappels à heure fixe (`SCHEDULE_EXACT_ALARM`), redémarrage (`RECEIVE_BOOT_COMPLETED`, fourni par la bibliothèque de notifications).
- Bibliothèques : `expo-notifications` pour les rappels locaux planifiés, `expo-document-picker` pour le choix du fichier de restauration, `expo-file-system` / Storage Access Framework pour l'export vers le dossier choisi par l'utilisateur.
- Document de vision et d'architecture existant (`aidd_docs/INSTALL.md`) comme source de cadrage.

## Questions ouvertes

Aucune question ouverte à ce stade : toutes les décisions de cadrage ont été tranchées.
