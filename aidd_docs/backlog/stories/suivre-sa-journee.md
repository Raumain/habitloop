---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/planifier-une-habitude-recurrente.md
  - aidd_docs/backlog/stories/ajouter-une-tache-ponctuelle-categorisee.md
order: 4
---

# Story: Suivre sa journée

**En tant que** utilisateur de HabitLoop
**Je veux** voir sur l'accueil mes tâches et mes habitudes du jour dans deux onglets séparés et les marquer comme faites
**Afin de** suivre mon avancement quotidien et voir d'un coup d'œil ce qu'il reste à faire

## Acceptance

- L'accueil présente deux onglets séparés : « Tâches » et « Habitudes ».
- L'onglet « Tâches » affiche les tâches dues aujourd'hui ou en retard ; l'onglet « Habitudes » affiche les habitudes planifiées aujourd'hui.
- Chaque onglet affiche un badge comptant le nombre d'éléments incomplets en retard ou dus aujourd'hui.
- Les éléments de chaque onglet sont groupés par catégorie ; les catégories vides sont masquées et la catégorie système « Non catégorisé » apparaît en dernier.
- Dans chaque catégorie, les éléments sont triés par criticité (urgent, puis important, puis normal) et les éléments urgents sont mis en évidence visuellement.
- Les éléments terminés apparaissent dans une section repliée en bas de chaque catégorie, barrés, et ne sont pas comptés dans le badge.
- Je peux marquer un élément comme fait et l'état est visible immédiatement.
- Je peux retirer la marque d'un élément coché par erreur.
- Depuis chaque onglet, j'accède à l'écran complet correspondant (Tâches ou Habitudes) pour la gestion complète de mes entrées.
- L'état de complétion est conservé localement sur l'appareil, sans réseau.
