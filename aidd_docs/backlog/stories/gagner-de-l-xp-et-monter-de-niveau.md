---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/suivre-sa-journee.md
order: 7
---

# Story: Gagner de l'XP et monter de niveau

**En tant que** utilisateur de HabitLoop
**Je veux** gagner une XP fixe à chaque complétion et voir mon niveau
**Afin de** mesurer ma progression

## Acceptance

- Chaque habitude complétée attribue 10 XP et chaque tâche complétée attribue 5 XP.
- Mon XP cumulée est visible dans l'écran Stats.
- Le niveau 1 est à 0 XP ; pour atteindre le niveau n (n ≥ 2), l'XP cumulé requis est de 100 × (n−1).
- Mon niveau affiché évolue avec mon XP cumulée.
- Supprimer une tâche ou une habitude déjà complétée retire l'XP gagnée pour ses complétions.
- Après une telle suppression, un recalcul complet met à jour l'XP totale, le niveau (qui peut redescendre si l'XP passe sous un seuil), la heatmap, les statistiques et les streaks.
- Supprimer un élément incomplet n'a aucun impact sur l'XP.
- Annuler la suppression restaure l'élément, son XP et les données recalculées.
- Le calcul fonctionne hors ligne.
