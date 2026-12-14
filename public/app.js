const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Same tags as src/html.js. Stored policy text can be HTML; the screen shows the formatted result.
const POLICY_TAGS = new Set(['p', 'br', 'div', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'u', 'a', 'blockquote', 'span']);
const FONT_SIZES = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24', '28', '32'];
const FONT_SIZE_RE = /font-size\s*:\s*(8|9|10|11|12|14|16|18|20|24|28|32)px/i;
const ALIGNS = ['left', 'center', 'right', 'justify'];
const ALIGN_TAGS = ['p', 'div', 'h1', 'h2', 'h3', 'li', 'blockquote'];
function alignInStyle(style) {
  const match = /text-align\s*:\s*(left|center|right|justify)/i.exec(style || '');
  return match ? match[1].toLowerCase() : '';
}
function looksLikeHtml(s) { return /<\/?[a-z][a-z0-9]*\b/i.test(String(s ?? '')); }
function preservedSpaces(run) { return '\u00A0'.repeat(run.length); }
function appendPreservedText(text, to) {
  const normalized = String(text).replace(/\u00a0/g, ' ').replace(/\t/g, '    ').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  normalized.split('\n').forEach((line, i) => {
    if (i > 0) to.appendChild(document.createElement('br'));
    if (!line) return;
    to.appendChild(document.createTextNode(line.replace(/^ +| +$| {2,}/g, preservedSpaces)));
  });
}
function isSourceGap(node) {
  const text = node.textContent || '';
  if (text.replace(/[\s\u00a0]/g, '')) return false;
  const tag = (node.parentNode?.tagName || '').toLowerCase();
  if (!['body', 'div', 'ul', 'ol', 'html', 'blockquote'].includes(tag)) return false;
  return [...node.parentNode.childNodes].some((n) => n.nodeType === Node.ELEMENT_NODE);
}
function plainTextToHtml(text) {
  return String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').map((line, i) => {
    const piece = line ? esc(line.replace(/\t/g, '    ')).replace(/^ +| +$| {2,}/g, (run) => '&nbsp;'.repeat(run.length)) : '';
    return i ? `<br>${piece}` : piece;
  }).join('');
}
function sanitizePolicyHtml(input) {
  const src = new DOMParser().parseFromString(String(input ?? ''), 'text/html');
  const out = document.createElement('div');
  const appendClean = (from, to) => {
    [...from.childNodes].forEach((node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!isSourceGap(node)) appendPreservedText(node.textContent, to);
        return;
      }
      if (node.nodeType !== Node.ELEMENT_NODE) return;
      let tag = node.tagName.toLowerCase();
      if (tag === 'span') {
        const style = (node.getAttribute('style') || '').toLowerCase();
        const size = FONT_SIZE_RE.exec(style);
        if (/font-weight\s*:\s*(bold|[6-9]00)/.test(style)) tag = 'strong';
        else if (/font-style\s*:\s*italic/.test(style)) tag = 'em';
        else if (/text-decoration\s*:[^;]*underline/.test(style)) tag = 'u';
        else if (size) {
          const sized = document.createElement('span');
          sized.setAttribute('style', `font-size:${size[1]}px`);
          appendClean(node, sized);
          to.appendChild(sized);
          return;
        } else { appendClean(node, to); return; }
      }
      if (tag === 'script' || tag === 'style' || tag === 'iframe' || tag === 'object' || tag === 'embed' || tag === 'noscript') return;
      if (!POLICY_TAGS.has(tag)) { appendClean(node, to); return; }
      const el = document.createElement(tag);
      if (tag === 'a') {
        const href = (node.getAttribute('href') || '').trim();
        if (/^(https?:\/\/|mailto:)/i.test(href) && !/[\s"'<>`]/.test(href)) el.setAttribute('href', href);
      }
      if (ALIGN_TAGS.includes(tag)) {
        const align = alignInStyle(node.getAttribute('style')) || String(node.getAttribute('align') || '').toLowerCase();
        if (ALIGNS.includes(align) && align !== 'left') el.style.textAlign = align;
      }
      appendClean(node, el);
      if (tag === 'div' && !el.textContent && !el.querySelector('br')) return;
      if (['p', 'h1', 'h2', 'h3', 'li', 'blockquote'].includes(tag) && !el.textContent && !el.querySelector('br')) el.appendChild(document.createElement('br'));
      to.appendChild(el);
    });
  };
  appendClean(src.body, out);
  return out.innerHTML.trim();
}
function renderRich(el, body) {
  const value = String(body ?? '');
  if (looksLikeHtml(value)) { el.classList.add('rich'); el.innerHTML = sanitizePolicyHtml(value); }
  else { el.classList.remove('rich'); el.textContent = value; }
}
function richIcon(paths) {
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
}
function richButtons() {
  const items = [
    ['bold', 'Bold', '<path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/><path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z"/>'],
    ['italic', 'Italic', '<line x1="19" x2="10" y1="4" y2="4"/><line x1="14" x2="5" y1="20" y2="20"/><line x1="15" x2="9" y1="4" y2="20"/>'],
    ['h2', 'Heading', '<path d="M4 12h8"/><path d="M4 18V6"/><path d="M12 18V6"/><path d="M21 18h-4c0-4 4-3 4-6 0-1.5-2-2.5-4-1"/>'],
    ['ul', 'List', '<line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/>'],
    ['ol', 'Numbered', '<line x1="10" x2="21" y1="6" y2="6"/><line x1="10" x2="21" y1="12" y2="12"/><line x1="10" x2="21" y1="18" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/>']
  ];
  const alignIcons = {
    left: '<line x1="21" x2="3" y1="6" y2="6"/><line x1="15" x2="3" y1="12" y2="12"/><line x1="17" x2="3" y1="18" y2="18"/>',
    center: '<line x1="21" x2="3" y1="6" y2="6"/><line x1="17" x2="7" y1="12" y2="12"/><line x1="19" x2="5" y1="18" y2="18"/>',
    right: '<line x1="21" x2="3" y1="6" y2="6"/><line x1="21" x2="9" y1="12" y2="12"/><line x1="21" x2="7" y1="18" y2="18"/>',
    justify: '<line x1="3" x2="21" y1="6" y2="6"/><line x1="3" x2="21" y1="12" y2="12"/><line x1="3" x2="21" y1="18" y2="18"/>'
  };
  const alignNames = { left: 'Align left', center: 'Align center', right: 'Align right', justify: 'Justify' };
  const chevron = '<svg class="chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  const alignMenu = `<div class="align-menu" data-align><button type="button" data-align-current title="Text alignment" aria-label="Text alignment" aria-haspopup="listbox" aria-expanded="false"><span data-align-icon>${richIcon(alignIcons.left)}</span>${chevron}</button><div class="align-options" role="listbox" hidden>${ALIGNS.map((align) => `<button type="button" role="option" data-align-value="${align}" title="${alignNames[align]}" aria-label="${alignNames[align]}">${richIcon(alignIcons[align])}</button>`).join('')}</div></div>`;
  const sizeSelect = `<select data-size title="Text size" aria-label="Text size">${FONT_SIZES.map((px) => `<option value="${px}"${px === '16' ? ' selected' : ''}>${px}</option>`).join('')}</select>`;
  return items.map(([cmd, label, paths]) => `<button type="button" data-cmd="${cmd}" title="${label}" aria-label="${label}">${richIcon(paths)}</button>`).join('') + alignMenu + sizeSelect;
}
function selectionIn(area) {
  const sel = window.getSelection();
  if (!sel || !sel.rangeCount || !area.contains(sel.anchorNode)) return null;
  return sel.getRangeAt(0);
}
function insertHtmlAtSelection(area, html) {
  area.focus();
  const range = selectionIn(area);
  if (!range) { area.insertAdjacentHTML('beforeend', html); return; }
  range.deleteContents();
  const fragment = range.createContextualFragment(html);
  const last = fragment.lastChild;
  range.insertNode(fragment);
  if (!last) return;
  const after = document.createRange();
  after.setStartAfter(last);
  after.collapse(true);
  const sel = window.getSelection();
  sel.removeAllRanges();
  sel.addRange(after);
}
function closestTag(node, tags, root) {
  let current = node && node.nodeType === Node.ELEMENT_NODE ? node : node?.parentElement;
  while (current && current !== root) {
    if (tags.includes(current.tagName.toLowerCase())) return current;
    current = current.parentElement;
  }
  return null;
}
function wrapSelection(range, tag) {
  const el = document.createElement(tag);
  el.appendChild(range.collapsed ? document.createTextNode('\u200b') : range.extractContents());
  range.insertNode(el);
  const sel = window.getSelection();
  const next = document.createRange();
  next.selectNodeContents(el);
  next.collapse(false);
  sel.removeAllRanges();
  sel.addRange(next);
}
function unwrap(el) {
  const parent = el.parentNode;
  while (el.firstChild) parent.insertBefore(el.firstChild, el);
  parent.removeChild(el);
}
function replaceBlock(block, tag) {
  const next = document.createElement(tag);
  if (block.style.textAlign) next.style.textAlign = block.style.textAlign;
  while (block.firstChild) next.appendChild(block.firstChild);
  block.replaceWith(next);
}
function nodeInRange(range, area) {
  const node = range.startContainer;
  if (node !== area) return node;
  return node.childNodes[Math.min(range.startOffset, node.childNodes.length - 1)] || node;
}
function applyRichCommand(area, cmd) {
  area.focus();
  const range = selectionIn(area);
  if (!range) return;
  const here = nodeInRange(range, area);
  if (cmd === 'bold' || cmd === 'italic') {
    const tag = cmd === 'bold' ? 'strong' : 'em';
    const existing = closestTag(here, cmd === 'bold' ? ['strong', 'b'] : ['em', 'i'], area);
    if (existing) unwrap(existing);
    else wrapSelection(range, tag);
    return;
  }
  if (cmd === 'h2') {
    const block = closestTag(here, ['p', 'div', 'h1', 'h2', 'h3', 'blockquote'], area);
    if (!block) wrapSelection(range, 'h2');
    else if (block.tagName.toLowerCase() === 'h2') replaceBlock(block, 'p');
    else replaceBlock(block, 'h2');
    return;
  }
  if (cmd === 'ul' || cmd === 'ol') {
    const li = closestTag(here, ['li'], area);
    const list = li && li.parentElement;
    if (list && list.tagName.toLowerCase() === cmd) {
      const p = document.createElement('p');
      if (li.style.textAlign) p.style.textAlign = li.style.textAlign;
      while (li.firstChild) p.appendChild(li.firstChild);
      if (list.children.length === 1) list.replaceWith(p);
      else li.replaceWith(p);
      return;
    }
    if (list && (list.tagName === 'UL' || list.tagName === 'OL')) { replaceBlock(list, cmd); return; }
    const item = document.createElement('li');
    const block = closestTag(here, ['p', 'div', 'h1', 'h2', 'h3', 'blockquote'], area);
    const created = document.createElement(cmd);
    if (block) {
      if (block.style.textAlign) item.style.textAlign = block.style.textAlign;
      while (block.firstChild) item.appendChild(block.firstChild);
      created.appendChild(item);
      block.replaceWith(created);
    } else {
      item.appendChild(range.extractContents());
      if (!item.textContent) item.appendChild(document.createTextNode('\u200b'));
      created.appendChild(item);
      range.insertNode(created);
    }
  }
}
function sizedSpan(node, area) {
  const span = closestTag(node, ['span'], area);
  return span && FONT_SIZE_RE.test(span.getAttribute('style') || '') ? span : null;
}
function currentFontSize(area) {
  const range = selectionIn(area);
  const node = range ? nodeInRange(range, area) : area;
  const el = node.nodeType === Node.ELEMENT_NODE ? node : node.parentElement || area;
  const px = Math.round(parseFloat(getComputedStyle(el).fontSize)) || 16;
  if (FONT_SIZES.includes(String(px))) return String(px);
  return FONT_SIZES.reduce((best, size) => Math.abs(Number(size) - px) < Math.abs(Number(best) - px) ? size : best, '16');
}
function blockAlign(block) {
  const raw = (block?.style.textAlign || (block ? getComputedStyle(block).textAlign : '') || '').toLowerCase();
  if (raw === 'center' || raw === 'right' || raw === 'justify') return raw;
  if (raw === 'end') return 'right';
  return 'left';
}
function blocksForAlign(area, range) {
  const here = nodeInRange(range, area);
  const one = closestTag(here, ALIGN_TAGS, area);
  if (range.collapsed) return one ? [one] : [];
  const hits = [...area.querySelectorAll(ALIGN_TAGS.join(','))].filter((el) => {
    try { return range.intersectsNode(el); } catch { return false; }
  });
  const inner = hits.filter((el) => !hits.some((other) => other !== el && el.contains(other)));
  return inner.length ? inner : (one ? [one] : []);
}
function applyAlign(area, align, range) {
  if (!ALIGNS.includes(align) || !range || !area.contains(range.startContainer)) return false;
  const blocks = blocksForAlign(area, range);
  if (!blocks.length) {
    const el = document.createElement('div');
    if (align !== 'left') el.style.textAlign = align;
    el.appendChild(range.collapsed ? document.createTextNode('\u200b') : range.extractContents());
    if (!el.textContent) el.textContent = '\u200b';
    range.insertNode(el);
    return true;
  }
  blocks.forEach((block) => {
    if (align === 'left') block.style.removeProperty('text-align');
    else block.style.textAlign = align;
  });
  return true;
}
function formatAt(area) {
  const range = selectionIn(area);
  if (!range) return null;
  const here = nodeInRange(range, area);
  const align = blockAlign(closestTag(here, ALIGN_TAGS, area));
  return {
    bold: !!closestTag(here, ['strong', 'b'], area),
    italic: !!closestTag(here, ['em', 'i'], area),
    h2: !!closestTag(here, ['h1', 'h2', 'h3'], area),
    ul: !!closestTag(here, ['ul'], area),
    ol: !!closestTag(here, ['ol'], area),
    align,
    size: currentFontSize(area)
  };
}
function clearNestedSizes(root) {
  [...root.querySelectorAll('span')].filter((span) => FONT_SIZE_RE.test(span.getAttribute('style') || '')).forEach(unwrap);
}
function selectInside(el) {
  const sel = window.getSelection();
  const next = document.createRange();
  next.selectNodeContents(el);
  sel.removeAllRanges();
  sel.addRange(next);
}
function applyFontSize(area, px, range) {
  px = String(px);
  if (!FONT_SIZES.includes(px) || !range || !area.contains(range.startContainer)) return false;
  if (range.collapsed) {
    const here = nodeInRange(range, area);
    const existing = sizedSpan(here, area);
    if (existing) { existing.style.fontSize = `${px}px`; selectInside(existing); return true; }
    const block = closestTag(here, ['p', 'div', 'li', 'h1', 'h2', 'h3', 'blockquote'], area);
    const wrap = document.createElement('span');
    wrap.style.fontSize = `${px}px`;
    if (block) {
      while (block.firstChild) wrap.appendChild(block.firstChild);
      block.appendChild(wrap);
    } else {
      wrap.textContent = '\u200b';
      range.insertNode(wrap);
    }
    selectInside(wrap);
    return true;
  }
  const span = document.createElement('span');
  span.style.fontSize = `${px}px`;
  span.appendChild(range.extractContents());
  clearNestedSizes(span);
  if (!span.textContent) span.textContent = '\u200b';
  range.insertNode(span);
  selectInside(span);
  return true;
}
function bindRichArea(area) {
  area.addEventListener('paste', (e) => {
    const cd = e.clipboardData;
    if (!cd) return;
    e.preventDefault();
    const html = cd.getData('text/html');
    const text = cd.getData('text/plain');
    const fromHtml = html ? sanitizePolicyHtml(html) : '';
    const clean = fromHtml || (text ? plainTextToHtml(text) : '');
    if (clean) insertHtmlAtSelection(area, clean);
  });
}
function bindRichBar(bar, area) {
  let saved = null;
  let picking = false;
  const remember = () => {
    const range = selectionIn(area);
    if (range) saved = range.cloneRange();
  };
  document.addEventListener('mousedown', (e) => { if (bar.contains(e.target)) remember(); }, true);
  const size = bar.querySelector('[data-size]');
  const align = bar.querySelector('[data-align]');
  const showFormat = () => {
    if (picking) return;
    const state = formatAt(area);
    bar.querySelectorAll('[data-cmd]').forEach((btn) => {
      const on = !!state && state[btn.dataset.cmd];
      btn.classList.toggle('active', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    if (!state) return;
    remember();
    if (size) size.value = state.size;
    if (align) {
      const icon = align.querySelector(`[data-align-value="${state.align}"] svg`);
      const slot = align.querySelector('[data-align-icon]');
      if (icon && slot) slot.replaceChildren(icon.cloneNode(true));
      align.querySelectorAll('[data-align-value]').forEach((btn) => {
        const on = btn.dataset.alignValue === state.align;
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
  };
  bar.querySelectorAll('[data-cmd]').forEach((btn) => {
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => { applyRichCommand(area, btn.dataset.cmd); showFormat(); });
  });
  area.addEventListener('mouseup', showFormat);
  area.addEventListener('keyup', showFormat);
  document.addEventListener('selectionchange', showFormat);
  const bindMenu = (menu, apply) => {
    if (!menu) return;
    menu.addEventListener('mousedown', () => { picking = true; remember(); }, true);
    menu.addEventListener('change', () => {
      const chosen = menu.value;
      const range = saved ? saved.cloneRange() : selectionIn(area);
      apply(chosen, range);
      menu.value = chosen;
      picking = false;
      showFormat();
    });
    menu.addEventListener('blur', () => { picking = false; });
  };
  bindMenu(size, (chosen, range) => applyFontSize(area, chosen, range));
  if (!align) return;
  const current = align.querySelector('[data-align-current]');
  const options = align.querySelector('.align-options');
  const closeAlign = () => {
    if (!options || options.hidden) return;
    options.hidden = true;
    current.setAttribute('aria-expanded', 'false');
    picking = false;
  };
  current.addEventListener('mousedown', (e) => {
    e.preventDefault();
    remember();
    const open = options.hidden;
    options.hidden = !open;
    current.setAttribute('aria-expanded', open ? 'true' : 'false');
    picking = open;
  });
  align.querySelectorAll('[data-align-value]').forEach((btn) => {
    btn.addEventListener('mousedown', (e) => e.preventDefault());
    btn.addEventListener('click', () => {
      const chosen = btn.dataset.alignValue;
      const range = saved ? saved.cloneRange() : selectionIn(area);
      applyAlign(area, chosen, range);
      options.hidden = true;
      current.setAttribute('aria-expanded', 'false');
      picking = false;
      showFormat();
    });
  });
  document.addEventListener('mousedown', (e) => { if (!align.contains(e.target)) closeAlign(); }, true);
}
const money = (cents) => `$${(cents / 100).toLocaleString()}`;
const when = (d) => (d ? new Date(d).toLocaleString() : 'never');
const label = (s) => String(s || '').replace(/_/g, ' ');
async function api(url, opts = {}) {
  const res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', ...opts,
    body: opts.body && typeof opts.body !== 'string' ? JSON.stringify(opts.body) : opts.body });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(data.error || `Request failed (${res.status})`), { status: res.status });
  return data;
}
function show(el, text, kind = '') { el.className = `notice ${kind}`; el.textContent = text; }

let ME = null, ORG = null, STATUS = {};
const isAdmin = () => ME?.role === 'admin';
const isEditor = () => ['admin', 'compliance_officer'].includes(ME?.role);
const isReviewer = () => ['admin', 'clinician_reviewer'].includes(ME?.role);

// ---------- Boot ----------
async function boot() {
  STATUS = await api('/api/status').catch(() => ({}));
  const pills = [['AI', STATUS.ai], ['Database', STATUS.database], ['Storage', STATUS.storage], ['Stripe', STATUS.stripe]];
  $('#status').innerHTML = pills.map(([n, on]) => `<span class="pill ${on ? 'on' : ''}">${n} ${on ? (typeof on === 'string' ? esc(on) : 'on') : 'off'}</span>`).join('');
  try {
    const me = await api('/api/me');
    ME = me.user; ORG = me.organization;
    startApp();
  } catch {
    $('#auth').classList.remove('hidden');
    if (!STATUS.database) show($('#auth-msg'), 'The database is not connected yet. Connect the database to enable sign-in.', 'bad');
  }
}

// ---------- Auth ----------
let signup = false;
$('#auth-toggle').addEventListener('click', (e) => {
  e.preventDefault(); signup = !signup;
  $$('.signup-only').forEach((el) => el.classList.toggle('hidden', !signup));
  $('#auth-title').textContent = $('#auth-submit').textContent = signup ? 'Create account' : 'Sign in';
  $('#auth-toggle').textContent = signup ? 'Already have an account? Sign in' : 'New organization? Create an account';
});
$('#auth-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  try {
    await api(signup ? '/api/auth/signup' : '/api/auth/login', { method: 'POST', body: data });
    location.reload();
  } catch (err) { show($('#auth-msg'), err.message, 'bad'); }
});

function startApp() {
  $('#auth').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#who').innerHTML = `${esc(ME.full_name)} · ${esc(label(ME.role))} · ${esc(ORG.name)} <a href="#" id="logout">Sign out</a>`;
  $('#logout').addEventListener('click', async (e) => { e.preventDefault(); await api('/api/auth/logout', { method: 'POST' }); location.reload(); });
  $$('.admin-only').forEach((el) => el.classList.toggle('hidden', !isEditor()));
  $$('.admin-strict').forEach((el) => el.classList.toggle('hidden', !isAdmin()));
  $$('.editor-only').forEach((el) => el.classList.toggle('hidden', !isEditor()));
  if (!isAdmin()) $('[data-view="billing"]').classList.add('hidden');
  loadDashboard().catch((e) => { $('#reg-list').innerHTML = `<p class="muted">${esc(e.message)}</p>`; });
  loadPolicies().catch((e) => showPolicyError(e));
  loadLearn().catch((e) => { const el = $('#learn-msg'); if (el) show(el, e.message, 'bad'); });
  loadTemplates(); loadAgents(); loadIntegrations(); loadHomeCare().catch((e) => show($('#hc-msg'), e.message, 'bad'));
  loadGovernance().catch((e) => show($('#gov-msg'), e.message, 'bad'));
  if (isEditor()) { loadTeam(); loadAudit(); loadActivity(); initPayments(); loadPayments().catch((e) => show($('#pt-msg'), e.message, 'bad')); }
  if (isAdmin()) loadBilling();
  if (new URLSearchParams(location.search).get('billing') === 'done') {
    $('[data-view="billing"]').click();
    show($('#billing-msg'), 'Thank you. Your subscription is being activated; it appears here within a minute.', 'ok');
  }
}

$$('.tab').forEach((t) => t.addEventListener('click', () => {
  $$('.tab').forEach((x) => x.classList.toggle('active', x === t));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === t.dataset.view));
  if (t.dataset.view === 'policies') loadPolicies().catch((e) => showPolicyError(e));
  if (t.dataset.view === 'audit') loadAudit();
}));

// ---------- Dashboard & setup ----------
let REGS = [];
async function loadDashboard() {
  $('#setup-waiting').classList.add('hidden');
  if (!ORG.setup_complete && isAdmin()) {
    const opt = await api('/api/setup/options');
    $('#org-type').innerHTML = opt.orgTypes.map((t) => `<option value="${t.id}">${esc(t.label)}</option>`).join('');
    $('#org-state').innerHTML = opt.states.map((s) => `<option${s === 'GA' ? ' selected' : ''}>${s}</option>`).join('');
    $('#org-services').innerHTML = opt.services.map((s) => `<label class="check"><input type="checkbox" value="${s}"> ${esc(label(s))}</label>`).join('');
    $('#setup').classList.remove('hidden');
  } else {
    $('#setup').classList.add('hidden');
  }
  const c = await api('/api/compliance');
  REGS = c.regulations || [];
  $('#compliance').classList.remove('hidden');
  $('#score-num').textContent = c.score;
  $('#donut-num').textContent = `${c.score}%`;
  const circ = 2 * Math.PI * 48; $('#donut-fg').style.strokeDasharray = `${(c.score / 100) * circ} ${circ}`;
  $('#welcome-sub').textContent = [ORG.name, ORG.org_type ? label(ORG.org_type) : '', ORG.state || '', ORG.accreditor || ''].filter(Boolean).join(' · ');
  $('#level-bars').innerHTML = ['federal', 'state', 'accreditation'].map((lv) => {
    const rs = REGS.filter((r) => r.level === lv); if (!rs.length) return '';
    const pct = Math.round((rs.filter((r) => r.approved_policies).length / rs.length) * 100);
    return `<div class="bar-row"><span>${esc(label(lv))}</span><div class="bar"><i style="width:${pct}%"></i></div><b>${pct}%</b></div>`;
  }).join('');
  $('#stat-regs').textContent = c.total;
  $('#reg-list').innerHTML = REGS.length ? REGS.map((r) => `
    <div class="reg ${r.approved_policies ? 'ok' : ''}">
      <div><span class="tag lvl-${r.level}">${esc(r.level)}</span> <b>${esc(r.title)}</b> <span class="muted small">${esc(r.authority)}</span></div>
      <p class="small">${esc(r.summary)}</p>
      <p class="small muted">Policies needed: ${(r.required_policies || []).map(esc).join(', ')}</p>
      <span class="small ${r.approved_policies ? 'good' : 'warn'}">${r.approved_policies ? `${r.approved_policies} approved polic${r.approved_policies > 1 ? 'ies' : 'y'}` : 'No approved policy yet'}</span>
    </div>`).join('') : '<p class="muted">No requirements are mapped for this organization yet.</p>';
  loadScan().catch((e) => { $('#scan-updates').innerHTML = `<p class="muted small">${esc(e.message)}</p>`; });
  $('#new-policy-regs').innerHTML = REGS.map((r) => `<label class="check"><input type="checkbox" value="${r.id}"> ${esc(r.code)}</label>`).join('');
}
$('#setup-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  data.services = $$('#org-services input:checked').map((i) => i.value);
  const r = await api('/api/setup', { method: 'POST', body: data });
  alertless(`${r.regulationsMatched} requirements mapped.`);
  location.reload();
});
function alertless(msg) { console.log(msg); }

async function loadScan() {
  const { latest, updates } = await api('/api/scan/latest');
  const s = latest?.summary;
  $('#scan-time').textContent = latest ? `last run ${when(latest.ran_at)} · runs daily at 8:30 AM ET` : 'not run yet · runs daily at 8:30 AM ET';
  $('#scan-summary').innerHTML = s ? [
    ['New federal updates', s.new_regulatory_updates.length],
    ['Policies due for review (30 days)', s.policies_due_for_review.length],
    ['Reviews waiting 7+ days', s.reviews_waiting_over_7_days.length],
    ['Policies missing staff sign-offs', s.policies_missing_signoffs.length]
  ].map(([k, v]) => `<div class="stat"><b>${v}</b><small>${k}</small></div>`).join('') : '';
  $('#scan-updates').innerHTML = updates.length ? updates.map((u) => `
    <div class="fr"><span class="tag ${u.doc_type === 'Rule' ? 'lvl-federal' : ''}">${esc(u.doc_type || '')}</span>
      <div><a href="${esc(u.html_url)}" target="_blank" rel="noopener" title="${esc(u.title)}">${esc(u.title)}</a>
      <small>${esc((u.agencies || []).slice(-1).join(''))} · ${esc(String(u.publication_date || '').slice(0, 10))}${u.effective_on ? ` · effective ${esc(String(u.effective_on).slice(0, 10))}` : ''}</small></div></div>`).join('')
    : '<p class="muted small">No updates yet. Run the scan to pull the latest Federal Register rules.</p>';
}
$('#scan-run').addEventListener('click', async (e) => {
  e.target.disabled = true; e.target.textContent = 'Scanning...';
  try { await api('/api/scan/run', { method: 'POST' }); await loadScan(); } catch (err) { console.error(err); }
  e.target.disabled = false; e.target.textContent = 'Run scan now';
});

// ---------- Policies ----------
let POLICIES = [];
let selectedPolicyId = null;

function markSelectedPolicy() {
  $$('#policy-list .policy-item').forEach((b) => {
    const on = selectedPolicyId != null && String(b.dataset.id) === String(selectedPolicyId);
    b.classList.toggle('active', on);
    if (on) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  });
}

function closePolicy() {
  selectedPolicyId = null;
  markSelectedPolicy();
  const el = $('#policy-detail');
  if (!el) return;
  el.classList.add('hidden');
  el.innerHTML = '';
}

function hideNewPolicy() {
  const form = $('#new-policy');
  if (form) form.classList.add('hidden');
  const btn = $('#new-policy-btn');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function revealSelectedPolicy() {
  const list = $('#policy-list');
  if (!list || selectedPolicyId == null) return;
  const btn = [...list.querySelectorAll('.policy-item')].find((b) => String(b.dataset.id) === String(selectedPolicyId));
  if (!btn || btn.classList.contains('hidden')) return;
  const listRect = list.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  if (btnRect.top < listRect.top) list.scrollTop += btnRect.top - listRect.top;
  else if (btnRect.bottom > listRect.bottom) list.scrollTop += btnRect.bottom - listRect.bottom;
}

function showPolicyError(e) {
  const list = $('#policy-list');
  if (list) list.innerHTML = `<p class="muted">${esc(e.message)}</p>`;
}
async function loadPolicies() {
  const rows = await api('/api/policies');
  POLICIES = Array.isArray(rows) ? rows : [];
  const list = $('#policy-list');
  if (list) {
    list.innerHTML = POLICIES.length ? POLICIES.map((p) => `
    <button class="policy-item" data-id="${p.id}">
      <b>${esc(p.title)}</b>
      <span class="small muted">${esc(p.policy_number || '')} · v${p.current_version} · ${esc(p.domain || 'General')}</span>
      <span class="tag st-${p.status}">${esc(label(p.status))}</span>
      ${p.status === 'approved' ? `<span class="small muted">${p.acknowledgments}/${p.staff_count} staff signed</span>` : ''}
    </button>`).join('') : '<p class="muted">No policies yet.</p>';
    $$('#policy-list .policy-item').forEach((b) => b.addEventListener('click', () => {
      const detail = $('#policy-detail');
      if (String(selectedPolicyId) === String(b.dataset.id) && detail && !detail.classList.contains('hidden')) {
        closePolicy();
        return;
      }
      openPolicy(b.dataset.id);
    }));
    markSelectedPolicy();
    revealSelectedPolicy();
  }
  const counts = { draft: 0, in_review: 0, approved: 0, retired: 0 };
  POLICIES.forEach((p) => counts[p.status]++);
  const max = Math.max(1, ...Object.values(counts));
  const statPolicies = $('#stat-policies');
  const statReview = $('#stat-review');
  const pipeline = $('#pipeline');
  if (statPolicies) statPolicies.textContent = POLICIES.length;
  if (statReview) statReview.textContent = POLICIES.filter((p) => p.status === 'in_review').length;
  if (pipeline) pipeline.innerHTML = Object.entries(counts).map(([k, v]) => `<div class="bar-row"><span>${esc(label(k))}</span><div class="bar st-bar-${k}"><i style="width:${(v / max) * 100}%"></i></div><b>${v}</b></div>`).join('');
}

$('#new-policy-editor .wysiwyg-bar').innerHTML = richButtons();
bindRichBar($('#new-policy-editor'), $('#policy-instructions'));
bindRichArea($('#policy-instructions'));
$('#new-policy-btn').addEventListener('click', () => {
  const form = $('#new-policy');
  if (form.classList.contains('hidden')) {
    closePolicy();
    form.classList.remove('hidden');
    $('#new-policy-btn').setAttribute('aria-expanded', 'true');
    const pane = $('#policy-pane');
    if (pane) pane.scrollTop = 0;
    form.querySelector('[name="title"]')?.focus();
  } else hideNewPolicy();
});
$('#new-policy').addEventListener('submit', async (e) => {
  e.preventDefault();
  const generate = e.submitter?.dataset.generate === '1';
  const data = Object.fromEntries(new FormData(e.target));
  data.body = $('#policy-instructions').innerHTML;
  data.generate = generate;
  data.regulation_ids = $$('#new-policy-regs input:checked').map((i) => +i.value);
  const msg = $('#new-policy-msg');
  show(msg, generate ? 'F4 Intelligence is drafting the policy. This can take up to a minute...' : 'Saving...');
  $$('#new-policy button').forEach((b) => (b.disabled = true));
  try {
    const r = await api('/api/policies', { method: 'POST', body: data });
    show(msg, `Saved as draft version ${r.version}.${r.phi?.redactions ? ` ${r.phi.redactions} identifier(s) were masked.` : ''}`, 'ok');
    e.target.reset();
    $('#policy-instructions').innerHTML = '';
    await loadPolicies();
    openPolicy(r.id);
  } catch (err) { show(msg, err.message, 'bad'); }
  $$('#new-policy button').forEach((b) => (b.disabled = false));
});

async function openPolicy(id) {
  hideNewPolicy();
  selectedPolicyId = id;
  markSelectedPolicy();
  revealSelectedPolicy();
  const p = await api(`/api/policies/${id}`);
  const v = p.versions[0];
  const el = $('#policy-detail');
  el.classList.remove('hidden');
  el.innerHTML = `
    <div class="row-between"><h2>${esc(p.title)}</h2><span class="tag st-${p.status}">${esc(label(p.status))}</span></div>
    <p class="small muted">${esc(p.policy_number)} · Version ${p.current_version} · ${v?.source === 'ai' ? `AI draft (${esc(v.ai_model)})` : 'Written manually'}${p.next_review_date ? ` · Next review ${esc(p.next_review_date.slice(0, 10))}` : ''}</p>
    ${p.regulations.length ? `<p class="small">Supports: ${p.regulations.map((r) => `<span class="tag">${esc(r.code)}</span>`).join(' ')}</p>` : ''}
    <div class="btn-row">
      ${isEditor() && p.status === 'draft' ? '<button class="primary" data-act="submit">Send for clinician review</button>' : ''}
      ${isReviewer() && p.status === 'in_review' ? '<button class="primary" data-act="approve">Approve</button><button class="secondary" data-act="changes">Request changes</button>' : ''}
      ${p.status === 'approved' && !p.acknowledged ? '<button class="primary" data-act="ack">I have read and understand this policy</button>' : ''}
      ${p.status === 'approved' && p.acknowledged ? '<span class="good small">You signed this version.</span>' : ''}
      ${isEditor() ? '<button class="secondary" data-act="edit">Edit (new version)</button>' : ''}
    </div>
    <textarea id="review-comments" class="hidden" rows="3" placeholder="Reviewer comments"></textarea>
    <div id="policy-msg" class="notice hidden"></div>
    <div id="policy-tools" class="wysiwyg-bar hidden">${richButtons()}</div>
    <div class="output policy-rich" id="policy-body"></div>
    ${p.reviews.length ? `<h3>Review history</h3>${p.reviews.map((r) => `<p class="small"><b>${esc(label(r.decision))}</b> v${r.version} by ${esc(r.reviewer)}${r.credentials ? `, ${esc(r.credentials)}` : ''} on ${when(r.created_at)}${r.comments ? `: ${esc(r.comments)}` : ''}</p>`).join('')}` : ''}
    <h3>Versions</h3>${p.versions.map((x) => `<p class="small">v${x.version} · ${esc(x.source)} · ${esc(x.author || '')} · ${when(x.created_at)}</p>`).join('')}`;
  renderRich($('#policy-body', el), v?.body || '');
  el.scrollTop = 0;
  const pane = $('#policy-pane');
  if (pane) pane.scrollTop = 0;
  const msg = $('#policy-msg', el);
  $$('[data-act]', el).forEach((b) => b.addEventListener('click', async () => {
    try {
      const act = b.dataset.act;
      if (act === 'submit') await api(`/api/policies/${id}/submit`, { method: 'POST' });
      if (act === 'approve' || act === 'changes') {
        const box = $('#review-comments', el);
        if (act === 'changes' && box.classList.contains('hidden')) { box.classList.remove('hidden'); box.focus(); return show(msg, 'Add comments, then click Request changes again.'); }
        const r = await api(`/api/policies/${id}/review`, { method: 'POST', body: { decision: act === 'approve' ? 'approved' : 'changes_requested', comments: box.value } });
        if (r.archivedTo) show(msg, `Approved and archived to ${r.archivedTo}`, 'ok');
      }
      if (act === 'ack') await api(`/api/policies/${id}/acknowledge`, { method: 'POST' });
      if (act === 'edit') {
        const body = $('#policy-body', el);
        if (body.isContentEditable) {
          await api(`/api/policies/${id}/versions`, { method: 'POST', body: { body: body.innerHTML } });
        } else {
          if (!body.classList.contains('rich')) body.innerHTML = esc(body.textContent).replace(/\n/g, '<br>');
          body.contentEditable = 'true';
          $('#policy-tools', el).classList.remove('hidden');
          bindRichBar($('#policy-tools', el), body);
          bindRichArea(body);
          body.focus();
          b.textContent = 'Save new version';
          return;
        }
      }
      await loadPolicies(); openPolicy(id);
    } catch (err) { show(msg, err.message, 'bad'); }
  }));
}

// ---------- Compliance Blueprint import (preview first, then apply) ----------
$('#bp-file').addEventListener('change', async (e) => {
  const f = e.target.files[0]; if (!f) return;
  let blueprint;
  try { blueprint = JSON.parse(await f.text()); } catch { return show($('#template-msg'), 'That file is not valid JSON.', 'bad'); }
  try {
    const { plan } = await api('/api/blueprint/import', { method: 'POST', body: { blueprint, dry_run: true } });
    const el = $('#bp-preview'); el.classList.remove('hidden');
    el.innerHTML = `<h3>Review before importing</h3><p class="small">${esc(plan.profile)}</p>
      <p class="small"><b>${plan.policies_to_create.length}</b> policies will be created as drafts${plan.policies_skipped.length ? `; ${plan.policies_skipped.length} skipped (already exist)` : ''}.</p>
      <p class="small"><b>${plan.ai_systems_to_add.length}</b> AI systems and <b>${plan.governance_answers}</b> governance answers.</p>
      <div class="btn-row"><button class="primary" id="bp-apply">Import now</button><button class="secondary" id="bp-cancel">Cancel</button></div>`;
    $('#bp-cancel').onclick = () => { el.classList.add('hidden'); e.target.value = ''; };
    $('#bp-apply').onclick = async () => {
      try { const r = await api('/api/blueprint/import', { method: 'POST', body: { blueprint } });
        show($('#template-msg'), `Imported: ${r.plan.policies_to_create.length} draft policies created.`, 'ok'); el.classList.add('hidden'); e.target.value = ''; loadPolicies(); loadTemplates(); }
      catch (err) { show($('#template-msg'), err.message, 'bad'); }
    };
  } catch (err) { show($('#template-msg'), err.message, 'bad'); }
});

// ---------- Templates ----------
async function loadTemplates() {
  const packs = await api('/api/templates');
  $('#template-grid').innerHTML = packs.map((p) => `
    <div class="card" data-id="${p.id}">
      <h3>${esc(p.name)}</h3><p class="small"><b>For:</b> ${esc(p.for)}</p>
      <div class="tags">${p.regs.map((r) => `<span class="tag">${esc(r)}</span>`).join('')}</div>
      <p>${p.policies.length} policies: ${p.policies.map(esc).join(', ')}</p>
      <p class="small ${p.alreadyCreated === p.policies.length ? 'good' : 'muted'}">${p.alreadyCreated} of ${p.policies.length} already in your library</p>
      ${isEditor() ? `<div class="btn-row"><button data-ai="0">Add as templates</button><button data-ai="1">Add and draft with AI</button></div>` : ''}
    </div>`).join('');
  $$('#template-grid .card button').forEach((b) => b.addEventListener('click', async () => {
    const card = b.closest('.card');
    $$('button', card).forEach((x) => (x.disabled = true));
    show($('#template-msg'), b.dataset.ai === '1' ? 'Drafting each policy with F4 Intelligence. Larger packs can take several minutes...' : 'Creating draft policies...');
    try {
      const { job } = await api(`/api/templates/${card.dataset.id}/apply`, { method: 'POST', body: { ai: b.dataset.ai === '1' } });
      for (;;) {
        await new Promise((r) => setTimeout(r, 1500));
        const j = await api(`/api/jobs/${job}`);
        if (j.status === 'running' || j.status === 'queued') { show($('#template-msg'), `Working: ${j.done_steps} of ${j.total_steps || '?'} policies done. You can leave this page; the job keeps running and resumes after any restart.`); continue; }
        if (j.status === 'succeeded') show($('#template-msg'), j.result.created.length ? `Created ${j.result.created.length} draft policies: ${j.result.created.map((c) => c.title).join(', ')}. Open the Policies tab to review them.` : 'All policies in this pack are already in your library.', 'ok');
        else show($('#template-msg'), `Job ${j.status}: ${j.error || ''}`, 'bad');
        break;
      }
      loadTemplates(); loadPolicies();
    } catch (e) { show($('#template-msg'), e.message, 'bad'); }
    $$('button', card).forEach((x) => (x.disabled = false));
  }));
}

// ---------- LearnTrack ----------
async function loadLearn() {
  const courses = await api('/api/learn/courses');
  const tot = courses.reduce((a, c) => a + c.staff, 0), done = courses.reduce((a, c) => a + c.completions, 0);
  const training = $('#stat-training');
  if (training) training.textContent = tot ? `${Math.round((done / tot) * 100)}%` : '0%';
  const approved = POLICIES.filter((p) => p.status === 'approved');
  const coursePolicy = $('#course-policy');
  if (coursePolicy) coursePolicy.innerHTML = approved.length ? approved.map((p) => `<option value="${p.id}">${esc(p.title)} (v${p.current_version})</option>`).join('') : '<option value="">Approve a policy first</option>';
  const courseList = $('#course-list');
  if (courseList) courseList.innerHTML = courses.length ? courses.map((c) => `
    <button class="policy-item" data-id="${c.id}"><b>${esc(c.title)}</b>
      <span class="small muted">${c.question_count ? `${c.question_count}-question quiz` : 'Read and attest'} · due ${esc(String(c.due_date).slice(0, 10))}</span>
      <span class="tag ${c.certificate_id ? 'st-approved' : 'st-in_review'}">${c.certificate_id ? `Completed ${c.cert_score}%` : c.best_score != null ? `Best ${c.best_score}%, retake` : 'Not started'}</span>
      ${isEditor() ? `<span class="small muted">${c.completions}/${c.staff} staff completed</span>` : ''}</button>`).join('') : '<p class="muted">No courses yet.</p>';
  if (courseList) $$('#course-list .policy-item').forEach((b) => b.addEventListener('click', () => openCourse(b.dataset.id)));
  if (isEditor()) {
    const rep = await api('/api/learn/report');
    $('#learn-report').innerHTML = rep.map((r) => `<tr><td>${esc(r.full_name)}</td><td>${esc(label(r.role))}</td><td>${esc(r.title)}</td>
      <td>${r.certificate ? `<span class="good">Completed ${r.score}%</span>` : (new Date(r.due_date) < new Date() ? '<span class="bad-text">Overdue</span>' : '<span class="warn">Pending</span>')}</td><td>${esc(String(r.due_date).slice(0, 10))}</td></tr>`).join('');
  }
}
$('#course-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!$('#course-policy').value) return;
  show($('#learn-msg'), 'Building the course with F4 Intelligence...');
  try {
    const r = await api('/api/learn/courses', { method: 'POST', body: { policy_id: +$('#course-policy').value } });
    show($('#learn-msg'), r.source === 'ai' ? `Course created with a ${r.questions}-question quiz.` : 'AI is not connected, so a read-and-attest course was created. Connect AI to add quizzes.', 'ok');
    loadLearn(); openCourse(r.id);
  } catch (err) { show($('#learn-msg'), err.message, 'bad'); }
});
async function openCourse(id) {
  const c = await api(`/api/learn/courses/${id}`);
  const el = $('#course-detail'); el.classList.remove('hidden');
  el.innerHTML = `<h2>${esc(c.title)}</h2>
    <h3>Learning objectives</h3><ul>${c.objectives.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
    <h3>Key points</h3><ul>${c.key_points.map((o) => `<li>${esc(o)}</li>`).join('')}</ul>
    ${c.scenario ? `<h3>Clinical scenario</h3><p>${esc(c.scenario.situation)}</p>` : ''}
    <details><summary>Read the full policy</summary><div class="output policy-rich" id="course-reading"></div></details>
    <form id="quiz">${c.questions.length ? c.questions.map((q, i) => `
      <fieldset class="q"><legend>${i + 1}. ${esc(q.question)}</legend>${q.options.map((o, j) => `
        <label class="check opt"><input type="radio" name="q${i}" value="${j}" required> ${esc(o)}</label>`).join('')}<div class="fb small"></div></fieldset>`).join('')
      : '<label class="check"><input type="checkbox" id="attest" required> I have read and understand this policy.</label>'}
      <button class="primary">Submit</button><div id="quiz-msg" class="notice hidden"></div></form>`;
  renderRich($('#course-reading', el), c.reading || '');
  $('#quiz', el).addEventListener('submit', async (e) => {
    e.preventDefault();
    const answers = c.questions.map((_, i) => +new FormData(e.target).get(`q${i}`));
    try {
      const r = await api(`/api/learn/courses/${id}/attempt`, { method: 'POST', body: c.questions.length ? { answers } : { attest: true } });
      $$('.q', el).forEach((fs, i) => { const f = r.feedback[i]; if (!f) return;
        $('.fb', fs).innerHTML = `<span class="${f.correct ? 'good' : 'bad-text'}">${f.correct ? 'Correct.' : `Incorrect. Answer: ${esc(c.questions[i].options[f.answer])}.`}</span> ${esc(f.rationale || '')}`; });
      show($('#quiz-msg', el), r.passed ? `Passed with ${r.score}%. ` : `Score ${r.score}%. You need ${r.pass_score}% to pass. Review and try again.`, r.passed ? 'ok' : 'bad');
      if (r.certificate) $('#quiz-msg', el).insertAdjacentHTML('beforeend', `<a href="/api/learn/certificates/${r.certificate}" target="_blank">Open your certificate</a>`);
      loadLearn(); loadPolicies();
    } catch (err) { show($('#quiz-msg', el), err.message, 'bad'); }
  });
}

// ---------- Agents ----------
let currentAgent = null;
async function loadAgents() {
  const agents = await api('/api/agents');
  $('#agent-list').innerHTML = agents.map((a) => `<button class="agent-item" data-id="${a.id}"><b>${esc(a.name)}</b><span>${esc(a.subsystem)}</span></button>`).join('');
  $$('.agent-item').forEach((btn) => btn.addEventListener('click', () => {
    currentAgent = agents.find((a) => a.id === btn.dataset.id);
    $$('.agent-item').forEach((b) => b.classList.toggle('active', b === btn));
    $('#agent-title').textContent = currentAgent.name;
    $('#agent-summary').textContent = currentAgent.summary;
    $('#agent-run').disabled = false;
    $('#agent-file-wrap').classList.toggle('hidden', !currentAgent.acceptsDocument);
    $('#agent-file').multiple = (currentAgent.maxDocuments || 1) > 1; $('#agent-file').value = '';
    $('#agent-file-label').textContent = (currentAgent.maxDocuments || 1) > 1 ? `Documents (choose ${currentAgent.maxDocuments})` : 'Document';
  }));
}
$('#agent-run').addEventListener('click', async () => {
  const btn = $('#agent-run'), out = $('#agent-output'), phi = $('#agent-phi');
  btn.disabled = true; btn.textContent = 'Working...'; out.classList.add('hidden'); phi.classList.add('hidden'); $('#agent-model').textContent = '';
  try {
    const body = { input: $('#agent-input').value };
    const files = currentAgent.acceptsDocument ? [...$('#agent-file').files] : [];
    if (files.length > (currentAgent.maxDocuments || 1)) throw new Error(`Choose up to ${currentAgent.maxDocuments || 1} file(s).`);
    const read = (f) => new Promise((ok, no) => { const rd = new FileReader(); rd.onload = () => ok({ name: f.name, type: f.type, data: String(rd.result).split(',')[1] }); rd.onerror = no; rd.readAsDataURL(f); });
    if (files.length) body.documents = await Promise.all(files.map(read));
    const r = await api(`/api/org/agents/${currentAgent.id}/run`, { method: 'POST', body });
    if (r.phi?.redactions) show(phi, `Protected: ${r.phi.redactions} identifier(s) masked (${r.phi.types.join(', ')}).`);
    out.textContent = r.output; out.classList.remove('hidden');
    $('#agent-model').textContent = `Answered by ${r.model}${r.failovers?.length ? ` after ${r.failovers.length} automatic failover(s)` : ''}. Clinician review required before official use.`;
  } catch (e) { show(phi, e.message, 'bad'); }
  btn.disabled = false; btn.textContent = 'Run agent';
});

// ---------- Integrations ----------
let INTS = [];
async function loadIntegrations() {
  $('#pay-panel').classList.toggle('hidden', !isAdmin());
  if (isAdmin()) loadPay().catch((e) => show($('#pay-msg'), e.message, 'bad'));
  INTS = await api('/api/integrations');
  const cats = ['All', ...new Set(INTS.map((i) => i.category))];
  $('#int-filters').innerHTML = cats.map((c, i) => `<button class="chip ${i ? '' : 'active'}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  $$('#int-filters .chip').forEach((c) => c.addEventListener('click', () => {
    $$('#int-filters .chip').forEach((x) => x.classList.toggle('active', x === c));
    renderInts(c.dataset.cat);
  }));
  renderInts('All');
}
function renderInts(cat) {
  const list = INTS.filter((i) => cat === 'All' || i.category === cat).sort((a, b) => a.priority - b.priority);
  $('#integration-grid').innerHTML = list.map((i) => `
    <div class="card" data-id="${i.id}">
      <h3>${esc(i.brand)}</h3><p class="small"><b>Connects to:</b> ${esc(i.connects)}</p>
      <div class="tags"><span class="tag">${esc(i.category)}</span>${i.hipaa ? '<span class="tag hipaa">HIPAA-capable</span>' : '<span class="tag">No PHI</span>'}
        ${i.env.length ? `<span class="tag ${i.credentialsSet ? 'connected' : 'needs'}">${i.credentialsSet ? 'Credentials set' : 'Needs credentials'}</span>` : '<span class="tag">No keys needed</span>'}</div>
      <p><b>Fixes:</b> ${i.fixes.map(esc).join('; ')}</p>
      <p><b>F4 upgrade:</b> ${esc(i.upgrade)}</p>
      ${i.setup ? `<p class="small"><b>Setup:</b> ${esc(i.setup)}</p>` : ''}
      <div class="row-between"><button data-act="test">Test connection</button>${isAdmin() ? '<button data-act="managed" class="primary">Request managed setup</button>' : ''}</div>
      <p class="small muted">Managed setup: the FUTURE4000 team connects it for you behind the scenes (paid service).</p>
      <div class="result small"></div>
    </div>`).join('');
  $$('#integration-grid .card button[data-act="managed"]').forEach((b) => b.addEventListener('click', async () => {
    const card = b.closest('.card'), res = $('.result', card);
    const notes = prompt('Anything the FUTURE4000 team should know? (Never include patient information.)', '') ?? null;
    if (notes === null) return;
    try {
      await api('/api/connect/requests', { method: 'POST', body: { systemId: card.dataset.id, notes } });
      res.innerHTML = '<span class="good">Managed setup requested. The FUTURE4000 team will contact you to schedule it.</span>';
    } catch (e) { res.textContent = e.message; }
  }));
  $$('#integration-grid .card button[data-act="test"]').forEach((b) => b.addEventListener('click', async () => {
    const card = b.closest('.card'), res = $('.result', card);
    res.textContent = 'Testing...';
    try {
      const r = await api(`/api/integrations/${card.dataset.id}/test`, { method: 'POST' });
      res.innerHTML = `<span class="${r.ok ? 'good' : 'warn'}">${r.status === 'connected' ? 'Connected: ' : ''}${esc(r.message)}</span>`;
    } catch (e) { res.textContent = e.message; }
  }));
}

// ---------- 4000 Connect: payment systems (F4 Pay) ----------
let PAY = null;
async function loadPay() {
  PAY = await api('/api/pay/providers');
  const sel = $('#pay-provider');
  sel.innerHTML = PAY.providers.map((p) => `<option value="${p.id}">${esc(p.name)}${p.guided ? ' (guided setup)' : ''}</option>`).join('');
  $('#pay-rules').innerHTML = PAY.rules.map((r) => `<li>${esc(r)}</li>`).join('');
  const liveOpt = $('#pay-mode option[value="live"]');
  liveOpt.disabled = !PAY.liveAllowed;
  if (!PAY.liveAllowed) liveOpt.textContent = 'Live (turned on after your administrator sets the encryption key)';
  const renderFields = () => {
    const p = PAY.providers.find((x) => x.id === sel.value);
    $('#pay-serves').textContent = p.serves;
    $('#pay-docs').textContent = `Where to find this: ${p.docs}`;
    $('#pay-fields').innerHTML = p.fields.map((f) => `<label>${esc(f.label)} <input data-key="${f.key}" type="${f.secret ? 'password' : 'text'}" autocomplete="off" placeholder="${esc(f.hint)}"></label>`).join('');
  };
  sel.onchange = renderFields;
  $('#pay-mode').onchange = () => $('#pay-live-confirm').classList.toggle('hidden', $('#pay-mode').value !== 'live');
  $('#pay-connect').onclick = connectPay;
  renderFields();
  await renderPayConnections();
}
async function renderPayConnections() {
  const rows = await api('/api/pay/connections');
  const badge = { connected: 'connected', failed: 'needs', untested: 'needs' };
  $('#pay-connections').innerHTML = rows.length ? rows.map((c) => `
    <div class="card" data-id="${c.id}">
      <h3>${esc(c.label)}${c.isPrimary ? ' <span class="tag">Primary</span>' : ''}</h3>
      <p class="small">${esc(c.providerName)} · key ${esc(c.keyHint)}</p>
      <div class="tags"><span class="tag ${c.mode === 'live' ? 'hipaa' : ''}">${c.mode === 'live' ? 'Live' : 'Test mode'}</span>
        <span class="tag ${badge[c.status] || ''}">${esc(label(c.status))}</span></div>
      <p class="small">${esc(c.lastTestMessage || '')}</p><p class="small muted">Last test: ${when(c.lastTestedAt)}</p>
      <div class="row-between"><button data-act="test">Test again</button>${c.isPrimary ? '' : '<button data-act="primary">Make primary</button>'}<button data-act="remove">Disconnect</button></div>
    </div>`).join('') : '<p class="muted">No payment system connected yet.</p>';
  $$('#pay-connections button').forEach((b) => b.addEventListener('click', async () => {
    const id = b.closest('.card').dataset.id, act = b.dataset.act;
    try {
      if (act === 'remove') {
        if (!confirm('Disconnect this payment system? Its saved keys will be erased.')) return;
        await api(`/api/pay/connections/${id}`, { method: 'DELETE' });
        show($('#pay-msg'), 'Disconnected. The saved keys were erased.', 'ok');
      } else if (act === 'primary') {
        await api(`/api/pay/connections/${id}/primary`, { method: 'POST' });
      } else {
        b.textContent = 'Testing...';
        const r = await api(`/api/pay/connections/${id}/test`, { method: 'POST' });
        show($('#pay-msg'), r.message, r.ok ? 'ok' : 'warn');
      }
      await renderPayConnections();
    } catch (e) { show($('#pay-msg'), e.message, 'bad'); }
  }));
}
async function connectPay() {
  const btn = $('#pay-connect');
  const credentials = {};
  $$('#pay-fields input').forEach((i) => { credentials[i.dataset.key] = i.value; });
  btn.disabled = true; btn.textContent = 'Connecting...';
  try {
    const r = await api('/api/pay/connections', { method: 'POST', body: {
      provider: $('#pay-provider').value, mode: $('#pay-mode').value, label: $('#pay-label').value,
      credentials, confirmLive: $('#pay-confirm-live').checked } });
    $$('#pay-fields input').forEach((i) => { i.value = ''; });
    show($('#pay-msg'), `Saved and encrypted. ${r.message}`, r.ok ? 'ok' : 'warn');
    await renderPayConnections();
  } catch (e) { show($('#pay-msg'), e.message, 'bad'); }
  finally { btn.disabled = false; btn.textContent = 'Connect and test'; }
}

// ---------- Home Care Command Center ----------
let HC = null;
async function loadHomeCare() {
  HC = await api('/api/homecare/cops');
  const defs = await api('/api/homecare/deficiencies');
  const open = defs.filter((d) => d.status !== 'closed');
  $('#hc-ready').textContent = HC.overallReadiness === null ? '–' : `${HC.overallReadiness}%`;
  $('#hc-assessed').textContent = `${HC.assessed}/${HC.total}`;
  $('#hc-open').textContent = open.length;
  $('#hc-overdue').textContent = open.filter((d) => d.overdue).length;
  $('#hc-notice').textContent = HC.notice;
  const ij = open.filter((d) => d.severity === 'immediate_jeopardy');
  $('#hc-ij').classList.toggle('hidden', !ij.length);
  $('#hc-ij').textContent = ij.length ? `Possible immediate jeopardy: ${ij.length} open item(s). Notify leadership and protect patients now.` : '';
  $('#hc-tiles').innerHTML = HC.cops.map((c) => `<div class="card hc-tile ${c.immediateJeopardy ? 'ij' : ''}" data-cop="${c.id}">
      <div class="row-between"><span class="tag">§${esc(c.section)}</span><b>${c.readiness === null ? 'Not assessed' : c.readiness + '%'}</b></div>
      <h3>${esc(c.title)}</h3><p class="small">${esc(c.summary)}</p>
      <p class="small muted">${c.openDeficiencies} open deficienc${c.openDeficiencies === 1 ? 'y' : 'ies'} · last assessed ${c.lastAssessed ? new Date(c.lastAssessed).toLocaleDateString() : 'never'}</p>
      ${isEditor() || ME?.role === 'clinician_reviewer' ? '<button>Assess</button>' : ''}</div>`).join('');
  $$('#hc-tiles .hc-tile button').forEach((b) => b.addEventListener('click', () => openHcForm(b.closest('.hc-tile').dataset.cop)));
  const sev = { standard: 'Standard', condition: 'Condition-level', immediate_jeopardy: 'Possible immediate jeopardy' };
  $('#hc-defs').innerHTML = defs.length ? defs.map((d) => `<div class="card hc-def ${d.severity === 'immediate_jeopardy' && d.status !== 'closed' ? 'ij' : ''}" data-id="${d.id}">
      <div class="row-between"><span class="tag">${esc(label(d.status))}</span><span class="small">${d.overdue ? '<b class="warn">Overdue</b> · ' : ''}${esc(sev[d.severity])}</span></div>
      <p>${esc(d.description)}</p>
      ${d.status === 'closed' ? `<p class="small muted">Closed ${when(d.closedAt)}. Evidence: ${esc(d.evidence || '')}</p>` : `
      <div class="hc-edit">
        <label>Severity <select data-k="severity">${Object.entries(sev).map(([k, v]) => `<option value="${k}" ${k === d.severity ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Responsible (role or name) <input data-k="responsible" value="${esc(d.responsible || '')}"></label>
        <label>Action plan <textarea data-k="actionPlan" rows="2">${esc(d.actionPlan || '')}</textarea></label>
        <label>Due date <input type="date" data-k="dueDate" value="${d.dueDate ? String(d.dueDate).slice(0, 10) : ''}"></label>
        <label>Evidence the fix works <textarea data-k="evidence" rows="2">${esc(d.evidence || '')}</textarea></label>
        <div class="hc-ijbox ${d.severity === 'immediate_jeopardy' ? '' : 'hidden'}">
          <label><input type="checkbox" data-ij="leadershipNotified" ${d.ij.leadershipNotified ? 'checked' : ''}> Leadership notified</label>
          <label><input type="checkbox" data-ij="patientsProtected" ${d.ij.patientsProtected ? 'checked' : ''}> Patients protected</label>
          <label><input type="checkbox" data-ij="evidencePreserved" ${d.ij.evidencePreserved ? 'checked' : ''}> Evidence preserved</label></div>
        <div class="row-between"><button data-act="save">Save</button>
          ${{ open: '<button class="primary" data-to="in_progress">Start correction</button>', in_progress: '<button class="primary" data-to="ready_to_verify">Ready to verify</button>', ready_to_verify: '<button class="primary" data-to="closed">Verify and close</button>' }[d.status] || ''}</div>
        <div class="result small"></div></div>`}</div>`).join('') : '<p class="muted">No deficiencies yet. Assess a condition to start.</p>';
  $$('#hc-defs .hc-def').forEach((card) => {
    const sel = $('select[data-k="severity"]', card);
    if (sel) sel.addEventListener('change', () => $('.hc-ijbox', card).classList.toggle('hidden', sel.value !== 'immediate_jeopardy'));
    $$('button', card).forEach((b) => b.addEventListener('click', async () => {
      const body = { ij: {} };
      $$('[data-k]', card).forEach((el) => { body[el.dataset.k] = el.value; });
      $$('[data-ij]', card).forEach((el) => { body.ij[el.dataset.ij] = el.checked; });
      if (b.dataset.to) body.status = b.dataset.to;
      try { await api(`/api/homecare/deficiencies/${card.dataset.id}`, { method: 'PATCH', body }); loadHomeCare(); }
      catch (e) { $('.result', card).innerHTML = `<span class="warn">${esc(e.message)}</span>`; }
    }));
  });
}
function openHcForm(copId) {
  const c = HC.cops.find((x) => x.id === copId);
  const f = $('#hc-form');
  f.classList.remove('hidden');
  f.innerHTML = `<div class="row-between"><h2>§${esc(c.section)} ${esc(c.title)}</h2><button id="hc-close">Close</button></div>
    <p class="small muted">Answer for your agency today. Never enter patient names or record numbers in notes.</p>
    ${c.questions.map((qn) => `<div class="hc-q" data-q="${qn.id}"><p>${esc(qn.text)}</p>
      <div class="hc-opts">${['yes', 'no', 'na'].map((v) => `<label><input type="radio" name="${qn.id}" value="${v}" ${c.lastAnswers[qn.id] === v ? 'checked' : ''}> ${v === 'na' ? 'N/A' : v[0].toUpperCase() + v.slice(1)}</label>`).join('')}</div>
      <input class="hc-note" placeholder="Finding if No (optional)"></div>`).join('')}
    <button class="primary" id="hc-submit">Save assessment</button>`;
  f.scrollIntoView({ behavior: 'smooth' });
  $('#hc-close').onclick = () => f.classList.add('hidden');
  $('#hc-submit').onclick = async () => {
    const answers = {}, notes = {};
    $$('.hc-q', f).forEach((el) => { answers[el.dataset.q] = $('input[type=radio]:checked', el)?.value; notes[el.dataset.q] = $('.hc-note', el).value; });
    try {
      const r = await api('/api/homecare/assessments', { method: 'POST', body: { cop: c.id, answers, notes } });
      f.classList.add('hidden');
      show($('#hc-msg'), `Assessment saved. ${r.deficienciesCreated} new deficienc${r.deficienciesCreated === 1 ? 'y' : 'ies'} created.`, 'ok');
      loadHomeCare();
    } catch (e) { show($('#hc-msg'), e.message, 'bad'); }
  };
}

// ---------- Payment Time ----------
async function loadPayments() {
  const d = await api('/api/pay/payments');
  $('#pt-paid').textContent = money(d.totals.paidCents);
  $('#pt-open').textContent = money(d.totals.openCents);
  $('#pt-fee').textContent = money(d.totals.serviceFeeCents);
  $('#pt-fee-label').textContent = `FUTURE4000 service fee (${(d.totals.serviceFeeBps / 100).toFixed(2)}%)`;
  const cls = { paid: 'st-approved', open: 'st-in_review', canceled: '', expired: '', failed: 'st-draft' };
  $('#pt-rows').innerHTML = d.payments.length ? d.payments.map((p) => `<tr data-id="${p.id}">
    <td>${esc(p.reference)}</td><td>${esc(p.description)}</td><td>${money(p.amountCents)}</td>
    <td><span class="tag ${cls[p.status] || ''}">${esc(p.status)}</span>${p.mode === 'test' ? ' <span class="tag">test</span>' : ''}</td>
    <td>${esc(p.providerName)}</td><td class="small">${when(p.createdAt)}</td>
    <td>${p.payUrl ? `<button data-act="copy" data-url="${esc(p.payUrl)}">Copy link</button> <button data-act="cancel">Cancel</button>` : ''}</td></tr>`).join('')
    : '<tr><td colspan="7" class="muted">No payment requests yet.</td></tr>';
  $$('#pt-rows button').forEach((b) => b.addEventListener('click', async () => {
    try {
      if (b.dataset.act === 'copy') { await navigator.clipboard.writeText(b.dataset.url); show($('#pt-msg'), 'Payment link copied. Send it to the payer by your usual secure channel.', 'ok'); return; }
      if (!confirm('Cancel this payment request? The link will stop working.')) return;
      await api(`/api/pay/payments/${b.closest('tr').dataset.id}/cancel`, { method: 'POST' });
      show($('#pt-msg'), 'Payment request canceled.', 'ok'); loadPayments();
    } catch (e) { show($('#pt-msg'), e.message, 'bad'); }
  }));
}
function initPayments() {
  $('#pt-reload').onclick = () => loadPayments().catch((e) => show($('#pt-msg'), e.message, 'bad'));
  $('#pt-create').onclick = async () => {
    const btn = $('#pt-create'); btn.disabled = true;
    try {
      const p = await api('/api/pay/payments', { method: 'POST', body: { amount: $('#pt-amount').value, description: $('#pt-desc').value, reference: $('#pt-ref').value } });
      show($('#pt-msg'), `Payment link ready for ${money(p.amountCents)} (${p.reference}). Use "Copy link" to send it.`, 'ok');
      ['#pt-amount', '#pt-desc', '#pt-ref'].forEach((s) => { $(s).value = ''; });
      loadPayments();
    } catch (e) { show($('#pt-msg'), e.message, 'bad'); } finally { btn.disabled = false; }
  };
}

// ---------- Team ----------
async function loadTeam() {
  const users = await api('/api/users');
  $('#team-body').innerHTML = users.map((u) => `<tr><td>${esc(u.full_name)}${u.credentials ? `, ${esc(u.credentials)}` : ''}</td><td>${esc(u.email)}</td><td>${esc(label(u.role))}</td><td>${when(u.last_login_at)}</td></tr>`).join('');
}
$('#add-user').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    await api('/api/users', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
    e.target.reset(); show($('#team-msg'), 'Team member added. Share their temporary password privately.', 'ok'); loadTeam();
  } catch (err) { show($('#team-msg'), err.message, 'bad'); }
});

// ---------- Activity feed ----------
async function loadActivity() {
  const rows = await api('/api/audit?limit=8');
  $('#activity').innerHTML = rows.map((r) => `<div class="act"><i></i><div><b>${esc(label(r.action.replace('.', ' ')))}</b><small>${esc(r.user_name || 'system')} · ${when(r.created_at)}</small></div></div>`).join('') || '<p class="muted small">No activity yet.</p>';
}
$('#side-search').addEventListener('input', (e) => {
  const t = e.target.value.toLowerCase();
  if (t) $('[data-view="policies"]').click();
  $$('#policy-list .policy-item').forEach((b) => b.classList.toggle('hidden', t && !b.textContent.toLowerCase().includes(t)));
});

// ---------- Audit ----------
async function loadAudit() {
  if (!isEditor()) return;
  const rows = await api('/api/audit?limit=200');
  $('#audit-body').innerHTML = rows.map((r) => `<tr><td>${when(r.created_at)}</td><td>${esc(r.user_name || 'system')}</td><td>${esc(r.action)}</td><td>${esc(r.entity || '')} ${esc(r.entity_id || '')}</td><td class="small">${esc(JSON.stringify(r.detail))}</td></tr>`).join('');
}

// ---------- Billing ----------
let stripeJs = null;
async function loadBilling() {
  $('#current-plan').textContent = ORG.plan === 'none' ? 'none' : `${ORG.plan} (${ORG.plan_status})`;
  const plans = await api('/api/plans');
  $('#plan-grid').innerHTML = Object.entries(plans).map(([id, p]) => `
    <div class="card"><h3>${esc(p.name)}</h3><div class="price">${money(p.amount)} <small>/ month</small></div>
      <p>${esc(p.description)}</p><button data-plan="${id}">Choose ${esc(p.name)}</button></div>`).join('');
  $$('[data-plan]').forEach((b) => b.addEventListener('click', async () => {
    try {
      const { publishableKey } = await api('/api/stripe/config');
      stripeJs = stripeJs || Stripe(publishableKey);
      const { clientSecret } = await api('/api/billing/subscribe', { method: 'POST', body: { plan: b.dataset.plan } });
      $('#checkout').classList.remove('hidden'); $('#checkout').innerHTML = '';
      const checkout = await stripeJs.initEmbeddedCheckout({ clientSecret });
      checkout.mount('#checkout');
    } catch (e) { show($('#billing-msg'), e.message, 'bad'); }
  }));
}
$('#portal-btn').addEventListener('click', async () => {
  try { location.href = (await api('/api/billing/portal', { method: 'POST' })).url; } catch (e) { show($('#billing-msg'), e.message, 'bad'); }
});

// ---------- AI Governance ----------
let GOV = null;
async function loadGovernance() {
  GOV = await api('/api/governance/overview');
  $('#gov-ready').textContent = `${GOV.readiness}%`;
  $('#gov-systems').textContent = GOV.systems.filter((x) => x.status !== 'retired').length;
  $('#gov-open').textContent = GOV.incidents.filter((x) => x.status === 'open').length;
  $('#gov-overrides').textContent = GOV.overrides.length;
  $('#gov-decisions').textContent = GOV.decisions.length;
  $('#gov-pause-box').innerHTML = !isEditor()
    ? (GOV.paused ? `<span class="tag st-retired">AI PAUSED</span>` : '')
    : GOV.paused
    ? `<span class="tag st-retired">AI PAUSED</span> <button class="primary" id="gov-resume">Resume AI</button>`
    : `<button class="danger" id="gov-pause">Pause all AI now</button>`;
  if (GOV.paused) show($('#gov-msg'), GOV.paused_reason, 'bad'); else $('#gov-msg').classList.add('hidden');
  $('#gov-pause')?.addEventListener('click', async () => {
    const reason = prompt('Reason for pausing all AI (recorded in the audit log):');
    if (!reason) return;
    try { await api('/api/governance/pause', { method: 'POST', body: { pause: true, reason } }); loadGovernance(); } catch (e) { show($('#gov-msg'), e.message, 'bad'); }
  });
  $('#gov-resume')?.addEventListener('click', async () => { await api('/api/governance/pause', { method: 'POST', body: { pause: false } }); loadGovernance(); });
  const src = { approved: 'Approved', embedded_vendor: 'Vendor update', shadow: 'Shadow AI' };
  $('#gov-sys-body').innerHTML = GOV.systems.map((x) => `<tr><td><b>${esc(x.name)}</b><br><span class="small muted">${esc(x.vendor || '')}</span></td>
    <td>${esc(src[x.source])}</td><td><span class="tag risk-${x.risk_level}">${esc(x.risk_level)}</span></td>
    <td class="small">Exec: ${esc(x.executive_owner || 'not named')}<br>System: ${esc(x.system_owner || 'not named')}<br>Domain: ${esc(x.domain_owner || 'not named')}</td>
    <td class="small">${esc(x.human_approval_boundary || 'not defined')}</td><td><span class="tag st-${x.status === 'active' ? 'approved' : 'retired'}">${esc(x.status)}</span></td>
    <td class="small">${esc(String(x.next_review || '').slice(0, 10))}</td></tr>`).join('');
  $('#gov-sys-select').innerHTML = '<option value="">Which system?</option>' + GOV.systems.map((x) => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  $('#gov-incidents').innerHTML = GOV.incidents.map((i) => `<div class="act"><i class="sev-${i.severity}"></i><div><b>${esc(label(i.kind))} · ${esc(i.severity)} · ${esc(i.status)}</b>
    <small>${esc(i.description)}</small><small>${esc(i.system_name || '')} · ${esc(i.reporter || '')} · ${when(i.created_at)}</small>
    ${isEditor() && i.status === 'open' ? `<a href="#" data-close="${i.id}" class="small">Close</a>` : ''}</div></div>`).join('') || '<p class="muted small">No reports yet.</p>';
  $$('[data-close]').forEach((a) => a.addEventListener('click', async (e) => { e.preventDefault(); await api(`/api/governance/incidents/${a.dataset.close}/close`, { method: 'POST', body: {} }); loadGovernance(); }));
  $('#gov-decisions-list').innerHTML = GOV.decisions.slice(0, 15).map((d) => `<div class="act"><i></i><div><b>${esc(label(d.action.replace(/\./g, ' ')))}</b>
    <small>${esc(d.user_name || 'system')} · ${when(d.created_at)}${d.detail?.model ? ` · ${esc(d.detail.model)}` : ''}</small></div></div>`).join('') || '<p class="muted small">No AI decisions yet.</p>';
  let area = '';
  $('#gov-questions').innerHTML = GOV.questions.map((g) => {
    const head = g.area !== area ? `<h3 class="gov-area">${esc((area = g.area))}</h3>` : '';
    const ok = String(GOV.answers[g.key] || '').trim().length >= 10;
    return `${head}<div class="gq"><label><span class="gq-n ${ok ? 'ok' : ''}">${g.n}</span> ${esc(g.question)}</label>
      <textarea rows="2" data-key="${g.key}" placeholder="Your organization's answer" ${isEditor() ? '' : 'readonly'}>${esc(GOV.answers[g.key] || '')}</textarea></div>`;
  }).join('');
}
$('#gov-add-btn').addEventListener('click', () => $('#gov-add').classList.toggle('hidden'));
$('#gov-add').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await api('/api/governance/systems', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); e.target.classList.add('hidden'); loadGovernance(); }
  catch (err) { show($('#gov-msg'), err.message, 'bad'); }
});
$('#gov-report').addEventListener('submit', async (e) => {
  e.preventDefault();
  try { await api('/api/governance/incidents', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) }); e.target.reset(); loadGovernance(); }
  catch (err) { show($('#gov-msg'), err.message, 'bad'); }
});
$('#gov-save').addEventListener('click', async () => {
  const answers = Object.fromEntries($$('#gov-questions textarea').map((t) => [t.dataset.key, t.value]));
  try { await api('/api/governance/answers', { method: 'PUT', body: { answers } }); show($('#gov-msg'), 'Answers saved.', 'ok'); loadGovernance(); }
  catch (err) { show($('#gov-msg'), err.message, 'bad'); }
});

// ---------- F4 Studio: library, matrix, pipeline ----------
const STUDIO_LIBRARY = [
  ['Clean-up pass', 'Remove filler words, false starts, repeated takes and silences over 0.6 seconds. Never cut mid-sentence and never change pitch. Show me your cut list with timestamps before editing.'],
  ['Teaching pace', 'Keep natural pauses between teaching points. Where the speaker moves to a new point, leave a 1-second beat. Remove only silences longer than 1.2 seconds.'],
  ['Presenter lock (vertical)', 'Reframe this 16:9 video to 9:16. Keep the presenter centered. When they move, pan smoothly; no sudden jumps. Keep any on-screen text fully inside the frame.'],
  ['Slides over speaker', 'Make a 9:16 layout: top half shows the slides cropped to a square; bottom half shows the presenter in a centered circle on a solid brand-color background.'],
  ['Triple stack', 'Make a 9:16 layout: top 40% slides, middle 35% presenter tracking crop, bottom 25% solid dark panel reserved for captions.'],
  ['Picture-in-picture', 'Keep the screen recording full-frame. Put the presenter in a circle in the bottom-right corner at 15% of the frame, in the same spot across every cut.'],
  ['Letterbox with blur', 'Place the original 16:9 video in the center of a 9:16 canvas. Fill the top and bottom with a blurred, enlarged copy of the same video.'],
  ['3 best moments', 'Find the 3 strongest teaching moments. Make each a standalone clip under 60 seconds that starts at the beginning of a sentence and ends on a complete thought.'],
  ['Hook clip', 'Find the single clearest opening statement, 30 to 45 seconds long. Start 5 frames before the first word and add a short audio fade at the end.'],
  ['Chapters', 'Split this into chapters, one per learning objective, each with a 1-second title slate.'],
  ['Word-by-word captions', 'Add 1 to 3 words of caption at a time, synced to speech, bold white sans-serif with a black outline, centered in the lower third.'],
  ['Keyword highlights', 'In captions, show regulations, acronyms, credentials and numbers in bold accent color.'],
  ['Title and progress bar', 'Add a fixed title bar across the top 10% and a thin progress bar under it that fills left to right over the clip.'],
  ['Music ducking', 'Lower background music by 18 dB while someone is speaking and bring it back up gently in pauses.'],
  ['Clean audio', 'Normalize voice peaks to -3 dB, reduce room noise, and add 2-frame audio crossfades at every cut to remove clicks.'],
  ['Privacy sweep', 'Find every frame showing a patient face, name, wristband, chart, screen with patient data or room number. Blur or cut each one and list the timestamps.']
];
const MATRIX = {
  Layout: ['Keep 16:9 widescreen', 'Vertical 9:16 presenter lock', 'Vertical 9:16 slides over speaker', 'Vertical 9:16 triple stack', 'Picture-in-picture corner', 'Letterbox with blurred fill'],
  Pacing: ['Teaching pace (silences over 1.2 s)', 'Natural (silences over 0.6 s)', 'Fast (silences over 0.25 s)', 'Extract 3 best clips under 60 s', 'Single 45-second hook clip'],
  Captions: ['Word-by-word bold captions', 'Two-line captions on brand band', 'Keyword highlights in accent color', 'Title bar plus progress bar', 'No burned-in captions, SRT only'],
  Audio: ['Leave audio as recorded', 'Music ducking under speech', 'Normalize voice and reduce noise', 'Align multiple microphones']
};
$('#studio-library').innerHTML = STUDIO_LIBRARY.map(([t, p], i) => `<button class="lib" data-i="${i}"><b>${esc(t)}</b><span>${esc(p)}</span></button>`).join('');
$$('#studio-library .lib').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(STUDIO_LIBRARY[b.dataset.i][1]); b.classList.add('copied'); setTimeout(() => b.classList.remove('copied'), 1200); } catch { /* blocked */ }
}));
$('#studio-matrix').innerHTML = Object.entries(MATRIX).map(([col, opts]) => `<div><h3>${col}</h3>${opts.map((o, i) =>
  `<label class="check"><input type="checkbox" data-col="${col}" value="${esc(o)}" ${i < 2 ? 'checked' : ''}> ${esc(o)}</label>`).join('')}</div>`).join('');
function matrixChoices() { return Object.keys(MATRIX).map((c) => $$(`#studio-matrix input[data-col="${c}"]:checked`).map((x) => x.value)); }
function matrixCount() { const n = matrixChoices().reduce((a, c) => a * c.length, 1); $('#matrix-count').textContent = `${Math.min(n, 1000)} prompt${n === 1 ? '' : 's'}${n > 1000 ? ' (capped at 1,000)' : ''}`; }
$('#studio-matrix').addEventListener('change', matrixCount); matrixCount();
function download(name, data) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }
const PRIVACY = 'Never show patient faces, names, wristbands, charts, screens with patient data or room numbers; blur or cut them and list timestamps. Show your plan before editing; keep every change undoable.';
$('#matrix-go').addEventListener('click', () => {
  const [L, P, C, A] = matrixChoices();
  if ([L, P, C, A].some((x) => !x.length)) return alertless('Pick at least one option in each column.');
  const out = [];
  for (const l of L) for (const p of P) for (const c of C) for (const a of A) {
    if (out.length >= 1000) break;
    out.push({ id: `F4-${String(out.length + 1).padStart(4, '0')}`, layout: l, pacing: p, captions: c, audio: a, prompt: `Layout: ${l}. Pacing: ${p}. Captions: ${c}. Audio: ${a}. ${PRIVACY}` });
  }
  download(`f4-studio-prompts-${out.length}.json`, out);
});
$('#studio-pipeline').addEventListener('click', () => download('f4-vertical-pipeline.json', {
  pipeline: 'F4 Studio vertical reformat', aspect: '9:16', stages: [
    { stage: 1, name: 'Canvas', prompt: STUDIO_LIBRARY[3][1] + ' Track the presenter smoothly.' },
    { stage: 2, name: 'Trim and extract', prompt: 'Remove silences over 0.25 seconds, filler words and repeated takes; hard video cuts with 2-frame audio crossfades. Then extract the 3 best clips under 60 seconds, each starting at a sentence and ending on a complete thought.' },
    { stage: 3, name: 'Captions and graphics', prompt: STUDIO_LIBRARY[10][1] + ' ' + STUDIO_LIBRARY[11][1] + ' Add a thin progress bar along the bottom.' },
    { stage: 4, name: 'Privacy check', prompt: STUDIO_LIBRARY[15][1] }
  ] }));

// ---------- F4 Studio prompt builder ----------
function buildStudioPrompt() {
  const f = Object.fromEntries(new FormData($('#studio-form')));
  const on = (k) => $(`#studio-form [name=${k}]`).checked;
  const kinds = { training: 'a staff training module for a healthcare organization', policy: 'a policy update announcement for hospital staff', onboarding: 'a new-hire onboarding video', leadership: 'a leadership and board briefing', marketing: 'a short marketing clip for FUTURE4000, a healthcare compliance platform', podcast: 'a recorded podcast or webinar' };
  const tasks = {
    clean: 'Clean up the recording: remove filler words (um, uh, like), false starts, repeated takes and dead air. Keep the speaker\'s pacing natural and never change pitch.',
    highlights: 'Find the 3 strongest moments (clear teaching points, strong statements, practical tips) and turn each into its own standalone clip with a clean start and end.',
    reframe: 'Reframe the video and keep the active speaker centered and in focus at all times, including when they move.',
    split: 'Build a stacked layout: top 40% shows the presentation slides scaled to fit; middle 35% is a centered crop that tracks the active speaker; bottom 25% is a solid brand-color panel reserved for captions.',
    chapters: 'Split the video into clearly titled chapters, one per learning objective, with a 1-second title slate before each chapter.'
  };
  const pace = { calm: 'Keep natural pauses; only remove silences longer than 1.2 seconds, because learners need time to absorb clinical content.', natural: 'Remove silences longer than 0.6 seconds.', fast: 'Remove silences longer than 0.25 seconds and use hard cuts.', max: 'Remove every silence longer than 0.15 seconds and use hard cuts for maximum pace.' };
  const audio = { duck: 'Lower background music by 18 dB under speech and raise it gently in pauses.', normalize: 'Normalize voice peaks to -3 dB, reduce room noise, and crossfade audio 2 frames at every cut.', multi: 'Align all microphone tracks to remove echo and gate microphones that are not active.' };
  const caps = { word: `Burn in word-by-word captions: large bold sans-serif, white text with the current word highlighted in ${f.c2}, placed in the lower third, readable on a phone.`, line: `Burn in captions as full lines, maximum two rows, white text on a ${f.c1} band at 80% opacity.`, none: 'Do not burn captions into the video.' };
  const lines = [
    `You are editing ${kinds[f.kind]}${f.topic ? ` about "${f.topic}"` : ''}.`,
    '',
    `1. MAIN TASK: ${tasks[f.task]}`,
    `2. FORMAT: Final output is ${f.aspect}.${f.aspect !== '16:9' && f.task !== 'split' ? ' Reframe so the speaker and any on-screen text stay fully inside the frame.' : ''}`,
    `3. PACING: ${pace[f.pace]}`,
    `4. CAPTIONS: ${caps[f.captions]}${on('srt') ? ' Also export a matching .srt caption file.' : ''}`,
    f.length ? `5. LENGTH: Keep the final cut under ${f.length >= 60 ? `${f.length / 60} minute${f.length > 60 ? 's' : ''}` : `${f.length} seconds`}. Cut the least important material first, never the safety steps.` : '5. LENGTH: Keep whatever length the content needs; do not cut required steps.',
    f.audio ? `AUDIO: ${audio[f.audio]}` : null,
    `6. BRAND: Use ${f.c1} as the primary color and ${f.c2} as the accent for titles, bars and highlights.`,
    on('title') ? `7. TITLE CARD: Add a 2-second animated title card at the start${f.topic ? ` reading "${f.topic}"` : ''}.` : null,
    on('lower') ? '8. LOWER-THIRD: When each speaker first appears, show their name and credentials (I will confirm names before export).' : null,
    on('broll') ? '9. B-ROLL: Add B-roll that matches what is being said in the middle section. Use only generic stock footage.' : null,
    on('quiz') ? '10. END CARD: Finish with a 4-second end card: "Complete your LearnTrack quiz to earn your certificate."' : null,
    '',
    'PRIVACY RULES (always apply):',
    '- Never show patient faces, names, wristbands, charts, screens with patient data, or room numbers. If any appear, cut or blur them and list the timestamps for me.',
    '- Do not invent clinical facts or change what the speaker says.',
    '',
    'Before editing, show me your plan with timestamps. Make changes only after I approve, and keep every change undoable.'
  ].filter((l) => l !== null);
  $('#studio-out').textContent = lines.join('\n');
}
$('#studio-form').addEventListener('input', buildStudioPrompt);
$('#studio-form').addEventListener('change', buildStudioPrompt);
$('#studio-copy').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#studio-out').textContent); $('#studio-copy').textContent = 'Copied'; setTimeout(() => ($('#studio-copy').textContent = 'Copy prompt'), 1500); } catch { /* clipboard blocked */ }
});
buildStudioPrompt();

boot();
