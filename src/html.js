// Policy bodies may be stored as HTML. This keeps a small set of formatting tags
// and drops scripts, styles, and event handlers. Plain text is left unchanged.
// The same allowlist is applied in the browser in public/app.js.

const ALLOWED = new Set(['p', 'br', 'div', 'h1', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em', 'b', 'i', 'u', 'a', 'blockquote', 'span']);
const ALIGN_TAGS = new Set(['p', 'div', 'h1', 'h2', 'h3', 'li', 'blockquote']);

function alignFromToken(token) {
  const style = /style\s*=\s*("([^"]*)"|'([^']*)')/i.exec(token);
  const css = style?.[2] || style?.[3] || '';
  const fromCss = /text-align\s*:\s*(left|center|right|justify)/i.exec(css);
  if (fromCss) return fromCss[1].toLowerCase();
  const fromAttr = /\balign\s*=\s*("?)(left|center|right|justify)\1/i.exec(token);
  return fromAttr ? fromAttr[2].toLowerCase() : '';
}
const DROP_WITH_CONTENT = new Set(['script', 'style', 'iframe', 'object', 'embed', 'noscript']);

export function looksLikeHtml(value) {
  return /<\/?[a-z][a-z0-9]*\b/i.test(String(value ?? ''));
}

function decodeEntities(value) {
  return String(value)
    .replace(/&#(\d+);/g, (_, n) => safeCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => safeCodePoint(parseInt(n, 16)))
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&amp;/gi, '&');
}

function safeCodePoint(n) {
  return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
}

function safeHref(raw) {
  const href = String(raw || '').trim();
  if (!/^(https?:\/\/|mailto:)/i.test(href)) return '';
  if (/[\s"'<>`]/.test(href)) return '';
  return href;
}

function stripWrapped(html, tag) {
  const re = new RegExp(`<\\s*${tag}\\b[^>]*>[\\s\\S]*?<\\s*/\\s*${tag}\\s*>`, 'gi');
  return html.replace(re, '');
}

export function sanitizePolicyHtml(input) {
  let html = String(input ?? '').replace(/\0/g, '').replace(/<!--[\s\S]*?-->/g, '');
  for (const tag of DROP_WITH_CONTENT) html = stripWrapped(html, tag);
  html = html.replace(/<span\b([^>]*)>([\s\S]*?)<\/span>/gi, (full, attrs, inner) => {
    const style = /style\s*=\s*("([^"]*)"|'([^']*)')/i.exec(attrs);
    const css = (style?.[2] || style?.[3] || '').toLowerCase();
    if (/font-weight\s*:\s*(bold|[6-9]00)/.test(css)) return `<strong>${inner}</strong>`;
    if (/font-style\s*:\s*italic/.test(css)) return `<em>${inner}</em>`;
    if (/text-decoration\s*:[^;]*underline/.test(css)) return `<u>${inner}</u>`;
    const size = /font-size\s*:\s*(8|9|10|11|12|14|16|18|20|24|28|32)px/.exec(css);
    if (size) return `<span style="font-size:${size[1]}px">${inner}</span>`;
    return inner;
  });

  let out = '';
  const re = /<[^>]+>|[^<]+/g;
  let match;
  while ((match = re.exec(html))) {
    const token = match[0];
    if (token[0] !== '<') {
      out += token;
      continue;
    }
    const parsed = /^<\s*(\/)?\s*([a-z0-9]+)/i.exec(token);
    if (!parsed) continue;
    const closing = Boolean(parsed[1]);
    const tag = parsed[2].toLowerCase();
    if (DROP_WITH_CONTENT.has(tag) || !ALLOWED.has(tag)) continue;
    if (closing) {
      if (tag !== 'br') out += `</${tag}>`;
      continue;
    }
    if (tag === 'br') {
      out += '<br>';
      continue;
    }
    if (tag === 'span') {
      if (closing) { out += '</span>'; continue; }
      const size = /\bstyle\s*=\s*"font-size:(8|9|10|11|12|14|16|18|20|24|28|32)px"/i.exec(token);
      if (size) out += `<span style="font-size:${size[1]}px">`;
      continue;
    }
    if (tag === 'a') {
      const hrefMatch = /\bhref\s*=\s*("([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/i.exec(token);
      const href = safeHref(hrefMatch?.[2] ?? hrefMatch?.[3] ?? hrefMatch?.[4] ?? '');
      out += href ? `<a href="${href}">` : '<a>';
      continue;
    }
    if (ALIGN_TAGS.has(tag)) {
      const align = alignFromToken(token);
      out += align && align !== 'left' ? `<${tag} style="text-align:${align}">` : `<${tag}>`;
      continue;
    }
    out += `<${tag}>`;
  }
  return out.trim();
}

export function preparePolicyBody(body) {
  const raw = String(body ?? '');
  return looksLikeHtml(raw) ? sanitizePolicyHtml(raw) : raw;
}

export function htmlToText(input = '') {
  const withBreaks = String(input)
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*\/\s*(p|div|h1|h2|h3|li|blockquote|tr|ul|ol)\s*>/gi, '\n');
  let stripped = withBreaks;
  for (const tag of DROP_WITH_CONTENT) stripped = stripWrapped(stripped, tag);
  stripped = stripped.replace(/<[^>]+>/g, '');
  return decodeEntities(stripped).replace(/\u00a0/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
