#!/usr/bin/env bash
# Orchestrateur autonome HabitLoop : exécute les stories du backlog via opencode.
# Chaque story est traitée sur sa propre branche, fusionnée dans main (PR draft sur GitHub si possible),
# avec état JSON persistant et logs JSONL dans orchestrator/run/.
set -Eeuo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
RUN_DIR="${ORCHESTRATOR_RUN_DIR:-$ROOT/orchestrator/run}"
STATE_FILE="$RUN_DIR/state.json"
LOGS_DIR="$RUN_DIR/logs"
LOCK_FILE="$RUN_DIR/.lock"
LOCK_DIR="$RUN_DIR/.lock.d"
PROMPT_FILE="$ROOT/orchestrator/prompt.md"
STORIES_DIR="$ROOT/aidd_docs/backlog/stories"

OPENCODE_BIN="${OPENCODE_BIN:-opencode}"
WORKER_MODEL="${WORKER_MODEL:-deepseek/deepseek-flash}"
WORKER_AGENT="${WORKER_AGENT:-sdlc-worker}"
MAX_ATTEMPTS="${MAX_ATTEMPTS:-2}"
SESSION_TIMEOUT="${SESSION_TIMEOUT:-7200}"
AUTO_PUSH="${AUTO_PUSH:-1}"
GH_BIN="${GH_BIN:-gh}"

ONLY_STORY=""
MODE_LIST=0
MODE_DRY_RUN=0
RESET_STATE=0
LOCK_MODE=""
INTERRUPTED=0
PR_URL=""

# Évite toute interprétation spéciale de '&' lors des substitutions bash (bash >= 5.2).
shopt -u patsub_replacement 2>/dev/null || true

usage() {
  cat <<'EOF'
Orchestrateur autonome HabitLoop — exécute les stories du backlog via opencode.

USAGE
  ./orchestrator/run.sh [options]

OPTIONS
  --story <slug>        Ne traiter que cette story (les dépendances sont vérifiées)
  --max-attempts <n>    Nombre de tentatives par story lors de ce run (défaut : 2)
  --timeout <s>         Timeout d'une session worker en secondes, 0 = aucun (défaut : 7200)
  --model <m>           Modèle worker (défaut : deepseek/deepseek-flash)
  --agent <a>           Agent worker (défaut : sdlc-worker)
  --no-push             Fusion locale uniquement (aucun push, aucune PR)
  --dry-run             Affiche le plan d'exécution sans lancer de session worker
  --list                Affiche l'état des stories et quitte
  --reset-state         Supprime l'état existant avant de commencer
  -h, --help            Affiche cette aide

VARIABLES D'ENVIRONNEMENT
  OPENCODE_BIN          Binaire opencode (défaut : opencode)
  WORKER_MODEL          Modèle worker (défaut : deepseek/deepseek-flash)
  WORKER_AGENT          Agent worker (défaut : sdlc-worker)
  MAX_ATTEMPTS          Tentatives par story (défaut : 2)
  SESSION_TIMEOUT       Timeout par session en secondes, 0 = aucun (défaut : 7200)
  AUTO_PUSH             1 = push/PR/fusion distante si possible, 0 = fusion locale seule (défaut : 1)
  GH_BIN                Binaire gh (défaut : gh)
  ORCHESTRATOR_RUN_DIR  Dossier d'état et de logs (défaut : <racine>/orchestrator/run)

ÉTAT / LOGS
  $ORCHESTRATOR_RUN_DIR/state.json     état JSON du run et des stories
  $ORCHESTRATOR_RUN_DIR/logs/*.jsonl   sortie JSONL de chaque session worker
  $ORCHESTRATOR_RUN_DIR/logs/*.err.log erreurs (stderr) de chaque session worker
EOF
}

log() { printf '[%s] %s\n' "$(date -u +%H:%M:%S)" "$*" >&2; }
now_iso() { date -u +%Y-%m-%dT%H:%M:%SZ; }
epoch_of() { date -u -d "$1" +%s 2>/dev/null || echo 0; }
die() { echo "Erreur: $*" >&2; exit 1; }

# ---------------------------------------------------------------------------
# Options CLI
# ---------------------------------------------------------------------------
while [ $# -gt 0 ]; do
  case "$1" in
    --story)
      [ $# -ge 2 ] || die "--story nécessite un slug de story"
      ONLY_STORY="$2"; shift 2 ;;
    --max-attempts)
      [ $# -ge 2 ] || die "--max-attempts nécessite un entier >= 1"
      MAX_ATTEMPTS="$2"; shift 2 ;;
    --timeout)
      [ $# -ge 2 ] || die "--timeout nécessite un entier >= 0"
      SESSION_TIMEOUT="$2"; shift 2 ;;
    --model)
      [ $# -ge 2 ] || die "--model nécessite une valeur"
      WORKER_MODEL="$2"; shift 2 ;;
    --agent)
      [ $# -ge 2 ] || die "--agent nécessite une valeur"
      WORKER_AGENT="$2"; shift 2 ;;
    --no-push) AUTO_PUSH=0; shift ;;
    --dry-run) MODE_DRY_RUN=1; shift ;;
    --list) MODE_LIST=1; shift ;;
    --reset-state) RESET_STATE=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Erreur: option inconnue : $1 (voir --help)" >&2; exit 2 ;;
  esac
done

[[ "$MAX_ATTEMPTS" =~ ^[0-9]+$ ]] && [ "$MAX_ATTEMPTS" -ge 1 ] || die "max-attempts invalide : $MAX_ATTEMPTS (entier >= 1 attendu)"
[[ "$SESSION_TIMEOUT" =~ ^[0-9]+$ ]] || die "timeout invalide : $SESSION_TIMEOUT (entier >= 0 attendu)"
[[ "$AUTO_PUSH" =~ ^[01]$ ]] || die "AUTO_PUSH invalide : $AUTO_PUSH (0 ou 1 attendu)"

for bin in git jq; do
  command -v "$bin" >/dev/null 2>&1 || die "'$bin' est requis"
done
[ -f "$PROMPT_FILE" ] || die "template de prompt introuvable : $PROMPT_FILE"
mkdir -p "$RUN_DIR" "$LOGS_DIR"

if [ "$RESET_STATE" = "1" ]; then
  rm -f "$STATE_FILE" "$RUN_DIR/.discovered.json" "$RUN_DIR/.discovered.jsonl"
fi

# ---------------------------------------------------------------------------
# État JSON (mises à jour atomiques via jq + fichier temporaire)
# ---------------------------------------------------------------------------
update_state() { # $1 = filtre jq, arguments suivants = options jq
  local filter="$1"; shift
  local tmp="$STATE_FILE.tmp.$$"
  jq "$@" "$filter" "$STATE_FILE" > "$tmp"
  mv "$tmp" "$STATE_FILE"
}

story_field() { # $1 = slug, $2 = nom de champ simple
  jq -r --arg id "$1" --arg f "$2" '.stories[] | select(.id == $id) | .[$f] // empty' "$STATE_FILE"
}

story_status() { story_field "$1" "status"; }

# ---------------------------------------------------------------------------
# Découverte des stories (frontmatter YAML parsé avec awk)
# ---------------------------------------------------------------------------
discover_stories() {
  local out="$RUN_DIR/.discovered.json"
  local list="$RUN_DIR/.discovered.jsonl"
  : > "$list"
  shopt -s nullglob
  local files=("$STORIES_DIR"/*.md)
  shopt -u nullglob
  [ "${#files[@]}" -gt 0 ] || die "aucune story trouvée dans $STORIES_DIR"

  local file slug rel file_hash order status title deps_json dep_slug key val
  for file in "${files[@]}"; do
    slug="$(basename "$file" .md)"
    rel="${file#"$ROOT"/}"
    file_hash="$(git -C "$ROOT" hash-object "$file" 2>/dev/null || echo "")"
    order="0"; status=""; title=""; deps_json="[]"
    while IFS=$'\t' read -r key val; do
      case "$key" in
        ORDER) [ -n "$val" ] && order="$val" ;;
        STATUS) status="$val" ;;
        TITLE) title="$val" ;;
        DEP)
          if [ -n "$val" ]; then
            dep_slug="$(basename "$val" .md)"
            deps_json="$(jq -c --arg d "$dep_slug" '. + [$d]' <<<"$deps_json")"
          fi
          ;;
      esac
    done < <(awk '
      BEGIN { fm = 0; fm_seen = 0; in_deps = 0; order = ""; status = ""; title = "" }
      {
        line = $0
        if (line ~ /^---[[:space:]]*$/) {
          if (!fm_seen) { fm = !fm; if (!fm) fm_seen = 1 }
          next
        }
        if (fm) {
          if (line ~ /^[[:space:]]+-[[:space:]]+/) {
            if (in_deps) {
              dep = line
              sub(/^[[:space:]]+-[[:space:]]+/, "", dep)
              sub(/[[:space:]]+$/, "", dep)
              printf "DEP\t%s\n", dep
            }
            next
          }
          in_deps = 0
          if (line ~ /^order:/) {
            order = line; sub(/^order:[[:space:]]*/, "", order); sub(/[[:space:]]+$/, "", order)
          } else if (line ~ /^status:/) {
            status = line; sub(/^status:[[:space:]]*/, "", status); sub(/[[:space:]]+$/, "", status)
          } else if (line ~ /^depends_on:/) {
            rest = line
            sub(/^depends_on:[[:space:]]*/, "", rest)
            sub(/[[:space:]]+$/, "", rest)
            if (rest ~ /^\[/) {
              gsub(/[\[\]]/, "", rest)
              n = split(rest, a, ",")
              for (i = 1; i <= n; i++) {
                gsub(/^[[:space:]]+|[[:space:]]+$/, "", a[i])
                if (a[i] != "") printf "DEP\t%s\n", a[i]
              }
            } else {
              in_deps = 1
            }
          }
          next
        }
        if (title == "" && line ~ /^# /) {
          title = line
          sub(/^# Story:[[:space:]]*/, "", title)
          sub(/^#[[:space:]]*/, "", title)
          sub(/[[:space:]]+$/, "", title)
        }
      }
      END {
        printf "ORDER\t%s\n", order
        printf "STATUS\t%s\n", status
        printf "TITLE\t%s\n", title
      }
    ' "$file")
    [[ "$order" =~ ^[0-9]+$ ]] || order=0
    jq -nc --arg id "$slug" --argjson order "$order" --arg title "$title" --arg file "$rel" \
      --arg hash "$file_hash" --argjson deps "$deps_json" \
      '{id: $id, order: $order, title: $title, file: $file, file_hash: $hash, depends_on: $deps}' >> "$list"
  done
  jq -s 'sort_by(.order, .id)' "$list" > "$out"
  rm -f "$list"
}

merge_state() {
  local now tmp
  now="$(now_iso)"
  tmp="$STATE_FILE.tmp.$$"
  if [ ! -f "$STATE_FILE" ]; then
    jq -n --arg now "$now" --slurpfile disc "$RUN_DIR/.discovered.json" \
      --arg model "$WORKER_MODEL" --arg agent "$WORKER_AGENT" --argjson max_attempts "$MAX_ATTEMPTS" '
      {
        run: {
          status: "idle", started_at: null, updated_at: $now, finished_at: null, pid: null,
          model: $model, agent: $agent, max_attempts: $max_attempts, current_story: null
        },
        stories: ($disc[0] | map({
          id, order, title, file, file_hash, status: "pending", depends_on,
          attempts: 0, started_at: null, finished_at: null, duration_seconds: null,
          branch: null, session_id: null, pr_url: null, commit: null, last_error: null, history: []
        }))
      }' > "$tmp"
  else
    jq --arg now "$now" --slurpfile disc "$RUN_DIR/.discovered.json" \
      --arg model "$WORKER_MODEL" --arg agent "$WORKER_AGENT" --argjson max_attempts "$MAX_ATTEMPTS" '
      ($disc[0]) as $d |
      {
        run: ({status: "idle", started_at: null, finished_at: null, pid: null, current_story: null}
              + (.run // {})
              + {updated_at: $now, model: $model, agent: $agent, max_attempts: $max_attempts}
              | if .status == "running" then .status = "failed" else . end),
        stories: (
          ([ .stories[]? as $s |
             ($d | map(select(.id == $s.id)) | .[0]) as $m |
             if $m == null then $s
             else
               (($s.file_hash != null) and ($s.file_hash != $m.file_hash)) as $changed |
               (($s.status == "running") or ($s.status == "retrying")) as $interrupted |
               ($changed and ($s.status == "done")) as $rework |
               $s + {
                 order: $m.order, title: $m.title, file: $m.file, file_hash: $m.file_hash,
                 depends_on: $m.depends_on,
                 status: (if $rework then "pending"
                          elif $interrupted then "failed"
                          else $s.status end),
                 last_error: (if $rework then "story modifiée depuis la dernière exécution"
                              elif $interrupted then "interrompu (run précédent)"
                              else ($s.last_error // null) end),
                 started_at: (if $rework then null else ($s.started_at // null) end),
                 finished_at: (if $rework then null
                               elif $interrupted then $now
                               else ($s.finished_at // null) end),
                 duration_seconds: (if $rework then null else ($s.duration_seconds // null) end),
                 branch: (if $rework then null else ($s.branch // null) end),
                 session_id: (if $rework then null else ($s.session_id // null) end),
                 pr_url: (if $rework then null else ($s.pr_url // null) end),
                 commit: (if $rework then null else ($s.commit // null) end)
               } end ])
          +
          ([ $d[] as $m |
             select(([.stories[]?.id] | index($m.id)) == null) |
             {id: $m.id, order: $m.order, title: $m.title, file: $m.file, file_hash: $m.file_hash,
              status: "pending", depends_on: $m.depends_on,
              attempts: 0, started_at: null, finished_at: null, duration_seconds: null,
              branch: null, session_id: null, pr_url: null, commit: null, last_error: null, history: []} ])
        )
      } | .stories |= sort_by(.order, .id)' "$STATE_FILE" > "$tmp"
  fi
  mv "$tmp" "$STATE_FILE"
}

# ---------------------------------------------------------------------------
# Verrou (flock si disponible, sinon mkdir)
# ---------------------------------------------------------------------------
acquire_lock() {
  if command -v flock >/dev/null 2>&1; then
    exec 9>"$LOCK_FILE"
    if ! flock -n 9; then
      die "une autre instance de l'orchestrateur est déjà en cours (verrou $LOCK_FILE)"
    fi
    LOCK_MODE="flock"
  else
    if ! mkdir "$LOCK_DIR" 2>/dev/null; then
      die "une autre instance de l'orchestrateur est déjà en cours (verrou $LOCK_DIR)"
    fi
    LOCK_MODE="mkdir"
  fi
}

release_lock() {
  if [ "${LOCK_MODE:-}" = "flock" ]; then
    flock -u 9 2>/dev/null || true
    exec 9>&- 2>/dev/null || true
  elif [ "${LOCK_MODE:-}" = "mkdir" ]; then
    rmdir "$LOCK_DIR" 2>/dev/null || true
  fi
  LOCK_MODE=""
}

cleanup() {
  local code=$?
  trap - EXIT INT TERM
  if [ "${INTERRUPTED:-0}" = "1" ] && [ -f "$STATE_FILE" ]; then
    local now cs tmp
    now="$(now_iso)"
    cs="$(jq -r '.run.current_story // empty' "$STATE_FILE" 2>/dev/null || true)"
    if [ -n "$cs" ]; then
      tmp="$STATE_FILE.tmp.$$"
      if jq --arg now "$now" --arg cs "$cs" '
        .run.status = "failed" | .run.finished_at = $now | .run.updated_at = $now |
        .run.current_story = null | .run.pid = null |
        .stories = (.stories | map(if .id == $cs and (.status == "running" or .status == "retrying")
          then .status = "failed" | .last_error = "interrompu par signal" | .finished_at = $now else . end))
      ' "$STATE_FILE" > "$tmp" 2>/dev/null; then
        mv "$tmp" "$STATE_FILE" 2>/dev/null || true
      else
        rm -f "$tmp" 2>/dev/null || true
      fi
    fi
  fi
  release_lock
  exit "$code"
}

on_signal() {
  INTERRUPTED=1
  exit 130
}

# ---------------------------------------------------------------------------
# Affichages
# ---------------------------------------------------------------------------
list_stories() {
  echo "Stories HabitLoop (état : $STATE_FILE)"
  printf '%-5s %-9s %-42s %-36s %s\n' "ORDER" "STATUT" "STORY" "DEPENDANCES" "TITRE"
  jq -r '.stories | sort_by(.order, .id)[] | [
      (.order | tostring), .status, .id,
      (if (.depends_on | length) > 0 then (.depends_on | join(",")) else "-" end),
      (.title // "")
    ] | join("\u001f")' "$STATE_FILE" |
    while IFS=$'\x1f' read -r order status id deps title; do
      printf '%-5s %-9s %-42s %-36s %s\n' "$order" "$status" "$id" "$deps" "$title"
    done
}

print_dry_run() {
  echo "Mode --dry-run : aucune session worker ne sera lancée."
  echo "Ordre d'exécution prévu :"
  jq -r --arg only "$ONLY_STORY" '
    (.stories | map({key: .id, value: .status}) | from_entries) as $st |
    (.stories | sort_by(.order, .id)[]) |
    (if ($only != "" and .id != $only) then "HORS SÉLECTION (--story)"
     elif .status == "done" then "IGNORÉE (déjà done)"
     elif ([.depends_on[] | select(($st[.] // "pending") != "done")] | length) > 0
       then "BLOQUÉE (dépendance non terminée : " + ([.depends_on[] | select(($st[.] // "pending") != "done")] | join(", ")) + ")"
     else "PRÉVUE" end) as $plan |
    "  #" + (.order | tostring) + " [" + .status + "] " + .id + " — " + .title
    + "\n      deps: " + (if (.depends_on | length) > 0 then (.depends_on | join(", ")) else "aucune" end)
    + " → " + $plan
  ' "$STATE_FILE"
}

# ---------------------------------------------------------------------------
# Dépendances
# ---------------------------------------------------------------------------
first_missing_dep() {
  local slug="$1" dep dstatus
  while IFS= read -r dep; do
    [ -n "$dep" ] || continue
    dstatus="$(story_status "$dep")"
    if [ "$dstatus" != "done" ]; then
      printf '%s' "$dep"
      return 0
    fi
  done < <(jq -r --arg id "$slug" '.stories[] | select(.id == $id) | .depends_on[]?' "$STATE_FILE")
  return 0
}

mark_blocked() {
  local slug="$1" dep="$2" now
  now="$(now_iso)"
  update_state '
    .run.updated_at = $now |
    .stories = (.stories | map(if .id == $id then
      .status = "blocked" | .last_error = ("dépendance non terminée: " + $dep) | .finished_at = null
    else . end))
  ' --arg id "$slug" --arg dep "$dep" --arg now "$now"
}

# ---------------------------------------------------------------------------
# Intégration de la branche de story dans main
# Retourne 0 si la branche a été fusionnée (et poussée selon la config), 1 sinon.
# Positionne PR_URL en cas de fusion via GitHub.
# ---------------------------------------------------------------------------
integrate_branch() {
  local order="$1" title="$2" branch="$3" file="$4" session_id="$5" base_sha="$6"
  local nn; nn="$(printf '%02d' "$order")"
  PR_URL=""

  local has_origin=0 is_github=0 origin_url=""
  if git -C "$ROOT" remote get-url origin >/dev/null 2>&1; then
    has_origin=1
    origin_url="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
    case "$origin_url" in
      *github.com*) is_github=1 ;;
    esac
  fi

  if [ "$AUTO_PUSH" = "1" ] && [ "$has_origin" = "1" ] && [ "$is_github" = "1" ]; then
    local merged=0 pr_json="" pr_url=""
    if git -C "$ROOT" push -u origin "$branch" >/dev/null 2>&1; then
      pr_json="$( (cd "$ROOT" && "$GH_BIN" pr list --head "$branch" --state open --json number,url,isDraft,title --jq '.[0]') 2>/dev/null || true )"
      if [ -z "$pr_json" ] || [ "$pr_json" = "null" ]; then
        ( cd "$ROOT" && "$GH_BIN" pr create --draft --base main --head "$branch" \
            --title "Story $nn — $title" \
            --body "Story: $file
Session: ${session_id:-inconnue}
Branche: $branch
Modèle: $WORKER_MODEL" ) >/dev/null 2>&1 || true
        pr_json="$( (cd "$ROOT" && "$GH_BIN" pr list --head "$branch" --state open --json number,url,isDraft,title --jq '.[0]') 2>/dev/null || true )"
      fi
      pr_url="$(printf '%s' "$pr_json" | jq -r '.url // empty' 2>/dev/null || true)"
      ( cd "$ROOT" && "$GH_BIN" pr ready "$branch" ) >/dev/null 2>&1 || true
      if ( cd "$ROOT" && "$GH_BIN" pr merge "$branch" --merge --delete-branch ) >/dev/null 2>&1; then
        if git -C "$ROOT" fetch origin main >/dev/null 2>&1 && git -C "$ROOT" reset --hard origin/main >/dev/null 2>&1; then
          merged=1
          PR_URL="$pr_url"
          git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true
        fi
      fi
    fi
    if [ "$merged" != "1" ]; then
      # Repli : fusion locale + push main, puis fermeture tolérante de la PR éventuelle.
      PR_URL=""
      git -C "$ROOT" checkout -f main >/dev/null 2>&1 || true
      git -C "$ROOT" reset --hard "$base_sha" >/dev/null 2>&1 || true
      if git -C "$ROOT" merge --no-ff "$branch" -m "Merge story $nn — $title" >/dev/null 2>&1; then
        if git -C "$ROOT" push origin main >/dev/null 2>&1; then
          merged=1
        fi
      fi
      ( cd "$ROOT" && "$GH_BIN" pr close "$branch" --delete-branch ) >/dev/null 2>&1 || true
      if [ "$merged" != "1" ]; then
        git -C "$ROOT" reset --hard "$base_sha" >/dev/null 2>&1 || true
        git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true
        return 1
      fi
      git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true
      git -C "$ROOT" push origin --delete "$branch" >/dev/null 2>&1 || true
    fi
    return 0
  fi

  # Pas de PR GitHub : fusion locale, push main si origin existe et AUTO_PUSH=1.
  local merged=0
  if git -C "$ROOT" merge --no-ff "$branch" -m "Merge story $nn — $title" >/dev/null 2>&1; then
    merged=1
  fi
  if [ "$merged" = "1" ] && [ "$AUTO_PUSH" = "1" ] && [ "$has_origin" = "1" ]; then
    if ! git -C "$ROOT" push origin main >/dev/null 2>&1; then
      log "Avertissement : échec du push de main vers origin pour la story $nn"
      merged=0
    fi
  fi
  if [ "$merged" != "1" ]; then
    git -C "$ROOT" reset --hard "$base_sha" >/dev/null 2>&1 || true
    git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true
    return 1
  fi
  git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true
  return 0
}

# ---------------------------------------------------------------------------
# Exécution d'une story (boucle de tentatives locale)
# ---------------------------------------------------------------------------
run_story() {
  local slug="$1" order="$2"
  local title file nn branch
  title="$(story_field "$slug" "title")"
  file="$(story_field "$slug" "file")"
  nn="$(printf '%02d' "$order")"
  branch="story/${nn}-${slug}"

  local attempt_base
  attempt_base="$(story_field "$slug" "attempts")"
  [[ "$attempt_base" =~ ^[0-9]+$ ]] || attempt_base=0

  local local_try attempt
  for (( local_try=1; local_try<=MAX_ATTEMPTS; local_try++ )); do
    attempt=$(( attempt_base + local_try ))
    log "Story $nn ($slug) — tentative $attempt (locale $local_try/$MAX_ATTEMPTS)"

    # Nettoyage git : main propre, branche de story recréée depuis main.
    git -C "$ROOT" checkout -f main >/dev/null 2>&1
    git -C "$ROOT" reset --hard main >/dev/null 2>&1
    git -C "$ROOT" clean -fd >/dev/null 2>&1 || true
    git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true
    git -C "$ROOT" checkout -b "$branch" main >/dev/null 2>&1
    local base_sha
    base_sha="$(git -C "$ROOT" rev-parse main)"

    local log_base err_base
    log_base="${nn}-${slug}-attempt${attempt}.jsonl"
    err_base="${nn}-${slug}-attempt${attempt}.err.log"
    : > "$LOGS_DIR/$log_base"
    : > "$LOGS_DIR/$err_base"

    local attempt_started st_status
    attempt_started="$(now_iso)"
    st_status="running"
    if [ "$local_try" -gt 1 ]; then st_status="retrying"; fi
    update_state '
      .run.updated_at = $now | .run.current_story = $id |
      .stories = (.stories | map(if .id == $id then
        .status = $st | .branch = $branch | .attempts = $attempt | .last_error = null |
        (if .started_at == null then .started_at = $now else . end) |
        .finished_at = null | .duration_seconds = null
      else . end))
    ' --arg id "$slug" --arg now "$attempt_started" --arg branch "$branch" \
      --argjson attempt "$attempt" --arg st "$st_status"

    # Construction du prompt (substitution directe, sans eval).
    local prompt
    prompt="$(<"$PROMPT_FILE")"
    prompt="${prompt//\{\{ORDER\}\}/$order}"
    prompt="${prompt//\{\{STORY_TITLE\}\}/$title}"
    prompt="${prompt//\{\{STORY_FILE\}\}/$file}"
    prompt="${prompt//\{\{BRANCH\}\}/$branch}"

    # Lancement de la session worker.
    local session_title
    session_title="HabitLoop story ${nn} — ${title}"
    local -a cmd
    if [ "$SESSION_TIMEOUT" -gt 0 ]; then
      cmd=(timeout --kill-after=30 "$SESSION_TIMEOUT" "$OPENCODE_BIN" run
        --agent "$WORKER_AGENT" --model "$WORKER_MODEL" --auto --format json
        --title "$session_title" "$prompt")
    else
      cmd=("$OPENCODE_BIN" run --agent "$WORKER_AGENT" --model "$WORKER_MODEL"
        --auto --format json --title "$session_title" "$prompt")
    fi

    local exit_code=0
    set +e
    ( cd "$ROOT" && "${cmd[@]}" ) >"$LOGS_DIR/$log_base" 2>"$LOGS_DIR/$err_base"
    exit_code=$?
    set -e

    # Extraction tolérante du session_id et du coût depuis le JSONL.
    local session_id="" cost="0"
    session_id="$(jq -r 'select(.sessionID != null and .sessionID != "") | .sessionID' "$LOGS_DIR/$log_base" 2>/dev/null | head -n 1 || true)"
    [ -n "$session_id" ] || session_id=""
    cost="$(jq -s '[.[] | select(.type == "step_finish") | (.part.cost // 0)] | add // 0' "$LOGS_DIR/$log_base" 2>/dev/null || true)"
    if ! [[ "$cost" =~ ^-?[0-9]+([.][0-9]+)?([eE][+-]?[0-9]+)?$ ]]; then cost="0"; fi

    local success=0 err_msg=""
    if [ "$exit_code" -eq 0 ]; then
      if [ -n "$(git -C "$ROOT" status --porcelain)" ]; then
        git -C "$ROOT" add -A
        if ! git -C "$ROOT" diff --cached --quiet; then
          git -C "$ROOT" commit -m "chore(story-${nn}): reliquats de la session SDLC" >/dev/null 2>&1 || true
        fi
      fi
      local commits
      commits="$(git -C "$ROOT" rev-list --count "$base_sha..HEAD" 2>/dev/null || echo 0)"
      if [ "$commits" -gt 0 ]; then
        success=1
      else
        err_msg="session terminée sans commit"
      fi
    elif [ "$exit_code" -eq 124 ] || [ "$exit_code" -eq 137 ]; then
      err_msg="timeout après ${SESSION_TIMEOUT}s"
    else
      err_msg="opencode a échoué (code $exit_code)"
    fi

    local merge_ok=0
    if [ "$success" = "1" ]; then
      git -C "$ROOT" checkout -f main >/dev/null 2>&1
      git -C "$ROOT" reset --hard "$base_sha" >/dev/null 2>&1
      if integrate_branch "$order" "$title" "$branch" "$file" "$session_id" "$base_sha"; then
        merge_ok=1
      else
        err_msg="échec de la fusion dans main"
      fi
    fi

    local now now_ep dur_attempt dur_story attempt_start_ep story_started story_start_ep
    now="$(now_iso)"
    now_ep="$(date -u +%s)"
    attempt_start_ep="$(epoch_of "$attempt_started")"
    dur_attempt=$(( now_ep - attempt_start_ep ))
    [ "$dur_attempt" -ge 0 ] || dur_attempt=0
    story_started="$(story_field "$slug" "started_at")"
    story_start_ep="$(epoch_of "${story_started:-$attempt_started}")"
    dur_story=$(( now_ep - story_start_ep ))
    [ "$dur_story" -ge 0 ] || dur_story=0

    if [ "$success" = "1" ] && [ "$merge_ok" = "1" ]; then
      local commit_sha hist_json
      commit_sha="$(git -C "$ROOT" rev-parse HEAD)"
      hist_json="$(jq -nc --argjson attempt "$attempt" --argjson exit_code "$exit_code" \
        --arg sid "${session_id:-}" --argjson cost "$cost" --arg log "$log_base" --arg errlog "$err_base" \
        --arg st "$attempt_started" --arg fin "$now" --argjson dur "$dur_attempt" \
        '{attempt: $attempt, status: "succeeded", started_at: $st, finished_at: $fin,
          duration_seconds: $dur, exit_code: $exit_code, session_id: $sid, cost: $cost,
          log: $log, stderr_log: $errlog, error: null}')"
      update_state '
        .run.updated_at = $now | .run.current_story = null |
        .stories = (.stories | map(if .id == $id then
          .status = "done" | .finished_at = $now | .duration_seconds = $dur |
          .branch = $branch | .session_id = $sid |
          .pr_url = (if $pr == "" then null else $pr end) |
          .commit = $commit | .last_error = null | .attempts = $attempt |
          .history = (.history + [$hist])
        else . end))
      ' --arg id "$slug" --arg now "$now" --argjson dur "$dur_story" --arg branch "$branch" \
        --arg sid "${session_id:-}" --arg pr "${PR_URL:-}" --arg commit "$commit_sha" \
        --argjson hist "$hist_json" --argjson attempt "$attempt"
      log "Story $nn ($slug) terminée avec succès (commit ${commit_sha:0:10}${PR_URL:+, PR $PR_URL})."
      return 0
    fi

    # Échec de la tentative : rollback et nettoyage de la branche.
    [ -n "$err_msg" ] || err_msg="échec inconnu"
    git -C "$ROOT" checkout -f main >/dev/null 2>&1 || true
    git -C "$ROOT" reset --hard "$base_sha" >/dev/null 2>&1 || true
    git -C "$ROOT" clean -fd >/dev/null 2>&1 || true
    git -C "$ROOT" branch -D "$branch" >/dev/null 2>&1 || true

    local final_fail=0 st_fail="retrying"
    if [ "$local_try" -ge "$MAX_ATTEMPTS" ]; then
      final_fail=1
      st_fail="failed"
    fi
    local hist_fail_json
    hist_fail_json="$(jq -nc --argjson attempt "$attempt" --argjson exit_code "$exit_code" \
      --arg sid "${session_id:-}" --argjson cost "$cost" --arg log "$log_base" --arg errlog "$err_base" \
      --arg st "$attempt_started" --arg fin "$now" --argjson dur "$dur_attempt" --arg err "$err_msg" \
      '{attempt: $attempt, status: "failed", started_at: $st, finished_at: $fin,
        duration_seconds: $dur, exit_code: $exit_code, session_id: $sid, cost: $cost,
        log: $log, stderr_log: $errlog, error: $err}')"
    update_state '
      .run.updated_at = $now |
      (if $final == 1 then .run.current_story = null else . end) |
      .stories = (.stories | map(if .id == $id then
        .status = $st | .attempts = $attempt | .last_error = $err |
        .finished_at = (if $final == 1 then $now else null end) |
        .duration_seconds = null | .session_id = $sid | .pr_url = null | .commit = null |
        .history = (.history + [$hist])
      else . end))
    ' --arg id "$slug" --arg now "$now" --arg st "$st_fail" --argjson attempt "$attempt" \
      --arg err "$err_msg" --argjson final "$final_fail" --arg sid "${session_id:-}" \
      --argjson hist "$hist_fail_json"

    log "Échec tentative $attempt pour $slug : $err_msg"
    if [ "$final_fail" = "1" ]; then
      return 1
    fi
    sleep 2
  done
  return 1
}

# ---------------------------------------------------------------------------
# Modes --list et --dry-run (sans verrou ni session)
# ---------------------------------------------------------------------------
if [ "$MODE_LIST" = "1" ] || [ "$MODE_DRY_RUN" = "1" ]; then
  discover_stories
  merge_state
  if [ "$MODE_LIST" = "1" ]; then
    list_stories
    exit 0
  fi
  if [ -n "$ONLY_STORY" ] && [ -z "$(story_status "$ONLY_STORY")" ]; then
    die "story inconnue : $ONLY_STORY"
  fi
  dry_now="$(now_iso)"
  update_state '.run.status = "dry_run" | .run.updated_at = $now | .run.current_story = null' --arg now "$dry_now"
  print_dry_run
  exit 0
fi

# ---------------------------------------------------------------------------
# Mode normal : vérifications
# ---------------------------------------------------------------------------
command -v "$OPENCODE_BIN" >/dev/null 2>&1 || die "binaire opencode introuvable : $OPENCODE_BIN (variable OPENCODE_BIN)"
if [ "$SESSION_TIMEOUT" -gt 0 ] && ! command -v timeout >/dev/null 2>&1; then
  die "commande 'timeout' requise (ou définir SESSION_TIMEOUT=0)"
fi

git -C "$ROOT" rev-parse --is-inside-work-tree >/dev/null 2>&1 || die "$ROOT n'est pas un dépôt git (lancez git init)"
git -C "$ROOT" rev-parse --verify --quiet refs/heads/main >/dev/null 2>&1 || die "branche 'main' introuvable dans $ROOT"
if [ -n "$(git -C "$ROOT" status --porcelain)" ]; then
  echo "Erreur: l'arbre de travail doit être propre avant de lancer l'orchestrateur." >&2
  git -C "$ROOT" status --short >&2 || true
  exit 1
fi

if [ "$AUTO_PUSH" = "1" ]; then
  origin_url="$(git -C "$ROOT" remote get-url origin 2>/dev/null || true)"
  case "$origin_url" in
    *github.com*)
      command -v "$GH_BIN" >/dev/null 2>&1 || die "gh est requis pour AUTO_PUSH=1 avec un remote GitHub"
      ;;
  esac
fi

acquire_lock
trap cleanup EXIT
trap on_signal INT TERM

discover_stories
merge_state

if [ -n "$ONLY_STORY" ] && [ -z "$(story_status "$ONLY_STORY")" ]; then
  die "story inconnue : $ONLY_STORY"
fi

run_started="$(now_iso)"
update_state '
  .run.status = "running" | .run.started_at = $now | .run.finished_at = null |
  .run.updated_at = $now | .run.pid = $pid | .run.model = $model |
  .run.agent = $agent | .run.max_attempts = $max | .run.current_story = null
' --arg now "$run_started" --argjson pid "$$" --arg model "$WORKER_MODEL" \
  --arg agent "$WORKER_AGENT" --argjson max "$MAX_ATTEMPTS"

log "Démarrage de l'orchestration (modèle=$WORKER_MODEL, agent=$WORKER_AGENT, tentatives=$MAX_ATTEMPTS, timeout=${SESSION_TIMEOUT}s, auto_push=$AUTO_PUSH)"

while IFS=$'\t' read -r slug order; do
  [ -n "$slug" ] || continue
  if [ -n "$ONLY_STORY" ] && [ "$slug" != "$ONLY_STORY" ]; then
    continue
  fi
  status="$(story_status "$slug")"
  if [ "$status" = "done" ]; then
    log "Story $(printf '%02d' "$order") ($slug) déjà done — ignorée."
    continue
  fi
  missing_dep="$(first_missing_dep "$slug")"
  if [ -n "$missing_dep" ]; then
    log "Story $(printf '%02d' "$order") ($slug) bloquée : dépendance non terminée: $missing_dep"
    mark_blocked "$slug" "$missing_dep"
    continue
  fi
  # stdin doit être /dev/null pour que la session worker (ou tout sous-processus)
  # ne consomme pas les lignes restantes du flux de la boucle.
  run_story "$slug" "$order" </dev/null || true
done < <(jq -r '.stories | sort_by(.order, .id)[] | [.id, (.order | tostring)] | @tsv' "$STATE_FILE")

# ---------------------------------------------------------------------------
# Finalisation du run
# ---------------------------------------------------------------------------
run_finished="$(now_iso)"
if [ -n "$ONLY_STORY" ]; then
  remaining="$(jq -r --arg only "$ONLY_STORY" '[.stories[] | select(.id == $only and .status != "done")] | length' "$STATE_FILE")"
else
  remaining="$(jq -r '[.stories[] | select(.status != "done")] | length' "$STATE_FILE")"
fi
final_status="completed"
if [ "$remaining" -ne 0 ]; then final_status="failed"; fi
update_state '
  .run.status = $st | .run.finished_at = $now | .run.updated_at = $now |
  .run.current_story = null | .run.pid = null
' --arg st "$final_status" --arg now "$run_finished"

echo
echo "=== Résumé de l'orchestration ==="
list_stories
echo "Statut du run : $final_status (stories restantes : $remaining)"
echo "État : $STATE_FILE — logs : $LOGS_DIR"
if [ "$remaining" -eq 0 ]; then
  exit 0
fi
exit 1
