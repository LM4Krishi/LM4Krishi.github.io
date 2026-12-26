const $ = s => document.querySelector(s);
function add(parent, tag, text) {
  const el = document.createElement(tag);
  if (text !== undefined && text !== null && text !== '') el.textContent = text;
  parent.append(el);
  return el;
}

if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const navEntry = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
const isReload = navEntry ? navEntry.type === 'reload' : (performance.navigation && performance.navigation.type === 1);
if (isReload) {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo(0, 0);
  window.addEventListener('load', () => window.scrollTo(0, 0), { once: true });
}

const toTop = add(document.body, 'button');
toTop.id = 'to-top';
toTop.type = 'button';
toTop.setAttribute('aria-label', 'Back to top');
toTop.title = 'Back to top';
toTop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>';
toTop.onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
const toggleTop = () => toTop.classList.toggle('show', window.scrollY > 280);
window.addEventListener('scroll', toggleTop, { passive: true });
toggleTop();

if ($('#authors')) {
  project.authors.forEach(({ name, github, affiliation }, i) => {
    if (i === 4) add($('#authors'), 'span').className = 'break';
    const a = add($('#authors'), 'a', name);
    a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.href = github ? (github.startsWith('https://') ? github : 'https://github.com/' + github.replace(/^@/, '')) :
      'https://github.com/search?type=users&q=' + encodeURIComponent(name);
    a.title = github ? name + ' on GitHub' : 'Search GitHub for ' + name;
    a.setAttribute('aria-label', a.title);
    add(a, 'sup', affiliation);
  });
}
if ($('#resources') && project.paper) add($('#resources'), 'a', 'Paper ↗').href = project.paper;

function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [], field = '', inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else field += ch;
    } else {
      if (ch === '"') inQuotes = true;
      else if (ch === ',') { row.push(field); field = ''; }
      else if (ch === '\r' && text[i + 1] === '\n') { row.push(field); rows.push(row); row = []; field = ''; i++; }
      else if (ch === '\n' || ch === '\r') { row.push(field); rows.push(row); row = []; field = ''; }
      else field += ch;
    }
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.length > 1 || (r.length === 1 && r[0] !== ''));
}

const strategies = ['CoT', 'Few-shot', 'One-shot', 'Zero-shot'];
const columns = ['Model', 'Strategy', 'BLEU', 'ROUGE-1', 'ROUGE-L', 'chrF', 'BERTScore F1', 'Cosine', 'Spearman ρ'];

function mountScoreTable(id, group) {
  const root = $('#' + id + ' .results');
  if (!root || !group) return;
  root.replaceChildren();
  const bar = add(root, 'div'); bar.className = 'controls';
  const label = add(bar, 'label', 'Prompt ');
  const filter = add(label, 'select');
  for (const option of ['All strategies', ...strategies]) add(filter, 'option', option);
  const frame = add(root, 'div'); frame.className = 'scroll'; frame.tabIndex = 0;
  function show() {
    frame.replaceChildren();
    const table = add(frame, 'table');
    table.setAttribute('aria-label', $('#' + id + ' h2').textContent + ' — ' + filter.value);
    const head = add(add(table, 'thead'), 'tr');
    for (const title of columns) add(head, 'th', title).scope = 'col';
    const index = filter.selectedIndex - 1;
    const max = rows => rows[0].map((_, i) => Math.max(...rows.map(row => row[i])));
    for (const [name, rows] of Object.entries(group)) {
      const body = add(table, 'tbody');
      const best = index < 0 ? max(rows) : max(Object.values(group).map(set => set[index]));
      rows.forEach((row, i) => {
        if (index >= 0 && index !== i) return;
        const tr = add(body, 'tr');
        if (!i || index >= 0) {
          const th = add(tr, 'th', name); th.scope = 'rowgroup'; th.rowSpan = index < 0 ? 4 : 1;
        }
        add(tr, 'td', strategies[i]);
        row.forEach((num, j) => {
          const td = add(tr, 'td', num.toFixed(2));
          if (num === best[j]) td.className = 'best';
        });
      });
    }
  }
  filter.onchange = show; show();
}

for (const [id, group] of Object.entries(scores)) {
  mountScoreTable(id, group);
}

if ($('#variation .results')) {
  const strategyMap = { cot: 0, few_shot: 1, one_shot: 2, zero_shot: 3 };
  fetch('gemma-3-4b-it-lora_variation_scoresV3.csv')
    .then(r => { if (!r.ok) throw new Error(); return r.text(); })
    .then(text => {
      const rows = parseCSV(text).slice(1);
      const ordered = [[], [], [], []];
      for (const cols of rows) {
        const idx = strategyMap[cols[0].trim().toLowerCase()];
        if (idx === undefined) continue;
        ordered[idx] = cols.slice(1, 8).map(v => Number(v) * 100);
      }
      if (ordered.every(r => r.length === 7)) {
        mountScoreTable('variation', { 'Gemma-3-4B-IT (LoRA)': ordered });
      }
    })
    .catch(() => {});
}

function normalizeRagCsv(text, sourceFile) {
  const table = parseCSV(text);
  if (table.length < 2) return [];
  const headers = table[0].map(h => h.replace(/^\uFEFF/, '').trim());
  return table.slice(1).map((cols, idx) => {
    const rec = { _num: idx + 1, _source: sourceFile || '' };
    headers.forEach((h, i) => { rec[h] = (cols[i] || '').trim(); });
    rec._crop = rec.crop || rec.crop_detected || '';

    const cands = [];
    if (rec.candidates) {
      for (const m of rec.candidates.matchAll(/\['([^']+)'\s*,\s*([0-9.]+)\]/g)) {
        cands.push({ id: m[1], score: Number(m[2]) });
      }
    } else if (rec['candidates(id:score)']) {
      for (const item of rec['candidates(id:score)'].split(';')) {
        const part = item.trim();
        const cut = part.lastIndexOf(':');
        if (cut > 0) cands.push({ id: part.slice(0, cut).trim(), score: Number(part.slice(cut + 1).trim()) });
      }
    }
    rec._candidates = cands;

    const used = [];
    if (rec.used) {
      for (const m of rec.used.matchAll(/'([^']+)'/g)) used.push(m[1]);
    } else if (rec.sources_used) {
      for (const item of rec.sources_used.split(';')) {
        const s = item.trim();
        if (s) used.push(s);
      }
    }
    rec._used = used;
    rec._seconds = Number(rec.seconds) || 0;
    return rec;
  });
}

function mountRagLogs(root, allRecords, options = {}) {
  root.replaceChildren();
  const showTabs = options.files && options.files.length > 1;
  let activeFile = 'all';

  let tabsBar;
  if (showTabs) {
    tabsBar = add(root, 'div');
    tabsBar.className = 'run-tabs';
    tabsBar.setAttribute('role', 'tablist');
  }

  const stats = add(root, 'div'); stats.className = 'dataset-stats rag-stats';
  const bar = add(root, 'div'); bar.className = 'controls rag-controls';
  const filterWrap = add(bar, 'label', 'Action ');
  const actionSel = add(filterWrap, 'select');

  const search = add(bar, 'input');
  search.type = 'search';
  search.className = 'rag-search';
  search.placeholder = 'Search query, crop, or source ID…';
  search.setAttribute('aria-label', 'Filter RAG logs');

  const countEl = add(bar, 'span');
  countEl.className = 'rag-count';
  const list = add(root, 'div'); list.className = 'log-list';

  function getScoped() {
    return activeFile === 'all' ? allRecords : allRecords.filter(r => r._source === activeFile);
  }

  function refreshStatsAndActions() {
    const scoped = getScoped();
    stats.replaceChildren();
    const dbCount = scoped.filter(r => !r.action.startsWith('web')).length;
    const webCount = scoped.filter(r => r.action.startsWith('web')).length;
    const avgSec = scoped.length ? scoped.reduce((s, r) => s + r._seconds, 0) / scoped.length : 0;
    for (const [label, val] of [
      ['Total Logs', String(scoped.length)],
      ['Knowledge DB', String(dbCount)],
      ['Web / Fresh', String(webCount)],
      ['Avg Latency', avgSec.toFixed(1) + 's']
    ]) {
      const box = add(stats, 'div');
      add(box, 'span', label);
      add(box, 'strong', val);
    }

    const prevAct = actionSel.value;
    actionSel.replaceChildren();
    const actions = ['All actions', ...new Set(scoped.map(r => r.action).filter(Boolean))];
    for (const act of actions) add(actionSel, 'option', act);
    if (actions.includes(prevAct)) actionSel.value = prevAct;
  }

  function renderLogs() {
    const scoped = getScoped();
    list.replaceChildren();
    const actVal = actionSel.selectedIndex === 0 ? '' : actionSel.value;
    const q = search.value.trim().toLowerCase();
    const filtered = scoped.filter(r => {
      if (actVal && r.action !== actVal) return false;
      if (!q) return true;
      return [r.question, r.answer, r._crop, r.action, r._source, r.candidates, r['candidates(id:score)'], r.used, r.sources_used]
        .some(v => (v || '').toLowerCase().includes(q));
    });
    countEl.textContent = 'Showing ' + filtered.length + ' of ' + scoped.length + ' records';
    if (!filtered.length) {
      const empty = add(list, 'div', 'No matching RAG log records found.');
      empty.className = 'rag-empty';
      return;
    }
    filtered.forEach(r => {
      const card = add(list, 'article'); card.className = 'log-card';
      const head = add(card, 'div'); head.className = 'log-head';
      const left = add(head, 'div'); left.className = 'log-badges';
      add(left, 'span', 'LOG ' + String(r._num).padStart(2, '0')).className = 'log-id';
      if (showTabs && activeFile === 'all' && r._label) {
        add(left, 'span', r._label).className = 'badge badge-file';
      }
      const actBadge = add(left, 'span', r.action);
      actBadge.className = 'badge badge-' + (r.action.startsWith('web') ? 'web' : r.action);
      const isComplete = r.complete === 'True';
      const compBadge = add(left, 'span', isComplete ? 'complete' : 'incomplete');
      compBadge.className = 'badge ' + (isComplete ? 'badge-complete' : 'badge-incomplete');
      if (r._crop) add(left, 'span', r._crop).className = 'badge';
      if (r.fresh === 'True') add(left, 'span', 'fresh').className = 'badge badge-fresh';
      if (r.low_confidence === 'True') add(left, 'span', 'low confidence').className = 'badge badge-warn';

      add(head, 'span', r._seconds.toFixed(2) + 's').className = 'log-time';

      const body = add(card, 'div'); body.className = 'log-body';
      const qRow = add(body, 'div'); qRow.className = 'log-row';
      add(qRow, 'div', 'Query').className = 'log-key';
      const qVal = add(qRow, 'div', r.question); qVal.className = 'log-val log-query'; qVal.lang = 'bn';

      const aRow = add(body, 'div'); aRow.className = 'log-row';
      add(aRow, 'div', 'Response').className = 'log-key';
      const aWrap = add(aRow, 'div'); aWrap.className = 'log-val';
      const aVal = add(aWrap, 'div', r.answer); aVal.className = 'log-answer'; aVal.lang = 'bn';
      if (r.answer.length > 260) {
        aVal.classList.add('clamped');
        const more = add(aWrap, 'button', 'Show full response');
        more.type = 'button';
        more.className = 'log-toggle';
        more.setAttribute('aria-expanded', 'false');
        more.onclick = () => {
          const collapsed = aVal.classList.toggle('clamped');
          more.textContent = collapsed ? 'Show full response' : 'Show less';
          more.setAttribute('aria-expanded', String(!collapsed));
        };
      }

      const foot = add(card, 'div'); foot.className = 'log-foot';
      if (r._candidates.length) {
        const cRow = add(foot, 'div'); cRow.className = 'log-trace';
        add(cRow, 'span', 'Candidates').className = 'trace-key';
        const chips = add(cRow, 'div'); chips.className = 'log-chips';
        r._candidates.forEach(c => {
          const chip = add(chips, 'span', c.id + ' (' + c.score.toFixed(3) + ')');
          chip.className = 'chip' + (r._used.includes(c.id) ? ' chip-used' : '');
        });
      }
      if (r._used.length) {
        const uRow = add(foot, 'div'); uRow.className = 'log-trace';
        add(uRow, 'span', 'Used').className = 'trace-key';
        const chips = add(uRow, 'div'); chips.className = 'log-chips';
        r._used.forEach(src => {
          if (src.startsWith('http://') || src.startsWith('https://')) {
            let label = src;
            try {
              const u = new URL(src);
              label = u.hostname + decodeURIComponent(u.pathname).slice(0, 36) + (u.pathname.length > 36 ? '…' : '');
            } catch {}
            const link = add(chips, 'a', label + ' ↗');
            link.href = src; link.target = '_blank'; link.rel = 'noopener noreferrer';
            link.title = decodeURI(src);
            link.className = 'chip chip-link';
          } else {
            add(chips, 'span', src).className = 'chip chip-used';
          }
        });
      }
    });
  }

  if (showTabs) {
    const counts = { all: allRecords.length };
    options.files.forEach(f => { counts[f.name] = allRecords.filter(r => r._source === f.name).length; });
    const tabDefs = [['all', 'All Runs (' + counts.all + ')'], ...options.files.map(f => [f.name, f.label + ' (' + counts[f.name] + ')'])];
    const buttons = tabDefs.map(([key, label]) => {
      const btn = add(tabsBar, 'button', label);
      btn.type = 'button';
      btn.className = 'run-tab' + (key === activeFile ? ' active' : '');
      btn.setAttribute('role', 'tab');
      btn.setAttribute('aria-selected', String(key === activeFile));
      btn.onclick = () => {
        activeFile = key;
        buttons.forEach((b, i) => {
          const on = tabDefs[i][0] === activeFile;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', String(on));
        });
        refreshStatsAndActions();
        renderLogs();
      };
      return btn;
    });
  }

  actionSel.onchange = renderLogs;
  search.oninput = renderLogs;
  refreshStatsAndActions();
  renderLogs();
}

if ($('#rag-summary')) {
  const sumRoot = $('#rag-summary');
  fetch('test_results.csv')
    .then(r => { if (!r.ok) throw new Error(); return r.text(); })
    .then(text => {
      const records = normalizeRagCsv(text);
      if (!records.length) return;
      sumRoot.replaceChildren();
      const dbCount = records.filter(r => !r.action.startsWith('web')).length;
      const webCount = records.filter(r => r.action.startsWith('web')).length;
      const avgSec = records.reduce((s, r) => s + r._seconds, 0) / records.length;
      for (const [label, val] of [
        ['Total Logs', String(records.length)],
        ['Knowledge DB', String(dbCount)],
        ['Web / Fresh', String(webCount)],
        ['Avg Latency', avgSec.toFixed(1) + 's']
      ]) {
        const box = add(sumRoot, 'div');
        add(box, 'span', label);
        add(box, 'strong', val);
      }
    })
    .catch(() => {});
}

if ($('#rag-logs')) {
  const ragRoot = $('#rag-logs');
  fetch('test_results.csv')
    .then(r => { if (!r.ok) throw new Error(); return r.text(); })
    .then(text => {
      const records = normalizeRagCsv(text);
      if (records.length) mountRagLogs(ragRoot, records);
    })
    .catch(() => {
      const msg = add(ragRoot, 'div', 'Unable to load RAG pipeline logs. Please open via a local or hosted HTTP server (e.g. localhost:5500 or GitHub Pages).');
      msg.className = 'rag-empty';
    });
}

if ($('#rag-dashboard')) {
  const dashRoot = $('#rag-dashboard');
  const runs = [
    { name: 'test_results-prev.csv', label: 'Previous Run' },
    { name: 'test_results2.csv', label: 'Run 2' },
    { name: 'test_results_v.csv', label: 'Variation Run' }
  ];
  Promise.allSettled(
    runs.map(run =>
      fetch(encodeURI('RAG Results/' + run.name))
        .then(r => { if (!r.ok) throw new Error(run.name); return r.text(); })
        .then(text => ({
          run,
          rows: normalizeRagCsv(text, run.name).map(r => ({ ...r, _label: run.label }))
        }))
    )
  )
    .then(results => {
      const loaded = results.filter(r => r.status === 'fulfilled' && r.value.rows.length).map(r => r.value);
      const loadedFiles = loaded.map(x => x.run);
      const combined = loaded.flatMap(x => x.rows);
      if (combined.length) {
        mountRagLogs(dashRoot, combined, { files: loadedFiles });
      } else {
        const msg = add(dashRoot, 'div', 'Unable to load RAG run logs. Please open via a local or hosted HTTP server (e.g. localhost:5500 or GitHub Pages).');
        msg.className = 'rag-empty';
      }
    });
}

if ($('.dataset-table')) {
  function renderDatasetTable(rows) {
    const body = $('.dataset-table tbody');
    if (!body || !rows.length) return;
    body.replaceChildren();
    const half = Math.ceil(rows.length / 2);
    for (let i = 0; i < half; i++) {
      const tr = add(body, 'tr');
      const left = rows[i], right = rows[i + half];
      add(tr, 'td', left[0]);
      add(tr, 'td', Number(left[1]).toLocaleString('en-US'));
      add(tr, 'td', right ? right[0] : '');
      add(tr, 'td', right ? Number(right[1]).toLocaleString('en-US') : '');
    }
  }
  fetch('dataset.csv')
    .then(r => { if (!r.ok) throw new Error(); return r.text(); })
    .then(text => {
      const rows = text.trim().split(/\r?\n/).slice(1).map(line => {
        const idx = line.lastIndexOf(',');
        return [line.slice(0, idx).trim(), Number(line.slice(idx + 1).trim())];
      }).filter(([cat, count]) => cat && !Number.isNaN(count));
      if (rows.length) renderDatasetTable(rows);
    })
    .catch(() => {});
}

const slider = $('.slider');
if (slider && project.samples.length) {
  const track = slider.querySelector('.slide-track');
  const dotsWrap = slider.querySelector('.slide-dots');
  const slides = project.samples.map((src, i) => {
    const img = add(track, 'img');
    img.src = encodeURI(src);
    img.alt = 'Dataset Sample 0' + (i + 1);
    img.loading = i ? 'lazy' : 'eager';
    return img;
  });
  const dots = slides.map((_, i) => {
    const dot = add(dotsWrap, 'button');
    dot.type = 'button';
    dot.setAttribute('aria-label', 'Show sample ' + (i + 1));
    dot.onclick = () => { go(i); start(); };
    return dot;
  });
  let current = 0, timer, startX = 0;
  function go(index) {
    current = (index + slides.length) % slides.length;
    track.style.transform = 'translateX(-' + (current * 100) + '%)';
    dots.forEach((d, i) => d.classList.toggle('active', i === current));
  }
  function stop() { clearInterval(timer); }
  function start() { stop(); timer = setInterval(() => go(current + 1), 3000); }
  slider.querySelector('.prev').onclick = () => { go(current - 1); start(); };
  slider.querySelector('.next').onclick = () => { go(current + 1); start(); };
  slider.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft') { go(current - 1); start(); }
    if (e.key === 'ArrowRight') { go(current + 1); start(); }
  });
  slider.addEventListener('mouseenter', stop);
  slider.addEventListener('mouseleave', start);
  slider.addEventListener('touchstart', e => { startX = e.changedTouches[0].screenX; stop(); }, { passive: true });
  slider.addEventListener('touchend', e => {
    const diff = e.changedTouches[0].screenX - startX;
    if (Math.abs(diff) > 40) go(current + (diff < 0 ? 1 : -1));
    start();
  }, { passive: true });
  go(0);
  start();
}

if (project.video && $('#player')) {
  const player = $('#player'); player.replaceChildren();
  const match = project.video.match(/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/);
  if (match) {
    const frame = add(player, 'iframe'); frame.title = 'LM4Krishi project video';
    frame.allowFullscreen = true; frame.loading = 'lazy'; frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = 'https://www.youtube-nocookie.com/embed/' + match[1] + '?rel=0&iv_load_policy=3&playsinline=1';
  } else {
    const video = add(player, 'video'); video.controls = true; video.preload = 'metadata'; video.src = project.video;
  }
}

if ($('#copy')) {
  $('#copy').onclick = async function () {
    try { await navigator.clipboard.writeText($('code').textContent); this.textContent = 'Copied!' }
    catch {
      const selection = getSelection(); selection.selectAllChildren($('code'));
      this.textContent = document.execCommand('copy') ? 'Copied!' : 'Select and copy';
    }
    setTimeout(() => this.textContent = 'Copy BibTeX', 2000);
  };
}
