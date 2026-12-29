#!/usr/bin/env node
// Test d'intégration de l'orchestrateur HabitLoop (zéro dépendance externe).
// Usage : node orchestrator/test/selftest.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..', '..');

const failures = [];
const tempDirs = [];

function check(cond, msg) {
  if (cond) {
    console.log(`  ok - ${msg}`);
  } else {
    failures.push(msg);
    console.error(`  FAIL - ${msg}`);
  }
  return Boolean(cond);
}

function runGit(args, cwd) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (res.status !== 0) {
    throw new Error(`git ${args.join(' ')} a échoué (code ${res.status}):\n${res.stdout}\n${res.stderr}`);
  }
  return (res.stdout || '').trim();
}

function gitTry(args, cwd) {
  const res = spawnSync('git', args, { cwd, encoding: 'utf8' });
  return { status: res.status, stdout: (res.stdout || '').trim(), stderr: (res.stderr || '').trim() };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function copyTooling(dest) {
  for (const f of ['opencode.json', 'AGENTS.md', '.gitignore']) {
    fs.copyFileSync(path.join(ROOT, f), path.join(dest, f));
  }
  fs.cpSync(path.join(ROOT, 'aidd_docs'), path.join(dest, 'aidd_docs'), { recursive: true });
  const runSrc = path.join(ROOT, 'orchestrator', 'run');
  fs.cpSync(path.join(ROOT, 'orchestrator'), path.join(dest, 'orchestrator'), {
    recursive: true,
    filter: (src) => src !== runSrc && !src.startsWith(runSrc + path.sep),
  });
}

function prepareRepo(baseDir) {
  const repo = path.join(baseDir, 'repo');
  const remote = path.join(baseDir, 'remote.git');
  fs.mkdirSync(repo, { recursive: true });
  copyTooling(repo);
  runGit(['init', '-b', 'main'], repo);
  runGit(['config', 'user.name', 'Selftest'], repo);
  runGit(['config', 'user.email', 'selftest@example.com'], repo);
  runGit(['add', '-A'], repo);
  runGit(['commit', '-m', 'chore: initial'], repo);
  fs.mkdirSync(remote, { recursive: true });
  runGit(['init', '--bare', '--initial-branch=main'], remote);
  runGit(['remote', 'add', 'origin', remote], repo);
  runGit(['push', '-u', 'origin', 'main'], repo);
  return { repo, remote };
}

function writeStub(file) {
  const content = `#!/usr/bin/env bash
# Stub opencode pour le selftest : simule une session worker sur la branche courante.
set -euo pipefail
branch="$(git branch --show-current)"
slug="$(printf '%s' "$branch" | sed -E 's#^story/[0-9]+-##')"
calls_file="\${STUB_CALLS_FILE:?STUB_CALLS_FILE manquant}"
printf '%s\\n' "$slug" >> "$calls_file"
count="$(grep -cx -- "$slug" "$calls_file" || true)"
fail_once_slug="\${STUB_FAIL_ONCE_SLUG:-}"
fail_slug="\${STUB_FAIL_SLUG:-}"
sid="ses_stub_\${slug}"
emit_jsonl() {
  printf '{"type":"step_start","sessionID":"%s","part":{"type":"step-start"}}\\n' "$sid"
  printf '{"type":"text","sessionID":"%s","part":{"type":"text","text":"Implémentation stub de %s"}}\\n' "$sid" "$slug"
  printf '{"type":"tool_use","sessionID":"%s","part":{"type":"tool","tool":"write","state":{"status":"completed","input":{"filePath":"generated/%s.txt"},"output":"ok"}}}\\n' "$sid" "$slug"
  printf '{"type":"step_finish","sessionID":"%s","part":{"reason":"stop","cost":0.01,"tokens":{"input":10,"output":20}}}\\n' "$sid"
}
mkdir -p generated
if [ -n "$fail_once_slug" ] && [ "$fail_once_slug" = "$slug" ] && [ "$count" -eq 1 ]; then
  echo "travail partiel $slug" > "generated/$slug.txt"
  git add generated
  git -c user.name=Stub -c user.email=stub@example.com commit -m "wip: partiel $slug" >/dev/null
  printf '{"type":"step_start","sessionID":"%s","part":{"type":"step-start"}}\\n' "$sid"
  printf '{"type":"text","sessionID":"%s","part":{"type":"text","text":"Échec simulé au 1er essai"}}\\n' "$sid"
  echo "stub: échec simulé (1er essai) pour $slug" >&2
  exit 1
fi
if [ -n "$fail_slug" ] && [ "$fail_slug" = "$slug" ]; then
  echo "travail non commité $slug" > "generated/$slug.txt"
  printf '{"type":"step_start","sessionID":"%s","part":{"type":"step-start"}}\\n' "$sid"
  printf '{"type":"text","sessionID":"%s","part":{"type":"text","text":"Échec permanent simulé"}}\\n' "$sid"
  echo "stub: échec permanent simulé pour $slug" >&2
  exit 1
fi
echo "implémentation $slug (call $count)" > "generated/$slug.txt"
emit_jsonl
git add generated
git -c user.name=Stub -c user.email=stub@example.com commit -m "feat($slug): implémentation stub" >/dev/null
exit 0
`;
  fs.writeFileSync(file, content, { mode: 0o755 });
  fs.chmodSync(file, 0o755);
}

function runOrchestrator(repo, env) {
  return spawnSync('bash', ['orchestrator/run.sh'], {
    cwd: repo,
    env: { ...process.env, ...env },
    encoding: 'utf8',
    timeout: 180000,
  });
}

function readState(repo) {
  const file = path.join(repo, 'orchestrator', 'run', 'state.json');
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function storyById(state, id) {
  return (state.stories || []).find((s) => s.id === id) || null;
}

function callsCount(callsFile) {
  if (!fs.existsSync(callsFile)) return 0;
  return fs.readFileSync(callsFile, 'utf8').split('\n').filter(Boolean).length;
}

async function testDashboard(repo, expectedStories) {
  console.log('Dashboard');
  const port = 40000 + Math.floor(Math.random() * 15000);
  const state = readState(repo);
  const firstLog = state.stories[0].history[0].log;
  const child = spawn('node', [path.join(repo, 'orchestrator', 'dashboard', 'server.mjs')], {
    env: {
      ...process.env,
      DASHBOARD_PORT: String(port),
      DASHBOARD_HOST: '127.0.0.1',
      ORCHESTRATOR_RUN_DIR: path.join(repo, 'orchestrator', 'run'),
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let serverOutput = '';
  child.stdout.on('data', (d) => { serverOutput += d.toString(); });
  child.stderr.on('data', (d) => { serverOutput += d.toString(); });

  const base = `http://127.0.0.1:${port}`;
  let up = false;
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${base}/api/state`);
      if (res.ok) { up = true; break; }
    } catch {
      // serveur pas encore prêt
    }
    await sleep(100);
  }
  check(up, `serveur dashboard disponible sur ${base}${up ? '' : ` (sortie: ${serverOutput})`}`);
  if (!up) {
    child.kill('SIGKILL');
    return;
  }

  try {
    const stateRes = await fetch(`${base}/api/state`);
    const stateJson = await stateRes.json();
    check(stateRes.status === 200, 'GET /api/state → 200');
    check(Array.isArray(stateJson.stories) && stateJson.stories.length === expectedStories, `GET /api/state contient ${expectedStories} stories`);
    check(typeof stateJson.server_time === 'string', 'GET /api/state contient server_time');

    const logRes = await fetch(`${base}/api/log?name=${encodeURIComponent(firstLog)}&tail=200000`);
    const logText = await logRes.text();
    check(logRes.status === 200, `GET /api/log?name=${firstLog} → 200`);
    check(logText.includes('ses_stub_'), 'le log contient sessionID ses_stub_');
    const ct = logRes.headers.get('content-type') || '';
    check(ct.startsWith('text/plain'), 'le log est servi en text/plain');

    const indexRes = await fetch(`${base}/`);
    const indexHtml = await indexRes.text();
    check(indexRes.status === 200 && indexHtml.includes('HabitLoop'), 'GET / → 200 et contient HabitLoop');
    check((indexRes.headers.get('content-type') || '').startsWith('text/html'), 'GET / est servi en text/html');

    const badRes = await fetch(`${base}/api/log?name=${encodeURIComponent('../state.json')}`);
    check(badRes.status === 400 || badRes.status === 404, `GET /api/log?name=../state.json → ${badRes.status} (400/404 attendu)`);

    const missingRes = await fetch(`${base}/api/log?name=${encodeURIComponent('absent.jsonl')}`);
    check(missingRes.status === 404, 'GET /api/log sur fichier absent → 404');
  } finally {
    child.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      sleep(2000),
    ]);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
}

async function scenario1(tempBase) {
  console.log('Scénario 1 — run complet, échec au 1er essai puis reprise');
  const { repo } = prepareRepo(tempBase);
  const stub = path.join(tempBase, 'stub-opencode.sh');
  writeStub(stub);
  const callsFile = path.join(tempBase, 'calls.log');
  const env = {
    OPENCODE_BIN: stub,
    MAX_ATTEMPTS: '2',
    SESSION_TIMEOUT: '30',
    AUTO_PUSH: '1',
    STUB_CALLS_FILE: callsFile,
    STUB_FAIL_ONCE_SLUG: 'gerer-ses-categories',
    STUB_FAIL_SLUG: '',
  };

  const initialCount = fs.readdirSync(path.join(repo, 'aidd_docs', 'backlog', 'stories')).filter((f) => f.endsWith('.md')).length;
  const res = runOrchestrator(repo, env);
  check(res.status === 0, `run 1 exit 0 (code=${res.status})${res.status === 0 ? '' : `\nstdout: ${res.stdout}\nstderr: ${res.stderr}`}`);

  const state = readState(repo);
  check(state.stories.length === initialCount, `state contient ${initialCount} stories`);
  check(state.stories.every((s) => s.status === 'done'), `les ${initialCount} stories sont done`);
  check(state.run.status === 'completed', 'run.status === completed');

  const cat = storyById(state, 'gerer-ses-categories');
  check(cat && cat.attempts === 2, `gerer-ses-categories attempts === 2 (${cat && cat.attempts})`);
  check(cat && Array.isArray(cat.history) && cat.history.length === 2, 'gerer-ses-categories history.length === 2');
  check(cat && cat.history[0] && cat.history[0].status === 'failed', 'history[0] est failed');
  check(cat && cat.history[1] && cat.history[1].status === 'succeeded', 'history[1] est succeeded');
  check(cat && cat.history[0] && cat.history[0].error, 'history[0] contient une erreur');

  check(state.stories.every((s) => s.commit && s.session_id && s.session_id.startsWith('ses_stub_')), 'chaque story a commit + session_id');
  check(state.stories.every((s) => s.history.length >= 1 && s.history.every((h) => h.log && h.stderr_log)), 'chaque story a un historique avec noms de logs');
  check(state.stories.every((s) => s.pr_url === null), 'pr_url null sans remote GitHub');

  // Logs présents sur disque
  const logsDir = path.join(repo, 'orchestrator', 'run', 'logs');
  let logsOk = true;
  const missingLogs = [];
  for (const s of state.stories) {
    for (const h of s.history) {
      for (const name of [h.log, h.stderr_log]) {
        if (!name || !fs.existsSync(path.join(logsDir, name))) {
          logsOk = false;
          missingLogs.push(name);
        }
      }
    }
  }
  check(logsOk, `tous les logs jsonl + err existent${logsOk ? '' : ` — manquants: ${missingLogs.join(', ')}`}`);

  const branches = gitTry(['for-each-ref', '--format=%(refname:short)', 'refs/heads/story'], repo).stdout;
  check(branches === '', `aucune branche story restante (${branches || 'aucune'})`);

  const logOneline = runGit(['log', '--oneline', 'main'], repo);
  check(logOneline.includes('implémentation stub'), 'git log/main contient les commits des stories');
  check((logOneline.match(/Merge story \d\d/g) || []).length === initialCount, `git log/main contient ${initialCount} merges de story`);
  check(fs.existsSync(path.join(repo, 'generated', 'gerer-ses-categories.txt')), 'fichier généré présent sur main');
  const remoteLog = runGit(['log', '--oneline', 'main'], path.join(tempBase, 'remote.git'));
  check(remoteLog.includes('implémentation stub'), 'le remote a reçu les commits de main');
  const statusPorcelain = gitTry(['status', '--porcelain'], repo).stdout;
  check(statusPorcelain === '', 'arbre de travail propre après le run');

  // Relance idempotente
  const callsBefore = callsCount(callsFile);
  const res2 = runOrchestrator(repo, env);
  check(res2.status === 0, `run 2 exit 0 (code=${res2.status})`);
  const callsAfter = callsCount(callsFile);
  check(callsAfter === callsBefore, `aucun nouvel appel au stub lors de la relance (${callsBefore} → ${callsAfter})`);
  const state2 = readState(repo);
  check(state2.stories.every((s) => s.status === 'done'), 'les stories restent done après relance');
  check(state2.run.status === 'completed', 'run.status === completed après relance');

  // Story modifiée + nouvelle story : elles doivent être prises en compte au run suivant.
  const modifiedStory = path.join(repo, 'aidd_docs', 'backlog', 'stories', 'gerer-ses-categories.md');
  fs.appendFileSync(modifiedStory, '\n<!-- story modifiée pour le selftest -->\n');
  fs.writeFileSync(path.join(repo, 'aidd_docs', 'backlog', 'stories', 'story-selftest-ajoutee.md'),
    '---\ntype: story\nstatus: ready\ndepends_on: []\norder: 99\n---\n\n# Story: Story selftest ajoutée\n\nAcceptance minimale.\n');
  runGit(['add', '-A'], repo);
  runGit(['commit', '-m', 'docs: modifier une story et en ajouter une'], repo);
  const callsBefore3 = callsCount(callsFile);
  const res3 = runOrchestrator(repo, env);
  check(res3.status === 0, `run 3 exit 0 (code=${res3.status})`);
  const callsAfter3 = callsCount(callsFile);
  check(callsAfter3 === callsBefore3 + 2, `story modifiée + nouvelle story relancées (${callsBefore3} → ${callsAfter3})`);
  const state3 = readState(repo);
  check(state3.stories.length === initialCount + 1, 'la nouvelle story est découverte');
  check(state3.stories.every((s) => s.status === 'done'), 'toutes les stories sont done après reprise des modifications');
  const reworked = storyById(state3, 'gerer-ses-categories');
  check(reworked && reworked.history.length === 3, 'la story modifiée a été réexécutée');
  const added = storyById(state3, 'story-selftest-ajoutee');
  check(added && added.status === 'done', 'la nouvelle story a été exécutée');

  return { repo, storyCount: initialCount + 1 };
}

function scenario2(tempBase) {
  console.log('Scénario 2 — échec permanent et blocage des dépendants');
  const { repo } = prepareRepo(tempBase);
  const stub = path.join(tempBase, 'stub-opencode.sh');
  writeStub(stub);
  const callsFile = path.join(tempBase, 'calls.log');
  const env = {
    OPENCODE_BIN: stub,
    MAX_ATTEMPTS: '1',
    SESSION_TIMEOUT: '30',
    AUTO_PUSH: '1',
    STUB_CALLS_FILE: callsFile,
    STUB_FAIL_SLUG: 'planifier-une-habitude-recurrente',
    STUB_FAIL_ONCE_SLUG: '',
  };

  const res = runOrchestrator(repo, env);
  check(res.status !== 0 && res.status !== null, `run exit non nul attendu (code=${res.status})`);
  const state = readState(repo);
  check(state.run.status === 'failed', 'run.status === failed');

  const s1 = storyById(state, 'planifier-une-habitude-recurrente');
  check(s1 && s1.status === 'failed', 'story 1 failed');
  check(s1 && s1.attempts === 1 && s1.history.length === 1 && s1.history[0].status === 'failed', 'story 1 : 1 tentative échouée');
  check(s1 && typeof s1.last_error === 'string' && s1.last_error.length > 0, 'story 1 a last_error');

  const s2 = storyById(state, 'gerer-ses-categories');
  const s3 = storyById(state, 'ajouter-une-tache-ponctuelle-categorisee');
  check(s2 && s2.status === 'done', 'story 2 done');
  check(s3 && s3.status === 'done', 'story 3 done');

  const settledIds = new Set([
    'planifier-une-habitude-recurrente',
    'gerer-ses-categories',
    'ajouter-une-tache-ponctuelle-categorisee',
  ]);
  const blockedIds = state.stories.filter((s) => !settledIds.has(s.id)).map((s) => s.id);
  for (const id of blockedIds) {
    const s = storyById(state, id);
    check(s && s.status === 'blocked', `story ${id} blocked`);
  }
  check(blockedIds.every((id) => {
    const s = storyById(state, id);
    return s && typeof s.last_error === 'string' && s.last_error.startsWith('dépendance non terminée:');
  }), 'les stories bloquées documentent la dépendance manquante');

  const branches = gitTry(['for-each-ref', '--format=%(refname:short)', 'refs/heads/story'], repo).stdout;
  check(branches === '', 'aucune branche story restante après échec');

  // La story 4 ne doit pas avoir créé de fichier généré
  check(!fs.existsSync(path.join(repo, 'generated', 'suivre-sa-journee.txt')), 'aucune session lancée pour les stories bloquées');
}

async function main() {
  console.log('Selftest orchestrateur HabitLoop');
  console.log('Vérification syntaxe');
  const syntax = spawnSync('bash', ['-n', path.join(ROOT, 'orchestrator', 'run.sh')], { encoding: 'utf8' });
  check(syntax.status === 0, `bash -n orchestrator/run.sh${syntax.status === 0 ? '' : ` — ${syntax.stderr}`}`);

  const dir1 = fs.mkdtempSync(path.join(os.tmpdir(), 'habitloop-selftest-1-'));
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), 'habitloop-selftest-2-'));
  tempDirs.push(dir1, dir2);

  const { repo: repo1, storyCount } = await scenario1(dir1);
  scenario2(dir2);
  await testDashboard(repo1, storyCount);

  if (failures.length > 0) {
    console.error(`\n${failures.length} assertion(s) en échec :`);
    for (const f of failures) console.error(` - ${f}`);
    console.error(`Dossiers temporaires conservés : ${tempDirs.join(', ')}`);
    process.exit(1);
  }
  for (const d of tempDirs) {
    try { fs.rmSync(d, { recursive: true, force: true }); } catch { /* ignore */ }
  }
  console.log('\nSELFTEST OK');
  process.exit(0);
}

main().catch((err) => {
  console.error('Selftest interrompu par une erreur inattendue :', err);
  if (tempDirs.length > 0) console.error(`Dossiers temporaires conservés : ${tempDirs.join(', ')}`);
  process.exit(1);
});
