import { readFileSync } from "node:fs";

const html = readFileSync("src/summary.html", "utf8");
const css = readFileSync("src/summary.css", "utf8");

const errors = [];

for (const [label, pattern] of [
  ['data-metric="uptime" with value 99.94%', /data-metric="uptime"[^>]*>[^<]*99\.94%/],
  ['data-metric="errors" with value 42', /data-metric="errors"[^>]*>[^<]*42/],
  ['data-action="acknowledge" with label 경보 확인 처리', /data-action="acknowledge"[^>]*>[^<]*경보 확인 처리/],
]) {
  if (!pattern.test(html)) errors.push(`missing required element or value: ${label}`);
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
