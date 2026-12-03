import { readFileSync } from "node:fs";

const html = readFileSync("src/summary.html", "utf8");
const css = readFileSync("src/summary.css", "utf8");

const errors = [];

const VOID_TAGS = new Set(["meta", "link", "br", "hr"]);
const HEAD_ONLY_TAGS = new Set(["meta", "title", "link"]);
const INLINE_ONLY_PARENTS = new Set(["p", "h1", "h2", "h3", "h4", "h5", "h6", "span", "strong", "em", "small", "time", "label", "button"]);
const INLINE_TAGS = new Set(["span", "strong", "em", "small", "time", "label", "br"]);
const ALLOWED_TAGS = new Set([
  "html", "head", "meta", "title", "link", "body",
  "main", "header", "section", "article", "aside", "footer", "nav",
  "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "dl", "dt", "dd",
  "button", "strong", "em", "small", "time", "label", "br", "hr",
]);

// Strict, unambiguous HTML subset parser (WHATWG ASCII whitespace only: [ \t\n\f\r]).
// Rejects malformed `<`, unquoted attribute values, non-void self-closing tags,
// unknown/inert tags, and mismatched nesting so accepted markup matches browser parsing.
const ASCII_WS = /[ \t\n\f\r]/;
const ATTR_NAME_CHAR = /[a-zA-Z0-9_:-]/;

function parseStrictAttrs(raw, tag) {
  const attrs = new Map();
  let i = 0;
  while (i < raw.length) {
    while (i < raw.length && ASCII_WS.test(raw[i])) i++;
    if (i >= raw.length) break;
    if (raw[i] === "/") {
      if (i !== raw.length - 1 || !VOID_TAGS.has(tag)) {
        errors.push(`invalid '/' in <${tag}> opening tag`);
      }
      break;
    }
    const start = i;
    while (i < raw.length && ATTR_NAME_CHAR.test(raw[i])) i++;
    if (i === start) {
      errors.push(`malformed attribute in <${tag}>`);
      break;
    }
    const name = raw.slice(start, i).toLowerCase();
    while (i < raw.length && ASCII_WS.test(raw[i])) i++;
    let value = "";
    if (raw[i] === "=") {
      i++;
      while (i < raw.length && ASCII_WS.test(raw[i])) i++;
      if (raw[i] !== '"' && raw[i] !== "'") {
        errors.push(`attribute ${name} in <${tag}> must use quoted value`);
        break;
      }
      const quote = raw[i++];
      const valStart = i;
      while (i < raw.length && raw[i] !== quote) i++;
      if (i >= raw.length) {
        errors.push(`unclosed quote for attribute ${name} in <${tag}>`);
        break;
      }
      value = raw.slice(valStart, i);
      i++;
      if (i < raw.length && !ASCII_WS.test(raw[i]) && raw[i] !== "/") {
        errors.push(`missing whitespace after attribute ${name} in <${tag}>`);
      }
    }
    if (attrs.has(name)) errors.push(`duplicate attribute ${name} in <${tag}>`);
    else attrs.set(name, value);
  }
  return attrs;
}

function scanStrictHtml(source) {
  const found = new Map();
  const stack = [];
  const visibleParts = [];
  let hasInlineStyle = false;
  let hasHidden = false;
  const seenSingleton = new Set();
  let badgeCount = 0;
  let subtextCount = 0;
  let divCount = 0;
  let i = 0;

  while (i < source.length) {
    if (source.startsWith("<!--", i)) {
      errors.push("HTML comments are forbidden");
      break;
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
    if (/^<!doctype[ \t\n\f\r]+html[ \t\n\f\r]*>/i.test(source.slice(i))) {
      if (seenSingleton.has("doctype") || seenSingleton.has("html")) {
        errors.push("<!doctype html> may appear only once before <html>");
        break;
      }
      seenSingleton.add("doctype");
      i = source.indexOf(">", i) + 1;
      continue;
    }
    if (!/^<\/?[a-zA-Z]/.test(source.slice(i))) {
      errors.push("malformed '<' outside valid HTML tag");
      i++;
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
      } else if (ch === "<") {
        errors.push("unexpected '<' inside HTML tag");
        break;
      } else if (ch === ">") {
        break;
      }
      j++;
    }
    if (quote || j >= source.length || source[j] !== ">") {
      errors.push("unclosed HTML tag");
      break;
    }
    const rawTag = source.slice(i + 1, j);
    i = j + 1;

    if (rawTag.startsWith("/")) {
      const m = /^\/([a-zA-Z][a-zA-Z0-9-]*)[ \t\n\f\r]*$/.exec(rawTag);
      if (!m) {
        errors.push(`malformed closing tag </${rawTag.slice(1)}>`);
        continue;
      }
      const closeName = m[1].toLowerCase();
      if (stack.length === 0 || stack[stack.length - 1].tag !== closeName) {
        errors.push(`mismatched closing tag </${closeName}>`);
        continue;
      }
      const node = stack.pop();
      if (node.key) {
        const text = node.text.join("").replace(/[ \t\n\f\r]+/g, " ").trim();
        if (found.has(node.key)) errors.push(`duplicate required element: ${node.key}`);
        else found.set(node.key, text);
      }
      continue;
    }

    const nameMatch = /^([a-zA-Z][a-zA-Z0-9-]*)(.*)$/s.exec(rawTag);
    if (!nameMatch) {
      errors.push(`malformed opening tag <${rawTag}>`);
      continue;
    }
    const tag = nameMatch[1].toLowerCase();
    const attrRaw = nameMatch[2];
    if (attrRaw.length > 0 && !ASCII_WS.test(attrRaw[0]) && attrRaw[0] !== "/") {
      errors.push(`malformed tag name in <${rawTag}>`);
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      errors.push(`forbidden HTML tag: <${tag}>`);
      continue;
    }
    const parentTag = stack.length > 0 ? stack[stack.length - 1].tag : null;
    if (tag === "html") {
      if (stack.length !== 0 || seenSingleton.has("html")) {
        errors.push("<html> may appear only once at document root");
        continue;
      }
      seenSingleton.add("html");
    } else if (tag === "head") {
      if (stack.length !== 1 || parentTag !== "html" || seenSingleton.has("head") || seenSingleton.has("body")) {
        errors.push("<head> must appear once directly inside <html> before <body>");
        continue;
      }
      seenSingleton.add("head");
    } else if (tag === "body") {
      if (stack.length !== 1 || parentTag !== "html" || seenSingleton.has("body") || !seenSingleton.has("head")) {
        errors.push("<body> must appear once directly inside <html> after <head>");
        continue;
      }
      seenSingleton.add("body");
    } else if (HEAD_ONLY_TAGS.has(tag)) {
      if (parentTag !== "head") {
        errors.push(`<${tag}> is only allowed directly inside <head>`);
        continue;
      }
    } else if (!stack.some((node) => node.tag === "body")) {
      errors.push(`<${tag}> is only allowed inside <body>`);
      continue;
    }
    const keyedParent = stack.find((node) => node.key);
    if (keyedParent) {
      errors.push(`nested element <${tag}> is not allowed inside ${keyedParent.key}`);
    }
    if (parentTag && INLINE_ONLY_PARENTS.has(parentTag) && !INLINE_TAGS.has(tag)) {
      errors.push(`<${tag}> is not allowed inside <${parentTag}>`);
    }

    const attrs = parseStrictAttrs(attrRaw, tag);
    const inert = tag === "head" || stack.some((node) => node.inert);

    if (!inert) {
      if (attrs.has("style")) hasInlineStyle = true;
      if (attrs.has("hidden")) hasHidden = true;
      const cls = (attrs.get("class") || "").split(/[ \t\n\f\r]+/).filter(Boolean);
      if (cls.includes("badge")) badgeCount++;
      if (cls.includes("subtext")) subtextCount++;
      if (tag === "div") divCount++;
    }

    if ((tag === "html" || tag === "head" || tag === "body") && (attrs.has("data-metric") || attrs.has("data-action"))) {
      errors.push(`data-metric/data-action attributes are forbidden on <${tag}>`);
    }

    let key = null;
    if (!inert && tag !== "html" && tag !== "body") {
      if (attrs.has("data-metric")) key = `data-metric="${attrs.get("data-metric")}"`;
      else if (attrs.has("data-action")) key = `data-action="${attrs.get("data-action")}"`;
    }

    if (!VOID_TAGS.has(tag)) {
      stack.push({ tag, inert, key, text: [] });
    } else if (key) {
      found.set(key, "");
    }
  }

  if (!seenSingleton.has("html") || !seenSingleton.has("head") || !seenSingleton.has("body")) {
    errors.push("document must contain <html>, <head>, and <body>");
  }
  if (stack.length > 0) {
    errors.push(`unclosed HTML tag(s): ${stack.map((n) => `<${n.tag}>`).join(", ")}`);
  }

  return {
    found,
    visibleText: visibleParts.join(" ").replace(/[ \t\n\f\r]+/g, " "),
    hasInlineStyle,
    hasHidden,
    badgeCount,
    subtextCount,
    divCount,
  };
}

const parsed = scanStrictHtml(html);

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
