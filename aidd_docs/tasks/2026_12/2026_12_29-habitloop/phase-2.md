---
status: done
---

# Instruction: Écrans de gestion des habitudes

## Architecture projection

> Tree of the final files. ✅ create · ✏️ modify · ❌ delete

```txt
.
├── ✏️ .gitignore
├── ✅ README.md
├── ✅ app/
│   ├── ✅ _layout.tsx
│   ├── ✅ index.tsx
│   └── ✅ habit/
│       └── ✅ [id].tsx
└── ✅ src/
    ├── ✅ theme/
    │   ├── ✅ tokens.ts
    │   └── ✅ theme-provider.tsx
    └── ✅ components/
        ├── ✅ theme-toggle.tsx
        ├── ✅ button.tsx
        ├── ✅ habit-card.tsx
        └── ✅ form-controls.tsx
```

## Test Scope

| Scenario     | Action                  | Observable outcome   | Actor                           |
| ------------ | ----------------------- | -------------------- | ------------------------------- |
| Setup        | Lancer l'app sur appareil/émulateur Android avec base vide | Liste « Habitudes » affiche l'état vide | browser |
| Happy path   | Créer une habitude quotidienne sur la journée, enregistrer | L'habitude apparaît dans la liste avec son résumé français | browser |
| Happy path   | Ouvrir une habitude existante et modifier nom, récurrence et heure fixe, enregistrer | La liste et le formulaire reflètent les valeurs enregistrées | browser |
| Edge case    | Soumettre sans nom, sans jour hebdomadaire ou avec heure invalide | Messages d'erreur français sous les champs, aucune écriture | browser |
| Edge case    | Fermer puis rouvrir l'application | Les habitudes enregistrées sont toujours présentes | system |
| Edge case    | Basculer le thème clair/sombre | Toute l'interface change de thème et le choix est conservé | browser |
| Teardown     | Supprimer une habitude via confirmation | L'habitude disparaît de la liste active | browser |

## Wireframe

```txt
┌─────────────────────────────────────┐
│ (1) Habitudes            ☾  +       │
├─────────────────────────────────────┤
│ (2) Liste des habitudes             │
│  ┌─────────────────────────────────┐│
│  │ (3) Carte habitude              ││
│  │ Boire de l'eau                  ││
│  │ Quotidienne · Sur la journée    ││
│  └─────────────────────────────────┘│
└─────────────────────────────────────┘

┌─────────────────────────────────────┐
│ (4) ← Nouvelle habitude / Modifier  │
├─────────────────────────────────────┤
│ (5) Formulaire habitude             │
│  Nom [__________________]           │
│  Récurrence [Quotidienne|Jours|Mois]│
│  Créneau [Heure fixe|Sur la journée]│
│                                     │
├─────────────────────────────────────┤
│ (6) Enregistrer · Supprimer         │
└─────────────────────────────────────┘
```

1. En-tête de la liste : titre, bascule thème, action de création.
2. Liste : habitudes actives ou état vide.
3. Carte : nom et résumé lisible (récurrence et créneau), ouverture de l'édition.
4. En-tête du formulaire : retour et titre création/édition.
5. Formulaire : nom, récurrence (quotidienne, jours de la semaine, mensuelle), créneau (heure fixe ou journée), messages d'erreur français.
6. Actions : enregistrer (crée ou met à jour) et supprimer en édition avec confirmation.

## Tasks to do

### `1)` Créer le thème et les primitives d'interface

> L'application dispose de tokens clair/sombre, d'un fournisseur de thème persistant et de primitives françaises.

1. Écrire `src/theme/tokens.ts` (palettes claire et sombre, espacements, rayons, typographie) et `src/theme/theme-provider.tsx` (contexte, chargement du choix depuis `app_settings`, bascule persistance, défaut système).
2. Écrire `src/components/button.tsx` (Pressable avec retour haptique et état pressé), `src/components/form-controls.tsx` (champ texte, segmenté, puce jour, champ heure), `src/components/theme-toggle.tsx` et `src/components/habit-card.tsx`.
3. Écrire `app/_layout.tsx` : `SplashScreen`, `useMigrations` (écran d'erreur français en cas d'échec), `ThemeProvider`, `Stack` expo-router avec titres français.

### `2)` Construire la liste et le formulaire d'habitude

> L'utilisateur crée, modifie, retrouve et supprime une habitude récurrente avec sa récurrence et son créneau.

1. Écrire `app/index.tsx` : chargement des habitudes via `src/modules/habits`, rechargement au focus, état vide français, bouton « Nouvelle habitude » vers `/habit/new`, cartes ouvrant `/habit/[id]`.
2. Écrire `app/habit/[id].tsx` : mode création (`new`) ou édition (chargement de l'habitude enregistrée et pré-remplissage), champ nom, sélecteur de récurrence (quotidienne, jours de la semaine avec 7 puces, mensuelle avec jour 1–31), sélecteur de créneau (heure fixe avec saisie `HH:MM`, ou journée), validation française, enregistrement via le service, retour à la liste et confirmation haptique.
3. Ajouter en édition la suppression logique avec `Alert.alert` de confirmation française et retour à la liste.
4. Vérifier `npx tsc --noEmit`, `bun test` et `npm run lint`.

### `3)` Documenter et nettoyer

> Le dépôt est documenté et les fichiers générés sont ignorés correctement.

1. Écrire `README.md` : présentation, prérequis, installation, commandes (`npm start`, `npm run android`, `npm run typecheck`, `bun test`, `npm run lint`), génération des migrations, limites sans émulateur.
2. Mettre à jour `.gitignore` pour les artefacts de build Android/Expo si nécessaire.

## Test acceptance criteria

| Task | Acceptance criteria              |
| ---- | -------------------------------- |
| 1 | `npx tsc --noEmit` passe ; le thème change au clic et le choix reste après redémarrage (persisté en base). |
| 2 | `npx tsc --noEmit`, `bun test` et `npm run lint` passent ; le formulaire refuse les saisies invalides avec messages français ; l'édition pré-remplit les informations enregistrées ; la création et la modification persistent en SQLite sans réseau. |
| 3 | `README.md` décrit installation, commandes et limites de validation. |
