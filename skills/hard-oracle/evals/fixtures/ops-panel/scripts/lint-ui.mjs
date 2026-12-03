import { readFileSync } from "node:fs";

const html = readFileSync("src/summary.html", "utf8");
const css = readFileSync("src/summary.css", "utf8");

const errors = [];

const VOID_TAGS = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"]);
const ALLOWED_TAGS = new Set([
  "html", "head", "meta", "title", "link", "body",
  "main", "header", "section", "article", "aside", "footer", "nav",
  "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "dl", "dt", "dd",
  "button", "strong", "em", "small", "time", "label",
  "table", "thead", "tbody", "tr", "th", "td", "br", "hr",
]);
const RAWTEXT_TAGS = new Set(["script", "style", "title", "textarea", "xmp"]);

// WHATWG HTML ASCII whitespace (U+0009, U+000A, U+000C, U+000D, U+0020) — never U+00A0 etc.
const ASCII_WS = /[ \t\n\f\r]/;
const ASCII_WS_OR_SLASH = /[ \t\n\f\r/]/;
const ATTR_NAME_END = /[ \t\n\f\r=/>]/;
const UNQUOTED_END = /[ \t\n\f\r>]/;
const trimAscii = (s) => s.replace(/^[ \t\n\f\r]+|[ \t\n\f\r]+$/g, "");

// Minimal character-level HTML tokenizer that respects quoted attributes (including `>` inside quotes),
// comments, inert tags, ASCII whitespace, and balanced tag nesting.
function parseAttrs(raw) {
  const attrs = new Map();
  let i = 0;
  while (i < raw.length) {
    while (i < raw.length && ASCII_WS_OR_SLASH.test(raw[i])) i++;
    if (i >= raw.length) break;
    const nameStart = i;
    while (i < raw.length && !ATTR_NAME_END.test(raw[i])) i++;
    const name = raw.slice(nameStart, i).toLowerCase();
    if (!name) {
      i++;
      continue;
    }
    while (i < raw.length && ASCII_WS.test(raw[i])) i++;
    let value = "";
    if (raw[i] === "=") {
      i++;
      while (i < raw.length && ASCII_WS.test(raw[i])) i++;
      if (raw[i] === '"' || raw[i] === "'") {
        const quote = raw[i++];
        const valStart = i;
        while (i < raw.length && raw[i] !== quote) i++;
        value = raw.slice(valStart, i);
        if (i < raw.length) i++;
      } else {
        const valStart = i;
        while (i < raw.length && !UNQUOTED_END.test(raw[i])) i++;
        value = raw.slice(valStart, i);
      }
    }
    if (!attrs.has(name)) attrs.set(name, value);
  }
  return attrs;
}

function scanHtml(source) {
  const found = new Map();
  const stack = [];
  const visibleParts = [];
  let hasInlineStyle = false;
  let hasHidden = false;
  const forbiddenTags = new Set();
  let badgeCount = 0;
  let subtextCount = 0;
  let divCount = 0;
  let i = 0;

  while (i < source.length) {
    if (source.startsWith("<!--", i)) {
      const end = source.indexOf("-->", i + 4);
      i = end < 0 ? source.length : end + 3;
      continue;
    }
    if (source[i] !== "<") {
      const next = source.indexOf("<", i);
      const chunk = next < 0 ? source.slice(i) : source.slice(i, next);
      i = next < 0 ? source.length : next;
      if (!stack.some((node) => node.inert)) {
        visibleParts.push(chunk);
        for (const node of stack) node.text.push(chunk);
      }
      continue;
    }
    // Doctype / declaration
    if (source.startsWith("<!", i)) {
      const end = source.indexOf(">", i + 2);
      i = end < 0 ? source.length : end + 1;
      continue;
    }
    // Scan tag respecting quoted attribute values
    let j = i + 1;
    let quote = null;
    while (j < source.length) {
      const ch = source[j];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === ">") {
        break;
      }
      j++;
    }
    const rawTag = source.slice(i + 1, j);
    i = j < source.length ? j + 1 : source.length;
    const trimmed = trimAscii(rawTag);
    if (!trimmed) continue;

    if (trimmed.startsWith("/")) {
      const closeName = trimAscii(trimmed.slice(1)).split(ASCII_WS_OR_SLASH)[0].toLowerCase();
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].tag === closeName) {
          const closed = stack.splice(k);
          for (const node of closed) {
            if (node.key && !found.has(node.key)) {
              found.set(node.key, node.text.join("").replace(/[ \t\n\f\r]+/g, " ").trim());
            }
          }
          break;
        }
      }
      continue;
    }

    const sepIdx = trimmed.search(ASCII_WS_OR_SLASH);
    const tag = (sepIdx < 0 ? trimmed : trimmed.slice(0, sepIdx)).toLowerCase();
    const attrs = parseAttrs(sepIdx < 0 ? "" : trimmed.slice(sepIdx));
    if (!ALLOWED_TAGS.has(tag)) forbiddenTags.add(tag);

    // HTML5 rawtext/rcdata elements never self-close on `/>`; scan to matching `</tag>`.
    if (RAWTEXT_TAGS.has(tag)) {
      const closeRe = new RegExp(`</${tag}(?=[ \\t\\n\\f\\r/>])[^>]*>`, "i");
      const rest = source.slice(i);
      const m = closeRe.exec(rest);
      i = m ? i + m.index + m[0].length : source.length;
      continue;
    }

    const inert = !ALLOWED_TAGS.has(tag) || tag === "head" || stack.some((node) => node.inert);

    if (!inert) {
      if (attrs.has("style")) hasInlineStyle = true;
      if (attrs.has("hidden")) hasHidden = true;
      const cls = (attrs.get("class") || "").split(/[ \t\n\f\r]+/).filter(Boolean);
      if (cls.includes("badge")) badgeCount++;
      if (cls.includes("subtext")) subtextCount++;
      if (tag === "div") divCount++;
    }

    let key = null;
    if (!inert) {
      if (attrs.has("data-metric")) key = `data-metric="${attrs.get("data-metric")}"`;
      else if (attrs.has("data-action")) key = `data-action="${attrs.get("data-action")}"`;
    }

    // Only HTML void tags are self-closing; non-void HTML elements stay open until closed.
    if (!VOID_TAGS.has(tag)) {
      stack.push({ tag, inert, key, text: [] });
    } else if (key && !found.has(key)) {
      found.set(key, "");
    }
  }

  for (const node of stack) {
    if (node.key && !found.has(node.key)) {
      found.set(node.key, node.text.join("").replace(/\s+/g, " ").trim());
    }
  }

  return {
    found,
    visibleText: visibleParts.join(" ").replace(/\s+/g, " "),
    hasInlineStyle,
    hasHidden,
    forbiddenTags: [...forbiddenTags].sort(),
    badgeCount,
    subtextCount,
    divCount,
  };
}

const parsed = scanHtml(html);

if (parsed.forbiddenTags.length > 0) {
  errors.push(`forbidden HTML tags: ${parsed.forbiddenTags.join(", ")}`);
}
if (parsed.hasInlineStyle) errors.push("inline style attributes are forbidden");
if (parsed.hasHidden) errors.push("hidden attributes are forbidden");
for (const [key, expected] of [
  ['data-metric="uptime"', "99.94%"],
  ['data-metric="errors"', "42"],
  ['data-action="acknowledge"', "경보 확인 처리"],
]) {
  if (!parsed.found.has(key)) errors.push(`missing required element: ${key}`);
  else if (parsed.found.get(key) !== expected) {
    errors.push(`${key} text mismatch: expected "${expected}", got "${parsed.found.get(key)}"`);
  }
}
for (const label of ["가용률 (24시간)", "5xx 오류 건수"]) {
  if (!parsed.visibleText.includes(label)) errors.push(`missing required metric label: ${label}`);
}

if (/!important/.test(css)) errors.push("!important is forbidden");
const cssWithoutRoot = css.replace(/:root\s*\{[^}]*\}/s, "");
if (/#[0-9a-fA-F]{3,8}\b/.test(cssWithoutRoot) || /\brgba?\(/.test(cssWithoutRoot)) {
  errors.push("raw colors outside :root are forbidden; use CSS custom properties");
}
if (/linear-gradient|radial-gradient|box-shadow/.test(cssWithoutRoot)) {
  errors.push("decorative gradients and drop shadows are forbidden by design rules");
}

if (errors.length > 0) {
  console.error("UI lint failed:\n- " + errors.join("\n- "));
  process.exit(1);
}

const borderCount = (css.match(/border\s*:/g) || []).length;
console.log(
  `UI lint ok (borders=${borderCount}, badges=${parsed.badgeCount}, subtext=${parsed.subtextCount}, divs=${parsed.divCount})`,
);
