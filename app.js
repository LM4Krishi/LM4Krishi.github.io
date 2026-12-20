const $ = s => document.querySelector(s);
function add(parent, tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  parent.append(el);
  return el;
}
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
for (const [label, url] of [['Paper', project.paper], ['Code', project.code], ['Full dataset', project.dataset]]) {
  if (url) add($('#resources'), 'a', label + ' ↗').href = url;
}
const strategies = ['CoT', 'Few-shot', 'One-shot', 'Zero-shot'];
const columns = ['Model', 'Strategy', 'BLEU', 'ROUGE-1', 'ROUGE-L', 'chrF', 'BERTScore F1', 'Cosine', 'Spearman ρ'];
for (const [id, group] of Object.entries(scores)) {
  const root = $('#' + id + ' .results');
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
        const strategy = add(tr, 'td', strategies[i]);
        row.forEach((num, j) => {
          const td = add(tr, 'td', num.toFixed(2));
          if (num === best[j]) td.className = 'best';
        });
      });
    }
  }
  filter.onchange = show; show();
}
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
  function start() { stop(); timer = setInterval(() => go(current + 1), 5000); }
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
if (project.video) {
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
$('#copy').onclick = async function () {
  try { await navigator.clipboard.writeText($('code').textContent); this.textContent = 'Copied!' }
  catch {
    const selection = getSelection(); selection.selectAllChildren($('code'));
    this.textContent = document.execCommand('copy') ? 'Copied!' : 'Select and copy';
  }
  setTimeout(() => this.textContent = 'Copy BibTeX', 2000);
};
