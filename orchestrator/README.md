# Orchestrateur autonome HabitLoop

Outil d'orchestration qui déroule les stories du backlog (`aidd_docs/backlog/stories/*.md`) une par une : pour chaque story, il crée une branche depuis `main`, lance une session `opencode` worker autonome (`sdlc-worker`, modèle `deepseek/deepseek-flash`, `--auto --format json`), récupère les logs, fusionne la branche dans `main` (via une draft PR GitHub si possible) et persiste l'état dans `orchestrator/run/`.

## Prérequis

- `git`, `jq`, `bash` (>= 4.4), `node` (>= 20, pour le dashboard et le selftest)
- `opencode` configuré (binaire par défaut `opencode`, variable `OPENCODE_BIN`)
- `timeout` (coreutils) si `SESSION_TIMEOUT > 0`
- `gh` authentifié uniquement si `AUTO_PUSH=1` et que le remote `origin` pointe vers GitHub
- Le skill `01-sdlc` disponible via `opencode.json` (`"skills": ["~/.opencode/skills"]`)
- Un dépôt git avec une branche `main` et un arbre de travail **propre** au démarrage

## Dashboard

```bash
./orchestrator/dashboard.sh
# → http://127.0.0.1:4173
```

Variables : `DASHBOARD_PORT` (défaut `4173`), `DASHBOARD_HOST` (défaut `127.0.0.1`), `ORCHESTRATOR_RUN_DIR` (défaut `orchestrator/run`).
Le dashboard lit `state.json` et les logs dans `orchestrator/run/` (sans dépendance externe, aucune compilation).

## Lancement du script

```bash
./orchestrator/run.sh                 # toutes les stories, dans l'ordre
./orchestrator/run.sh --list          # tableau d'état sans rien lancer
./orchestrator/run.sh --dry-run       # plan d'exécution sans session worker
./orchestrator/run.sh --story gerer-ses-categories
./orchestrator/run.sh --max-attempts 3 --timeout 5400
./orchestrator/run.sh --no-push       # fusion locale uniquement
./orchestrator/run.sh --reset-state   # repart d'un état vierge
```

Options : `--story <slug>`, `--max-attempts <n>`, `--timeout <s>`, `--model <m>`, `--agent <a>`, `--no-push`, `--dry-run`, `--list`, `--reset-state`, `-h|--help`.

Variables d'environnement : `OPENCODE_BIN`, `WORKER_MODEL` (`deepseek/deepseek-flash`), `WORKER_AGENT` (`sdlc-worker`), `MAX_ATTEMPTS` (`2`), `SESSION_TIMEOUT` (`7200`, `0` = illimité), `AUTO_PUSH` (`1`), `GH_BIN` (`gh`), `ORCHESTRATOR_RUN_DIR` (`orchestrator/run`).

## Fonctionnement

- **Découverte** : frontmatter YAML des stories (`order`, `status`, `depends_on`), titre via `# Story: ...` ; tri par `order` croissant.
- **Dépendances** : une story dont une dépendance n'est pas `done` est marquée `blocked` (`last_error: dépendance non terminée: <dep>`) et aucune session n'est lancée ; les dépendants sont bloqués à leur tour si besoin.
- **Exécution** : pour chaque tentative (compteur `attempts` cumulatif), branche `story/NN-<slug>` recréée depuis `main`, prompt `orchestrator/prompt.md` (placeholders `{{ORDER}}`, `{{STORY_TITLE}}`, `{{STORY_FILE}}`, `{{BRANCH}}`), session `opencode run ... --format json` avec logs `orchestrator/run/logs/NN-<slug>-attemptN.jsonl` et `.err.log`.
- **Succès** : session exit 0 et au moins un commit sur la branche (les fichiers non commités sont commités en `chore(story-NN): reliquats de la session SDLC`).
- **Intégration** : si `AUTO_PUSH=1` et remote GitHub : push de la branche, draft PR, `pr ready`, `pr merge --merge --delete-branch`, puis reset sur `origin/main`. Repli local (`merge --no-ff` + `push origin main` + fermeture de la PR) si GitHub échoue. Si remote non-GitHub : fusion locale + `push origin main`. Si `AUTO_PUSH=0` : fusion locale seule. Toute fusion en échec fait échouer la tentative (rollback de `main` à la base de l'essai, suppression de la branche).
- **Échec** (exit non nul, timeout 124/137, 0 commit, fusion échouée) : nettoyage (`checkout -f main`, `reset --hard <base>`, `clean -fd`, suppression de branche), entrée `history` en `failed`, nouvelle tentative locale jusqu'à `MAX_ATTEMPTS` puis story `failed` (les dépendants deviennent `blocked`).
- **Reprise** : l'état est fusionné à chaque lancement ; les stories `done` et leur historique sont préservés, les stories `running`/`retrying` d'un run interrompu passent en `failed` (« interrompu (run précédent) »). Relancer `./orchestrator/run.sh` reprend là où le run précédent s'est arrêté. Un verrou (`flock`, sinon `mkdir`) empêche deux runs simultanés.
- **Verrouillage** : la clé `run.status` vaut `idle`, `running`, `completed`, `failed` ou `dry_run`. Code de sortie `0` si toutes les stories visées sont `done`, `1` sinon.
- **Fichiers d'état et logs** : tout est écrit dans `orchestrator/run/` (ignoré par git) : `state.json` (mises à jour atomiques), `logs/`, `.lock`.

## Rôle de l'agent superviseur

- Lancer/monitorer `orchestrator/run.sh` et le dashboard.
- Vérifier que le script ne tombe pas en erreur ; corriger **uniquement l'outillage** (`orchestrator/`, config opencode) en cas de problème, puis relancer pour reprendre.
- Ne **jamais** intervenir dans une session opencode, ne jamais implémenter les stories ni modifier le code applicatif produit par les sessions, ne jamais modifier specs/PRD/stories.

## Test d'intégration

```bash
node orchestrator/test/selftest.mjs
```

Le selftest travaille uniquement dans des dossiers temporaires (dépôt git factice, remote bare local, stub `opencode`, dashboard sur port aléatoire) et ne touche pas au dépôt réel. Il vérifie `bash -n orchestrator/run.sh`, un run complet sur les 10 stories (dont une qui échoue au 1er essai puis réussit), une relance idempotente, un scénario de blocage en cascade et le dashboard. Il affiche `SELFTEST OK` en cas de succès.
