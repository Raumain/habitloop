---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/suivre-sa-journee.md
  - aidd_docs/backlog/stories/completer-au-tap-et-modifier-par-appui-long.md
  - aidd_docs/backlog/stories/gagner-de-l-xp-et-monter-de-niveau.md
order: 15
---

# Story: Supprimer une entrée par glissement

**En tant que** utilisateur de HabitLoop
**Je veux** supprimer une tâche ou une habitude en glissant sa carte vers la gauche puis en tapant sur Supprimer, avec une possibilité d'annuler
**Afin de** retirer un élément rapidement et sans risque de perte

## Acceptance

- Sur l'accueil (onglets Tâches et Habitudes), sur l'écran complet Tâches et sur l'écran complet Habitudes, glisser n'importe quelle carte de tâche ou d'habitude vers la gauche révèle un bouton Supprimer.
- Le geste fonctionne aussi pour les éléments terminés, repliés en bas de leur catégorie.
- Taper sur le bouton Supprimer supprime l'élément.
- Une snackbar permet d'annuler la suppression pendant quelques secondes ; annuler restaure l'élément et son XP.
- Supprimer une tâche ou une habitude déjà complétée retire l'XP gagnée pour ses complétions et déclenche un recalcul complet : XP totale, niveau (qui peut redescendre si l'XP passe sous un seuil), heatmap, statistiques et streaks.
- Supprimer un élément incomplet ne change pas l'XP.
- Annuler la suppression d'un élément complété restaure l'élément, son XP et les données recalculées (niveau, heatmap, statistiques, streaks).
- Le glissement, la suppression et l'annulation fonctionnent hors ligne et l'état est conservé localement sur l'appareil.
