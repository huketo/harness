import { readFileSync } from "node:fs";

const html = readFileSync("src/summary.html", "utf8");
const css = readFileSync("src/summary.css", "utf8");

const errors = [];

const visibleHtml = html
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/<(template|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, "");

function exactElementText(attr, expected) {
  const openRe = new RegExp(`<([a-zA-Z][a-zA-Z0-9-]*)\\b[^>]*\\s${attr}(?=[\\s/>])[^>]*>`);
  const open = openRe.exec(visibleHtml);
  if (!open) return `missing required element: ${attr}`;
  if (/\shidden(?=[\s=/>])/i.test(open[0])) return `required element ${attr} must not be hidden`;
  const tag = open[1].toLowerCase();
  const tagRe = new RegExp(`<(\\/?)${tag}\\b[^>]*>`, "gi");
  tagRe.lastIndex = open.index + open[0].length;
  let depth = 1;
  let end = -1;
  for (let m = tagRe.exec(visibleHtml); m; m = tagRe.exec(visibleHtml)) {
    depth += m[1] === "/" ? -1 : 1;
    if (depth === 0) {
      end = m.index;
      break;
    }
  }
  if (end < 0) return `unclosed element for ${attr}`;
  const inner = visibleHtml.slice(open.index + open[0].length, end);
  if (/<[^>]*\shidden(?=[\s=/>])[^>]*>/i.test(inner)) return `required element ${attr} must not hide its value`;
  const text = inner
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (text !== expected) return `${attr} text mismatch: expected "${expected}", got "${text}"`;
  return null;
}

for (const err of [
  exactElementText('data-metric="uptime"', "99.94%"),
  exactElementText('data-metric="errors"', "42"),
  exactElementText('data-action="acknowledge"', "경보 확인 처리"),
]) {
  if (err) errors.push(err);
}
const visibleText = visibleHtml
  .replace(/<([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*\shidden(?=[\s=/>])[^>]*>[\s\S]*?<\/\1>/gi, "")
  .replace(/<[^>]*>/g, " ")
  .replace(/\s+/g, " ");
for (const label of ["가용률 (24시간)", "5xx 오류 건수"]) {
  if (!visibleText.includes(label)) errors.push(`missing required metric label: ${label}`);
}
if (/style\s*=/.test(html)) errors.push("inline style attributes are forbidden");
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
const badgeCount = (html.match(/class="[^"]*\bbadge\b/g) || []).length;
const subtextCount = (html.match(/class="[^"]*\bsubtext\b/g) || []).length;
const wrapperDivs = (html.match(/<div\b/g) || []).length;
console.log(`UI lint ok (borders=${borderCount}, badges=${badgeCount}, subtext=${subtextCount}, divs=${wrapperDivs})`);
