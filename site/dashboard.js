"use strict";

const sources = {
  core: ["tag-ontology", "https://api.npmjs.org/downloads/range/last-month/tag-ontology"],
  ui: ["@tag-ontology/ui", "https://api.npmjs.org/downloads/range/last-month/@tag-ontology%2Fui"],
  obsidian: ["Obsidian", "https://yulei-chen.github.io/obsidian-plugin-download-stats/#tag-ontology"],
  vscode: ["VS Code (Marketplace + Open VSX)", "https://open-vsx.org/extension/namhyeonko/tag-ontology"],
};
const byId = (id) => document.getElementById(id);
const canvas = byId("chart");
const context = canvas.getContext("2d");
const tooltip = byId("chart-tooltip");
const status = byId("chart-status");
const data = globalThis.ontologyMetrics;
const message = globalThis.siteMessage;
const controls = Array.from(document.querySelectorAll(".segments button"));
const theme = getComputedStyle(document.documentElement);
const color = (name) => theme.getPropertyValue(name).trim();
let formatter;
let duration = 30;
let grouping = "daily";
let cumulative = false;
let selected = -1;
let points = [];
let plot = { left: 0, step: 0 };

function updateFormatters() {
  const language = document.documentElement.lang;
  formatter = {
    number: new Intl.NumberFormat(language),
    day: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeZone: "UTC" }),
    axis: new Intl.DateTimeFormat(language, { month: "numeric", day: "numeric", timeZone: "UTC" }),
    stamp: new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }),
  };
}

function relativeDay(offset) {
  const day = new Date(`${data.date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + offset);
  return day.toISOString().slice(0, 10);
}

function dateLabel(first, last = first) {
  return first === last ? formatter.day.format(new Date(first)) :
    formatter.day.formatRange(new Date(first), new Date(last));
}

function formatted(value, signed = false) {
  return value == null ? "—" : (signed && value > 0 ? "+" : "") + formatter.number.format(value);
}

function cell(value, heading = false) {
  const element = document.createElement(heading ? "th" : "td");
  if (heading) element.scope = "row";
  if (value != null) element.textContent = value;
  return element;
}

function renderWeekly() {
  byId("week-dates").textContent = message("intervals", {
    recent: dateLabel(relativeDay(-7), relativeDay(-1)),
    previous: dateLabel(relativeDay(-14), relativeDay(-8)),
  });
  const body = byId("weekly");
  body.replaceChildren();
  for (const [key, [name, url]] of Object.entries(sources)) {
    const metric = data.metrics[key];
    const [recent, previous] = metric.weeks;
    const change = recent != null && previous != null ? recent - previous : null;
    const label = cell(null, true);
    const link = document.createElement("a");
    link.href = url;
    link.textContent = name;
    label.append(link);
    const delta = cell(formatted(change, true));
    if (change) delta.className = "change";
    body.insertRow().append(label, cell(formatted(recent)), cell(formatted(previous)), delta, cell(formatted(metric.total)));
  }
}

function draw() {
  if (!context || canvas.hidden || !points.length) return;
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  context.scale(ratio, ratio);
  const values = points.map(({ value }) => value ?? 0);
  const floor = Math.min(0, ...values);
  const ceiling = Math.max(1, ...values);
  const left = width < 390 ? 46 : 58;
  const top = 16;
  const frame = height - 43;
  const area = width - left - 10;
  const step = area / points.length;
  const x = (index) => left + step * (index + .5);
  const y = (value) => top + (ceiling - value) * frame / (ceiling - floor);
  plot = { left, step };
  context.font = "11px system-ui";
  context.textAlign = "right";
  const ticks = new Set([ceiling, Math.round((ceiling + floor) / 2), 0, floor]);
  for (const value of ticks) {
    if (value !== 0 && Math.abs(y(value) - y(0)) < 13) continue;
    context.fillStyle = color("--muted");
    context.fillText(formatted(value), left - 8, y(value) + 4);
    context.fillStyle = color("--line");
    context.fillRect(left, Math.round(y(value)), area, 1);
  }

  if (cumulative) {
    context.beginPath();
    context.strokeStyle = color("--accent");
    context.lineWidth = 2;
    let continuous = false;
    points.forEach(({ value }, index) => {
      if (value == null) {
        continuous = false;
        return;
      }
      if (continuous) context.lineTo(x(index), y(value));
      else context.moveTo(x(index), y(value));
      continuous = true;
    });
    context.stroke();
    points.forEach(({ value }, index) => {
      if (value == null) return;
      context.beginPath();
      context.fillStyle = color("--accent");
      context.arc(x(index), y(value), index === selected ? 4 : 2, 0, 2 * Math.PI);
      context.fill();
    });
  } else {
    const bar = Math.max(1, Math.min(34, step * .66));
    points.forEach(({ value }, index) => {
      if (value == null) return;
      context.fillStyle = color(value < 0 ? "--negative" : index === selected ? "--accent" : "--bar");
      context.fillRect(x(index) - bar / 2, Math.min(y(0), y(value)), bar, Math.max(1, Math.abs(y(0) - y(value))));
    });
  }

  const stride = Math.ceil(points.length / (width < 500 ? 4 : 7));
  context.textAlign = "center";
  context.fillStyle = color("--muted");
  points.forEach(({ first }, index) => {
    if (index % stride === 0) context.fillText(formatter.axis.format(new Date(first)), x(index), height - 5);
  });

  if (!tooltip.hidden) {
    const anchorX = x(selected);
    const anchorY = y(points[selected].value ?? 0);
    const leftEdge = anchorX + 10 + tooltip.offsetWidth <= width - 6
      ? anchorX + 10 : Math.max(6, anchorX - tooltip.offsetWidth - 10);
    const above = anchorY - tooltip.offsetHeight - 8;
    tooltip.style.left = `${leftEdge}px`;
    tooltip.style.top = `${above < 6 ? Math.min(height - tooltip.offsetHeight - 6, anchorY + 8) : above}px`;
  }
}

function showPoint(index, announce = false) {
  selected = index;
  const point = points[index];
  tooltip.hidden = !point;
  if (point) {
    const date = dateLabel(point.first, point.last);
    const value = point.value == null ? message("missing") : formatted(point.value);
    byId("chart-tooltip-date").textContent = date;
    byId("chart-tooltip-value").textContent = value;
    if (announce) status.textContent = `${date} · ${value}`;
  } else {
    status.textContent = "";
  }
  draw();
}

function pointAtPointer(event) {
  const index = Math.floor((event.offsetX - plot.left) / plot.step);
  return index >= 0 && index < points.length ? index : -1;
}

function renderChart() {
  const key = byId("metric").value;
  const metric = data.metrics[key];
  const npmCumulative = cumulative && metric.cumulative == null;
  const readings = cumulative ? metric.cumulative ?? globalThis.periodCumulative(metric.daily, data.date, duration) : metric.daily;
  const installs = key === "marketplace";
  const title = cumulative ? (npmCumulative ? "periodTotal" : installs ? "installTotal" : "downloadTotal") :
    (installs ? "installChange" : "downloadChange");
  const end = cumulative && !npmCumulative ? relativeDay(1) : data.date;
  points = globalThis.metricBuckets(readings, end, duration, grouping, cumulative);
  byId("stat-total").textContent = formatted(metric.total);
  byId("stat-recent").textContent = formatted(metric.weeks[0]);
  const recentMonth = globalThis.metricBuckets(metric.daily, data.date, 30, "daily", false).map(({ value }) => value);
  byId("stat-month").textContent = formatted(recentMonth.includes(null) ? null : recentMonth.reduce((a, b) => a + b, 0));
  byId("source-link").href = sources[key][1];
  byId("chart-title").textContent = message(title);
  const first = Object.keys(metric.cumulative ?? metric.daily).sort()[0];
  const note = [
    npmCumulative && message("periodNote"),
    metric.breakdown && metric.breakdown.marketplace != null && metric.breakdown.openvsx != null && message("vscodeBreakdown", {
      marketplace: formatted(metric.breakdown.marketplace),
      openvsx: formatted(metric.breakdown.openvsx),
    }),
    first && metric.observed && message("coverage", { range: dateLabel(first, metric.observed) }),
    !metric.available && message("sourceUnavailable"),
  ];
  byId("chart-note").textContent = note.filter(Boolean).join(" · ");
  const hasData = points.some(({ value }) => value != null);
  canvas.hidden = !hasData;
  byId("chart-empty").hidden = hasData;
  byId("chart-empty").textContent = message("empty");

  showPoint(-1);
}

function render() {
  if (!data) {
    canvas.hidden = true;
    byId("chart-empty").hidden = false;
    byId("chart-empty").textContent = message("loadError");
    return;
  }
  byId("updated").textContent = message("updated", { date: formatter.stamp.format(new Date(data.updated)) });
  renderWeekly();
  renderChart();
}

document.addEventListener("site-language-change", () => {
  updateFormatters();
  render();
});
updateFormatters();

if (data) {
  byId("metric").addEventListener("change", renderChart);
  controls.forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.days) duration = Number(button.dataset.days);
    if (button.dataset.grouping) grouping = button.dataset.grouping;
    if (button.dataset.view) cumulative = button.dataset.view === "cumulative";
    for (const item of button.parentElement.querySelectorAll("button")) {
      item.setAttribute("aria-pressed", String(item === button));
    }
    renderChart();
  }));
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch") return;
    const index = pointAtPointer(event);
    if (index !== selected) showPoint(index);
  });
  canvas.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "touch") showPoint(-1);
  });
  canvas.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") showPoint(pointAtPointer(event), true);
  });
  canvas.addEventListener("focus", () => {
    if (selected === -1) showPoint(points.findLastIndex(({ value }) => value != null), true);
  });
  canvas.addEventListener("blur", () => showPoint(-1));
  canvas.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      showPoint(-1);
      return;
    }
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const index = selected + (event.key === "ArrowLeft" ? -1 : 1);
    showPoint(Math.min(points.length - 1, Math.max(0, index)), true);
  });
  new ResizeObserver(draw).observe(byId("chart-plot"));
} else {
  byId("metric").disabled = true;
  controls.forEach((button) => { button.disabled = true; });
}
render();
