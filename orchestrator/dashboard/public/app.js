// Dashboard HabitLoop — logique front (vanilla JS, zéro dépendance).
(() => {
  'use strict';

  const STATE_POLL_MS = 2500;
  const LOG_POLL_MS = 1500;
  const LOG_TAIL = 200000;

  const els = {
    runStatus: document.getElementById('run-status'),
    runModel: document.getElementById('run-model'),
    serverTime: document.getElementById('server-time'),
    progressText: document.getElementById('progress-text'),
    progressPct: document.getElementById('progress-pct'),
    progressBar: document.getElementById('progress-bar'),
    toggleRefresh: document.getElementById('toggle-refresh'),
    netError: document.getElementById('net-error'),
    storiesList: document.getElementById('stories-list'),
    storiesEmpty: document.getElementById('stories-empty'),
    detailEmpty: document.getElementById('detail-empty'),
    detail: document.getElementById('detail'),
    detailTitle: document.getElementById('detail-title'),
    detailStatus: document.getElementById('detail-status'),
    detailMeta: document.getElementById('detail-meta'),
    detailError: document.getElementById('detail-error'),
    attempts: document.getElementById('attempts'),
    toggleStderr: document.getElementById('toggle-stderr'),
    toggleRaw: document.getElementById('toggle-raw'),
    logViewer: document.getElementById('log-viewer'),
  };

  const ui = {
    state: null,
    autoRefresh: true,
    selectedStoryId: null,
    selectedAttempt: null, // numéro de tentative choisi ; null = suivre la dernière
    showStderr: false,
    showRaw: false,
    lastLogKey: null,
    wasLive: false,
    fetchSeq: 0,
  };

  const STATUS_LABELS = {
    pending: 'en attente',
    running: 'en cours',
    retrying: 'nouvel essai',
    done: 'terminée',
    failed: 'échec',
    blocked: 'bloquée',
    idle: 'inactif',
    completed: 'terminée',
    failed_run: 'échec',
    dry_run: 'dry-run',
  };

  let netErrorTimer = null;

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function pad2(n) {
    return String(Number(n) || 0).padStart(2, '0');
  }

  function formatDuration(seconds) {
    const s = Number(seconds);
    if (!Number.isFinite(s) || s < 0) return '—';
    if (s < 60) return `${Math.round(s)} s`;
    const m = Math.floor(s / 60);
    const rem = Math.round(s % 60);
    if (m < 60) return `${m} min ${rem} s`;
    const h = Math.floor(m / 60);
    return `${h} h ${m % 60} min`;
  }

  function formatDateTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'medium' });
  }

  function formatTime(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleTimeString('fr-FR');
  }

  function formatValue(value) {
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }

  function showNetError(message) {
    els.netError.textContent = message;
    els.netError.classList.remove('hidden');
    if (netErrorTimer) clearTimeout(netErrorTimer);
    netErrorTimer = setTimeout(() => {
      els.netError.classList.add('hidden');
    }, 8000);
  }

  function hideNetError() {
    els.netError.classList.add('hidden');
    els.netError.textContent = '';
  }

  // -------------------------------------------------------------------------
  // Sélection / état courant
  // -------------------------------------------------------------------------
  function sortedStories() {
    const list = ui.state && Array.isArray(ui.state.stories) ? ui.state.stories : [];
    return [...list].sort((a, b) => {
      const diff = (Number(a.order) || 0) - (Number(b.order) || 0);
      if (diff !== 0) return diff;
      return String(a.id).localeCompare(String(b.id));
    });
  }

  function selectedStory() {
    const list = ui.state && Array.isArray(ui.state.stories) ? ui.state.stories : [];
    return list.find((s) => s.id === ui.selectedStoryId) || null;
  }

  function computeAttempts(story) {
    const history = Array.isArray(story.history) ? story.history : [];
    const options = history.map((h) => ({ num: Number(h.attempt), entry: h }));
    const lastHist = history.reduce((m, h) => Math.max(m, Number(h.attempt) || 0), 0);
    const attemptsNum = Number(story.attempts) || 0;
    const isRunning = story.status === 'running' || story.status === 'retrying';
    if (isRunning && attemptsNum > lastHist) {
      options.push({ num: attemptsNum, entry: null });
    }
    options.sort((a, b) => a.num - b.num);
    if (ui.selectedAttempt !== null && !options.some((o) => o.num === ui.selectedAttempt)) {
      ui.selectedAttempt = null;
    }
    let selectedNum = null;
    if (ui.selectedAttempt !== null) selectedNum = ui.selectedAttempt;
    else if (options.length > 0) selectedNum = options[options.length - 1].num;
    return { options, selectedNum };
  }

  function currentLogTarget() {
    const story = selectedStory();
    if (!story) return null;
    const { options, selectedNum } = computeAttempts(story);
    if (selectedNum === null) return null;
    const opt = options.find((o) => o.num === selectedNum) || null;
    const nn = pad2(story.order);
    let name;
    if (opt && opt.entry) {
      name = ui.showStderr ? opt.entry.stderr_log : opt.entry.log;
    } else {
      name = ui.showStderr
        ? `${nn}-${story.id}-attempt${selectedNum}.err.log`
        : `${nn}-${story.id}-attempt${selectedNum}.jsonl`;
    }
    if (!name) return null;
    return { name, story, selectedNum, isStderr: ui.showStderr };
  }

  function logKey(target) {
    if (!target) return null;
    return `${target.name}|${ui.showRaw ? 'raw' : 'parsed'}|${target.isStderr ? 'err' : 'out'}`;
  }

  function currentLogKey() {
    return logKey(currentLogTarget());
  }

  function isLiveSelected() {
    const story = selectedStory();
    if (!story) return false;
    if (story.status !== 'running' && story.status !== 'retrying') return false;
    const { selectedNum } = computeAttempts(story);
    return selectedNum !== null && selectedNum === (Number(story.attempts) || 0);
  }

  // -------------------------------------------------------------------------
  // Rendu
  // -------------------------------------------------------------------------
  function renderHeader(run, stories) {
    const status = run && run.status ? run.status : 'inconnu';
    els.runStatus.textContent = STATUS_LABELS[status] || status;
    els.runStatus.className = `badge status-${run && run.status ? run.status : 'pending'}`;
    els.runModel.textContent = run
      ? `modèle ${run.model || '—'} · agent ${run.agent || '—'} · tentatives max ${run.max_attempts ?? '—'}`
      : '';
    const serverTime = ui.state && ui.state.server_time;
    els.serverTime.textContent = serverTime ? `maj ${formatTime(serverTime)}` : '';
    const total = stories.length;
    const done = stories.filter((s) => s.status === 'done').length;
    const pct = total > 0 ? Math.round((done / total) * 100) : 0;
    els.progressText.textContent = `${done} / ${total} stories terminées`;
    els.progressPct.textContent = `${pct} %`;
    els.progressBar.style.width = `${pct}%`;
  }

  function statusBadge(status) {
    const st = status || 'pending';
    return el('span', `badge status-${st}`, STATUS_LABELS[st] || st);
  }

  function renderList(stories) {
    els.storiesList.replaceChildren();
    if (stories.length === 0) {
      els.storiesEmpty.classList.remove('hidden');
      return;
    }
    els.storiesEmpty.classList.add('hidden');
    for (const story of stories) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'story-btn' + (story.id === ui.selectedStoryId ? ' selected' : '');
      btn.dataset.storyId = story.id;

      const top = el('div', 'story-top');
      top.appendChild(el('span', 'story-order', `#${pad2(story.order)}`));
      top.appendChild(statusBadge(story.status));
      top.appendChild(el('span', 'story-title', story.title || story.id));
      btn.appendChild(top);

      const sub = el('div', 'story-sub');
      sub.appendChild(el('span', 'story-id', story.id));
      const deps = Array.isArray(story.depends_on) ? story.depends_on : [];
      sub.appendChild(el('span', '', deps.length ? `deps : ${deps.join(', ')}` : 'sans dépendance'));
      sub.appendChild(el('span', '', `essais : ${Number(story.attempts) || 0}`));
      if (story.duration_seconds !== null && story.duration_seconds !== undefined) {
        sub.appendChild(el('span', '', `durée : ${formatDuration(story.duration_seconds)}`));
      }
      btn.appendChild(sub);

      btn.addEventListener('click', () => selectStory(story.id));
      li.appendChild(btn);
      els.storiesList.appendChild(li);
    }
  }

  function addMetaNode(label, node) {
    const dt = document.createElement('dt');
    dt.textContent = label;
    els.detailMeta.appendChild(dt);
    els.detailMeta.appendChild(node);
  }

  function addMeta(label, value) {
    const dd = document.createElement('dd');
    dd.textContent = value === null || value === undefined || value === '' ? '—' : String(value);
    addMetaNode(label, dd);
  }

  function renderDetail() {
    const story = selectedStory();
    if (ui.selectedStoryId && !story) {
      ui.selectedStoryId = null;
      ui.selectedAttempt = null;
      ui.lastLogKey = null;
      ui.wasLive = false;
    }
    if (!story) {
      els.detail.classList.add('hidden');
      els.detailEmpty.classList.remove('hidden');
      return;
    }
    els.detailEmpty.classList.add('hidden');
    els.detail.classList.remove('hidden');

    els.detailTitle.textContent = `#${pad2(story.order)} — ${story.title || story.id}`;
    const st = story.status || 'pending';
    els.detailStatus.textContent = STATUS_LABELS[st] || st;
    els.detailStatus.className = `badge status-${st}`;

    els.detailMeta.replaceChildren();
    addMeta('Story', story.id);
    addMeta('Fichier', story.file || '—');
    addMeta('Branche', story.branch || '—');
    if (story.pr_url && /^https?:\/\//i.test(String(story.pr_url))) {
      const dd = document.createElement('dd');
      const a = document.createElement('a');
      a.href = String(story.pr_url);
      a.textContent = String(story.pr_url);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      dd.appendChild(a);
      addMetaNode('PR', dd);
    } else {
      addMeta('PR', '—');
    }
    addMeta('Session', story.session_id || '—');
    addMeta('Commit', story.commit ? String(story.commit).slice(0, 10) : '—');
    addMeta('Début', story.started_at ? formatDateTime(story.started_at) : '—');
    addMeta('Fin', story.finished_at ? formatDateTime(story.finished_at) : '—');
    addMeta('Durée', formatDuration(story.duration_seconds));
    addMeta('Tentatives', String(Number(story.attempts) || 0));
    const deps = Array.isArray(story.depends_on) ? story.depends_on : [];
    addMeta('Dépendances', deps.length ? deps.join(', ') : 'aucune');

    if (story.last_error) {
      els.detailError.textContent = String(story.last_error);
      els.detailError.classList.remove('hidden');
    } else {
      els.detailError.textContent = '';
      els.detailError.classList.add('hidden');
    }

    const { options, selectedNum } = computeAttempts(story);
    els.attempts.replaceChildren();
    if (options.length === 0) {
      els.attempts.appendChild(el('span', 'muted', 'Aucune tentative pour le moment.'));
    } else {
      for (const opt of options) {
        const entry = opt.entry;
        const label = entry
          ? `#${opt.num} ${entry.status === 'succeeded' ? 'réussie' : 'échouée'}`
          : `#${opt.num} en cours`;
        const b = el('button', 'attempt-btn', label);
        b.type = 'button';
        if (entry) b.classList.add(entry.status === 'succeeded' ? 'succeeded' : 'failed');
        if (opt.num === selectedNum) b.classList.add('active');
        b.addEventListener('click', () => {
          ui.selectedAttempt = opt.num;
          ui.lastLogKey = null;
          renderDetail();
          loadLog();
        });
        els.attempts.appendChild(b);
      }
    }
  }

  function render() {
    const stories = sortedStories();
    const run = ui.state && ui.state.run ? ui.state.run : null;
    renderHeader(run, stories);
    renderList(stories);
    renderDetail();
  }

  function selectStory(id) {
    if (ui.selectedStoryId === id) return;
    ui.selectedStoryId = id;
    ui.selectedAttempt = null;
    ui.lastLogKey = null;
    ui.wasLive = false;
    render();
    maybeLoadLog();
  }

  // -------------------------------------------------------------------------
  // Rendu des logs
  // -------------------------------------------------------------------------
  function clearViewer(message) {
    els.logViewer.replaceChildren();
    if (message) els.logViewer.appendChild(el('div', 'log-empty', message));
  }

  function renderPlainLog(text) {
    const wrap = document.createElement('div');
    wrap.className = 'log-plain';
    wrap.textContent = text;
    els.logViewer.replaceChildren(wrap);
  }

  function detailsBlock(summaryText, text) {
    const details = document.createElement('details');
    details.className = 'log-details';
    const summary = document.createElement('summary');
    summary.textContent = summaryText;
    details.appendChild(summary);
    const body = document.createElement('div');
    body.className = 'log-details-body';
    const pre = document.createElement('pre');
    pre.textContent = text;
    body.appendChild(pre);
    details.appendChild(body);
    return details;
  }

  function errorText(evt) {
    const candidates = [
      evt.error && evt.error.data && evt.error.data.message,
      evt.error && evt.error.message,
      typeof evt.error === 'string' ? evt.error : null,
      evt.message,
      evt.part && evt.part.message,
      evt.part && evt.part.text,
    ];
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) return c;
    }
    return formatValue(evt);
  }

  function renderEvent(evt, raw) {
    const type = typeof evt.type === 'string' ? evt.type : '';
    const part = evt.part && typeof evt.part === 'object' ? evt.part : {};

    if (type === 'text') {
      const text = typeof part.text === 'string' ? part.text : (typeof evt.text === 'string' ? evt.text : '');
      return el('div', 'log-text', text);
    }
    if (type === 'reasoning') {
      const text = typeof part.text === 'string'
        ? part.text
        : (typeof part.reasoning === 'string' ? part.reasoning : (typeof evt.text === 'string' ? evt.text : ''));
      return detailsBlock('Réflexion', text);
    }
    if (type === 'tool_use') {
      const toolName = part.tool || evt.tool || 'inconnu';
      const state = part.state && typeof part.state === 'object' ? part.state : {};
      const details = document.createElement('details');
      details.className = 'log-details';
      const summary = document.createElement('summary');
      summary.textContent = `Outil : ${toolName}`;
      if (state.status) {
        const st = el('span', 'tool-status', `(${state.status})`);
        summary.appendChild(st);
      }
      details.appendChild(summary);
      const body = el('div', 'log-details-body');
      if (state.input !== undefined) {
        body.appendChild(el('div', 'log-section-label', 'Entrée'));
        const pre = document.createElement('pre');
        pre.textContent = formatValue(state.input);
        body.appendChild(pre);
      }
      if (state.output !== undefined) {
        body.appendChild(el('div', 'log-section-label', 'Sortie'));
        const pre = document.createElement('pre');
        pre.textContent = formatValue(state.output);
        body.appendChild(pre);
      }
      if (state.input === undefined && state.output === undefined) {
        const pre = document.createElement('pre');
        pre.textContent = formatValue(evt);
        body.appendChild(pre);
      }
      details.appendChild(body);
      return details;
    }
    if (type === 'step_finish') {
      const reason = part.reason || evt.reason || '—';
      const cost = part.cost !== undefined ? part.cost : evt.cost;
      const tokens = part.tokens || evt.tokens;
      let info = `fin d'étape — raison : ${reason}`;
      if (cost !== undefined && cost !== null) info += ` · coût : ${cost}`;
      if (tokens && typeof tokens === 'object') {
        const ti = tokens.input !== undefined ? tokens.input : '?';
        const to = tokens.output !== undefined ? tokens.output : '?';
        const tt = tokens.total !== undefined ? ` · total : ${tokens.total}` : '';
        info += ` · tokens : entrée ${ti} / sortie ${to}${tt}`;
      }
      return el('div', 'log-discreet', info);
    }
    if (type === 'error') {
      return el('div', 'log-error', errorText(evt));
    }
    if (type === 'step_start') {
      return el('div', 'log-discreet', "début d'étape");
    }
    return el('div', 'log-raw', raw);
  }

  function renderJsonlLog(text) {
    const lines = text.split(/\r?\n/);
    const frag = document.createDocumentFragment();
    let rendered = 0;
    for (const raw of lines) {
      if (!raw.trim()) continue;
      let evt = null;
      try {
        evt = JSON.parse(raw);
      } catch {
        evt = null;
      }
      if (evt === null || typeof evt !== 'object' || Array.isArray(evt)) {
        frag.appendChild(el('div', 'log-raw', raw));
      } else {
        frag.appendChild(renderEvent(evt, raw));
      }
      rendered++;
    }
    els.logViewer.replaceChildren();
    if (rendered === 0) {
      els.logViewer.appendChild(el('div', 'log-empty', 'Log vide pour le moment.'));
      return;
    }
    els.logViewer.appendChild(frag);
  }

  // -------------------------------------------------------------------------
  // Chargement des logs
  // -------------------------------------------------------------------------
  async function loadLog() {
    const target = currentLogTarget();
    if (!target) {
      ui.lastLogKey = null;
      clearViewer('Aucun log disponible pour cette story.');
      return;
    }
    const key = logKey(target);
    const viewer = els.logViewer;
    const atBottom = viewer.scrollHeight - viewer.scrollTop - viewer.clientHeight <= 80;
    try {
      const res = await fetch(`/api/log?name=${encodeURIComponent(target.name)}&tail=${LOG_TAIL}`, {
        cache: 'no-store',
      });
      if (currentLogKey() !== key) return; // sélection changée pendant la requête
      if (res.status === 404) {
        ui.lastLogKey = key;
        clearViewer("Aucun log trouvé pour cette tentative (la session n'a peut-être pas encore écrit).");
        return;
      }
      if (!res.ok) {
        let detail = '';
        try {
          detail = (await res.text()).slice(0, 200);
        } catch {
          detail = '';
        }
        throw new Error(`HTTP ${res.status}${detail ? ` — ${detail}` : ''}`);
      }
      const text = await res.text();
      if (currentLogKey() !== key) return;
      if (target.isStderr || ui.showRaw) {
        renderPlainLog(text);
      } else {
        renderJsonlLog(text);
      }
      ui.lastLogKey = key;
      if (atBottom) viewer.scrollTop = viewer.scrollHeight;
      hideNetError();
    } catch (err) {
      showNetError(`Erreur de chargement du log : ${err && err.message ? err.message : err}`);
    }
  }

  async function maybeLoadLog() {
    const target = currentLogTarget();
    if (!target) {
      ui.wasLive = false;
      ui.lastLogKey = null;
      clearViewer('Aucun log disponible pour cette story.');
      return;
    }
    const key = logKey(target);
    const live = isLiveSelected();
    if (key !== ui.lastLogKey || (ui.wasLive && !live)) {
      ui.wasLive = live;
      await loadLog();
    } else {
      ui.wasLive = live;
    }
  }

  // -------------------------------------------------------------------------
  // État serveur
  // -------------------------------------------------------------------------
  async function fetchState(force = false) {
    if (!force && !ui.autoRefresh) return;
    const seq = ++ui.fetchSeq;
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (seq !== ui.fetchSeq) return;
      ui.state = data;
      hideNetError();
      render();
      await maybeLoadLog();
    } catch (err) {
      if (seq !== ui.fetchSeq) return;
      showNetError(`Impossible de charger l'état : ${err && err.message ? err.message : err}`);
    }
  }

  function toggleAutoRefresh() {
    ui.autoRefresh = !ui.autoRefresh;
    els.toggleRefresh.setAttribute('aria-pressed', ui.autoRefresh ? 'true' : 'false');
    els.toggleRefresh.textContent = ui.autoRefresh ? 'Auto-refresh : activé' : 'Auto-refresh : en pause';
    if (ui.autoRefresh) fetchState(true);
  }

  // -------------------------------------------------------------------------
  // Initialisation
  // -------------------------------------------------------------------------
  els.toggleRefresh.addEventListener('click', toggleAutoRefresh);
  els.toggleStderr.addEventListener('change', () => {
    ui.showStderr = els.toggleStderr.checked;
    ui.lastLogKey = null;
    loadLog();
  });
  els.toggleRaw.addEventListener('change', () => {
    ui.showRaw = els.toggleRaw.checked;
    ui.lastLogKey = null;
    loadLog();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ui.autoRefresh) fetchState();
  });

  fetchState(true);
  setInterval(() => {
    if (ui.autoRefresh && !document.hidden) fetchState();
  }, STATE_POLL_MS);
  setInterval(() => {
    if (!ui.autoRefresh || document.hidden) return;
    if (isLiveSelected()) loadLog();
  }, LOG_POLL_MS);
})();
