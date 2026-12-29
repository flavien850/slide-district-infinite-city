const STATUS_META = {
  queued: ['À venir', 'queued'],
  loading: ['En cours', 'loading'],
  done: ['Prêt', 'done'],
  fallback: ['Mode secours', 'fallback'],
  error: ['Erreur', 'error'],
  skipped: ['Désactivé', 'skipped'],
};

const now = () => new Date().toISOString();

export class LoadDiagnostics {
  constructor() {
    this.entries = new Map();
    this.events = [];
    this.current = 'Préparation du jeu…';
    this.startedAt = now();
    this.domReady = false;
    this.attachGlobalHandlers();
    queueMicrotask(() => this.render());
  }

  attachGlobalHandlers() {
    window.addEventListener('error', (event) => {
      const message = event.message || 'Erreur JavaScript inconnue';
      this.event('error', `${message}${event.filename ? ` (${event.filename}:${event.lineno || 0})` : ''}`);
      this.set('runtime-errors', 'Erreurs JavaScript', 'error', message);
      this.showPanel(true);
    });
    window.addEventListener('unhandledrejection', (event) => {
      const reason = event.reason;
      const message = reason?.stack || reason?.message || String(reason ?? 'Promesse rejetée sans détail');
      this.event('error', `Promesse non gérée : ${message}`);
      this.set('promise-errors', 'Promesses asynchrones', 'error', message);
      this.showPanel(true);
    });
    window.addEventListener('webglcontextlost', () => {
      this.event('error', 'Le contexte graphique WebGL a été perdu. Réduis la qualité ou recharge la page.');
      this.set('webgl-context', 'Contexte WebGL', 'error', 'Contexte graphique perdu');
      this.showPanel(true);
    }, true);
  }

  event(level, message) {
    this.events.unshift({ at: now(), level, message: String(message).slice(0, 1200) });
    if (this.events.length > 80) this.events.length = 80;
    this.current = String(message).slice(0, 180);
    this.render();
  }

  set(id, label, status, detail = '', progress = null) {
    const previous = this.entries.get(id);
    const timestamp = now();
    const startedAt = status === 'loading'
      ? (previous?.status === 'loading' ? previous.startedAt : timestamp)
      : (previous?.startedAt ?? null);
    const durationMs = previous?.status === 'loading' && previous.startedAt
      ? Date.now() - Date.parse(previous.startedAt)
      : (status === 'loading' ? null : previous?.durationMs ?? null);
    const entry = {
      id,
      label,
      status,
      detail: String(detail || ''),
      progress: Number.isFinite(progress) ? Math.max(0, Math.min(100, progress)) : null,
      startedAt,
      updatedAt: timestamp,
      durationMs,
    };
    this.entries.set(id, entry);
    if (status === 'error') this.event('error', `${label} : ${detail}`);
    else if (status === 'fallback') this.event('warning', `${label} : ${detail}`);
    else if (status === 'done') this.event('success', `${label} : ${detail || 'terminé'}`);
    else this.render();
    return entry;
  }

  start(id, label, detail = '') { return this.set(id, label, 'loading', detail, 0); }
  progress(id, label, detail = '', percent = null) { return this.set(id, label, 'loading', detail, percent); }
  done(id, label, detail = '') { return this.set(id, label, 'done', detail, 100); }
  fallback(id, label, detail = '') { return this.set(id, label, 'fallback', detail, 100); }
  error(id, label, detail = '') { return this.set(id, label, 'error', detail, 100); }
  skipped(id, label, detail = '') { return this.set(id, label, 'skipped', detail, 100); }

  get summary() {
    const all = [...this.entries.values()];
    if (!all.length) return { percent: 0, ready: 0, total: 0, errors: 0, fallbacks: 0 };
    const settled = all.filter((x) => ['done', 'fallback', 'error', 'skipped'].includes(x.status)).length;
    const partial = all.filter((x) => x.status === 'loading').reduce((n, x) => n + (x.progress ?? 0) / 100, 0);
    return {
      percent: Math.round((settled + partial) / all.length * 100),
      ready: all.filter((x) => x.status === 'done').length,
      total: all.length,
      errors: all.filter((x) => x.status === 'error').length,
      fallbacks: all.filter((x) => x.status === 'fallback').length,
    };
  }

  render() {
    if (!document?.getElementById) return;
    const summary = this.summary;
    const fill = document.getElementById('load-progress-fill');
    const diagFill = document.getElementById('diag-progress-fill');
    const percent = document.getElementById('load-percent');
    const current = document.getElementById('loading-current');
    const msg = document.getElementById('loading-msg');
    const stages = document.getElementById('diag-stages');
    const bootStages = document.getElementById('loading-steps');
    const log = document.getElementById('diag-events');
    const counts = document.getElementById('diag-counts');
    if (fill) fill.style.width = `${summary.percent}%`;
    if (diagFill) diagFill.style.width = `${summary.percent}%`;
    if (percent) percent.textContent = `${summary.percent}%`;
    if (current) current.textContent = this.current;
    if (msg) msg.textContent = this.current;
    if (counts) counts.textContent = `${summary.ready}/${summary.total} prêts · ${summary.fallbacks} secours · ${summary.errors} erreur(s)`;
    if (stages || bootStages) {
      const items = [...this.entries.values()];
      const markup = items.map((item) => {
        const [text, cls] = STATUS_META[item.status] || STATUS_META.queued;
        const detail = item.detail ? `<small>${escapeHtml(item.detail)}</small>` : '';
        const meter = item.status === 'loading' && item.progress !== null ? `<i class="diag-mini-progress"><b style="width:${item.progress}%"></b></i>` : '';
        const durationMs = item.status === 'loading' && item.startedAt ? Date.now() - Date.parse(item.startedAt) : item.durationMs;
        const duration = durationMs !== null ? `<small class="diag-duration">Durée : ${formatDuration(durationMs)}</small>` : '';
        return `<div class="diag-stage ${cls}"><span class="diag-dot"></span><div class="diag-stage-copy"><b>${escapeHtml(item.label)}</b>${detail}${duration}${meter}</div><em>${text}</em></div>`;
      }).join('');
      if (stages) stages.innerHTML = markup;
      if (bootStages) bootStages.innerHTML = items.slice(-6).reverse().map((item) => {
        const [text, cls] = STATUS_META[item.status] || STATUS_META.queued;
        const durationMs = item.status === 'loading' && item.startedAt ? Date.now() - Date.parse(item.startedAt) : item.durationMs;
        return `<div class="diag-stage ${cls}"><span class="diag-dot"></span><div class="diag-stage-copy"><b>${escapeHtml(item.label)}</b><small>${escapeHtml(item.detail || '')}</small><small class="diag-duration">${durationMs !== null ? formatDuration(durationMs) : 'En attente'}</small></div><em>${text}</em></div>`;
      }).join('');
    }
    if (log) log.innerHTML = this.events.slice(0, 28).map((item) => `<div class="diag-event ${item.level}"><time>${new Date(item.at).toLocaleTimeString('fr-FR')}</time><span>${escapeHtml(item.message)}</span></div>`).join('');
  }

  showPanel(force = null) {
    const panel = document.getElementById('diagnostics-panel');
    if (!panel) return;
    const shouldShow = force === null ? panel.classList.contains('hidden') : force;
    panel.classList.toggle('hidden', !shouldShow);
    if (shouldShow) this.render();
  }

  setLoadingVisible(visible, heading = 'Préparation du monde…') {
    const el = document.getElementById('loading');
    const title = document.getElementById('loading-title');
    if (!el) return;
    if (title) title.textContent = heading;
    el.classList.toggle('hidden', !visible);
    this.render();
  }

  export() {
    const report = {
      game: 'SLIDE DISTRICT · INFINITE CITY',
      createdAt: now(),
      startedAt: this.startedAt,
      userAgent: navigator.userAgent,
      url: location.href,
      webgl2: (() => { try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; } })(),
      deviceMemory: navigator.deviceMemory ?? null,
      hardwareConcurrency: navigator.hardwareConcurrency ?? null,
      summary: this.summary,
      stages: [...this.entries.values()],
      events: this.events,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `slide-district-diagnostic-${new Date().toISOString().replaceAll(':', '-')}.json`;
    a.click(); URL.revokeObjectURL(url);
  }
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms < 0) return '—';
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

export const loadDiagnostics = new LoadDiagnostics();
