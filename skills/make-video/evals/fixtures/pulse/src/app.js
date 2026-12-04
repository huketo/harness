import { metrics, services, weekly } from "./data.js";

const metricsEl = document.getElementById("metrics");
for (const m of metrics) {
  const card = document.createElement("article");
  card.className = "card";
  card.innerHTML = `<p class="label">${m.label}</p><p class="value" data-metric="${m.id}">${m.value}</p>`;
  metricsEl.append(card);
}

const max = Math.max(...weekly);
const points = weekly.map((v, i) => `${(i / (weekly.length - 1)) * 320},${80 - (v / max) * 70}`).join(" ");
document.getElementById("spark").innerHTML = `<polyline points="${points}" fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" />`;

const list = document.getElementById("services");
for (const s of services) {
  const item = document.createElement("li");
  item.innerHTML = `<span>${s.name}</span><span>${s.last}</span><span class="${s.ok ? "ok" : "fail"}">${s.ok ? "passed" : "failed"}</span>`;
  list.append(item);
}

const dialog = document.getElementById("settings");
const dark = document.getElementById("dark-mode");
document.getElementById("open-settings").addEventListener("click", () => dialog.showModal());
document.getElementById("close-settings").addEventListener("click", () => dialog.close());
dark.addEventListener("change", () => {
  document.documentElement.dataset.theme = dark.checked ? "dark" : "light";
});
