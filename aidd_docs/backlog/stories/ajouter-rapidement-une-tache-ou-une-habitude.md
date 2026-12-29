---
type: story
status: ready
source: aidd_docs/INSTALL.md
depends_on:
  - aidd_docs/backlog/stories/planifier-une-habitude-recurrente.md
  - aidd_docs/backlog/stories/ajouter-une-tache-ponctuelle-categorisee.md
  - aidd_docs/backlog/stories/suivre-sa-journee.md
order: 13
---

# Story: Ajouter rapidement une tâche ou une habitude

**En tant que** utilisateur de HabitLoop
**Je veux** ajouter rapidement une tâche ou une habitude depuis un bouton sur l'accueil
**Afin de** créer un élément en quelques gestes et le retrouver aussitôt sur l'accueil

## Acceptance

- Un bouton d'ajout rapide est accessible sur l'accueil.
- Taper ce bouton ouvre un choix entre « Tâche » et « Habitude ».
- Choisir « Tâche » ouvre le formulaire complet existant de création de tâche ponctuelle ; choisir « Habitude » ouvre le formulaire complet existant de création d'habitude récurrente.
- Le formulaire propose des valeurs par défaut pertinentes (date du jour, catégorie « Non catégorisé » le cas échéant) sans imposer de champ nouveau.
- Après enregistrement, l'application revient à l'accueil et l'élément créé est visible.
- Annuler le formulaire ne crée aucun élément.
- L'ajout fonctionne hors ligne et les éléments créés sont conservés localement sur l'appareil.
