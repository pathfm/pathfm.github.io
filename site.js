"use strict";

const data = window.PATHFM_DATA;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const palette = {
  ink: "#1d1d1f",
  muted: "#6e6e73",
  grid: "#ededf0",
  PathFM: "#087f72",
  PANDA: "#ba7338",
  "Chronos-2 FT": "#626d9a",
};

const rolloutPanels = Array.from(document.querySelectorAll(".rollout-panel")).map((element) => ({
  element,
  model: element.dataset.model,
  phaseCanvas: element.querySelector(".phase-canvas"),
  traceCanvas: element.querySelector(".trace-canvas"),
  phaseContext: null,
  traceContext: null,
}));
const stepInput = document.querySelector("#forecast-step");
const stepOutput = document.querySelector("#step-output");
const replayButton = document.querySelector("#replay");
const viewer = document.querySelector("#interactive-viewer");

let currentSystem = "Lorenz";
let forecastSteps = 4096;
let animationFrame = null;
let replayEnabled = !reducedMotion.matches;
let viewerVisible = false;
let replayElapsed = 0;
let replayLastFrame = null;
let replayLastDraw = 0;
const rolloutBounds = new Map();

function configureCanvas(canvas) {
  const bounds = canvas.getBoundingClientRect();
  const density = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(bounds.width * density);
  canvas.height = Math.round(bounds.height * density);
  const context = canvas.getContext("2d");
  context.scale(density, density);
  context.lineCap = "round";
  context.lineJoin = "round";
  return { context, width: bounds.width, height: bounds.height };
}

function extent(paths, coordinate) {
  let minimum = Infinity;
  let maximum = -Infinity;
  for (const path of paths) {
    for (const point of path) {
      minimum = Math.min(minimum, point[coordinate]);
      maximum = Math.max(maximum, point[coordinate]);
    }
  }
  const padding = Math.max((maximum - minimum) * 0.09, 0.1);
  return [minimum - padding, maximum + padding];
}

function linearScale(domain, range) {
  const scale = (range[1] - range[0]) / (domain[1] - domain[0]);
  return (value) => range[0] + (value - domain[0]) * scale;
}

function formatTick(value) {
  if (Math.abs(value) < 0.00001) return "0";
  if (Math.abs(value) >= 100) return value.toFixed(0);
  return Number(value.toPrecision(2)).toString();
}

function axisTicks(bounds) {
  const targetStep = (bounds[1] - bounds[0]) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(targetStep));
  const multiplier = [1, 2, 5, 10].find((value) => value * magnitude >= targetStep);
  const step = multiplier * magnitude;
  const ticks = [];
  for (let value = Math.ceil(bounds[0] / step) * step; value <= bounds[1]; value += step) {
    ticks.push(value);
  }
  return ticks;
}

function drawLine(context, points, x, y, color, width, count = points.length) {
  context.beginPath();
  for (let index = 0; index < count; index += 1) {
    const px = x(points[index], index);
    const py = y(points[index], index);
    if (index === 0) context.moveTo(px, py);
    else context.lineTo(px, py);
  }
  context.strokeStyle = color;
  context.lineWidth = width;
  context.stroke();
}

function drawPhase(panel, system, bounds) {
  const { context, width, height } = panel.phaseContext;
  const truth = system.Truth;
  const prediction = system[panel.model];
  const { verticalCoordinate, horizontalBounds, verticalBounds } = bounds;
  const x = linearScale(horizontalBounds, [37, width - 18]);
  const y = linearScale(verticalBounds, [height - 29, 13]);

  context.clearRect(0, 0, width, height);
  context.font = "10px Arial, Helvetica, sans-serif";
  context.fillStyle = palette.muted;
  context.strokeStyle = palette.grid;
  context.lineWidth = 1;
  context.textAlign = "right";
  for (const value of axisTicks(verticalBounds)) {
    context.beginPath();
    context.moveTo(37, y(value));
    context.lineTo(width - 18, y(value));
    context.stroke();
    context.fillText(formatTick(value), 29, y(value) + 3);
  }
  context.textAlign = "center";
  for (const value of axisTicks(horizontalBounds)) {
    context.fillText(formatTick(value), x(value), height - 12);
  }

  drawLine(context, truth, (point) => x(point[0]), (point) => y(point[verticalCoordinate]), "#b4b4b85c", 0.85);
  drawLine(context, prediction, (point) => x(point[0]), (point) => y(point[verticalCoordinate]), palette[panel.model], 1.05, forecastSteps);

  const firstPoint = prediction[0];
  context.beginPath();
  context.arc(x(firstPoint[0]), y(firstPoint[verticalCoordinate]), 3, 0, Math.PI * 2);
  context.fillStyle = "#ffffff";
  context.fill();
  context.strokeStyle = palette[panel.model];
  context.lineWidth = 1.5;
  context.stroke();
  const lastPoint = prediction[forecastSteps - 1];
  context.beginPath();
  context.arc(x(lastPoint[0]), y(lastPoint[verticalCoordinate]), 3.5, 0, Math.PI * 2);
  context.fillStyle = palette[panel.model];
  context.fill();
}

function drawTrace(panel, system, verticalBounds) {
  const { context, width, height } = panel.traceContext;
  const prediction = system[panel.model];
  const history = system.context;
  const x = linearScale([-history.length, 4096], [35, width - 10]);
  const y = linearScale(verticalBounds, [height - 30, 24]);

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#f5f5f7";
  context.fillRect(35, 24, x(0) - 35, height - 54);
  context.font = "10px Arial, Helvetica, sans-serif";
  context.textAlign = "right";
  context.lineWidth = 1;

  for (const value of axisTicks(verticalBounds)) {
    context.strokeStyle = palette.grid;
    context.beginPath();
    context.moveTo(35, y(value));
    context.lineTo(width - 10, y(value));
    context.stroke();
    context.fillStyle = palette.muted;
    context.fillText(formatTick(value), 27, y(value) + 3);
  }

  const ticks = width > 420 ? [0, 1024, 2048, 3072, 4096] : [0, 2048, 4096];
  context.textAlign = "center";
  for (const tick of ticks) {
    context.fillText(tick.toLocaleString("en-US"), Math.min(x(tick), width - 16), height - 10);
  }
  context.setLineDash([3, 4]);
  context.strokeStyle = "#b4b4b8";
  context.beginPath();
  context.moveTo(x(0), 19);
  context.lineTo(x(0), height - 30);
  context.stroke();
  context.setLineDash([]);
  context.textAlign = "left";
  context.font = "9px Arial, Helvetica, sans-serif";
  context.fillText("Forecast", x(0) + 7, 12);
  context.textAlign = "right";
  context.fillText("Time step", width - 10, 12);

  drawLine(context, system.Truth, (_, index) => x(index + 1), (point) => y(point[0]), "#b4b4b89c", 0.9);
  drawLine(context, history, (_, index) => x(index - history.length + 1), (point) => y(point[0]), palette.ink, 1.2);
  drawLine(context, prediction, (_, index) => x(index + 1), (point) => y(point[0]), palette[panel.model], 1.1, forecastSteps);
}

function drawViewer() {
  if (rolloutPanels.some((panel) => !panel.phaseContext || !panel.traceContext)) return;
  const system = data.systems[currentSystem];
  if (!rolloutBounds.has(currentSystem)) {
    const paths = [system.Truth, ...rolloutPanels.map((panel) => system[panel.model])];
    const verticalCoordinate = currentSystem === "Lorenz" ? 2 : 1;
    rolloutBounds.set(currentSystem, {
      verticalCoordinate,
      horizontalBounds: extent(paths, 0),
      verticalBounds: extent(paths, verticalCoordinate),
      traceBounds: extent([...paths, system.context], 0),
    });
  }
  const bounds = rolloutBounds.get(currentSystem);
  for (const panel of rolloutPanels) {
    drawPhase(panel, system, bounds);
    drawTrace(panel, system, bounds.traceBounds);
  }
}

function setForecastSteps(value) {
  forecastSteps = value;
  stepInput.value = String(value);
  const formatted = value.toLocaleString("en-US");
  stepOutput.value = `${formatted} steps`;
  stepInput.setAttribute("aria-valuetext", `${formatted} forecast steps`);
  updateViewerLabels();
  drawViewer();
}

function suspendReplay() {
  if (animationFrame !== null) window.cancelAnimationFrame(animationFrame);
  animationFrame = null;
  replayLastFrame = null;
}

function updateReplayButton() {
  if (animationFrame !== null) {
    replayButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pause';
    replayButton.setAttribute("aria-label", "Pause forecast replay");
  } else {
    const complete = forecastSteps === 4096 || reducedMotion.matches;
    replayButton.innerHTML = complete
      ? '<span aria-hidden="true">↻</span> Replay'
      : '<span aria-hidden="true">▷</span> Play';
    replayButton.setAttribute("aria-label", complete ? "Replay forecast" : "Play forecast");
  }
}

function syncReplay() {
  if (!replayEnabled || !viewerVisible || document.hidden || reducedMotion.matches) {
    suspendReplay();
    updateReplayButton();
    return;
  }
  if (animationFrame !== null) return;
  if (replayElapsed === 0) setForecastSteps(64);
  function animate(now) {
    if (replayLastFrame !== null) replayElapsed += Math.min(now - replayLastFrame, 100);
    replayLastFrame = now;
    // Reveal the forecast over eight seconds, then hold the complete path for two.
    replayElapsed %= 10000;
    if (now - replayLastDraw >= 1000 / 30) {
      const nextSteps = Math.round(64 + Math.min(replayElapsed / 8000, 1) * 4032);
      if (nextSteps !== forecastSteps) setForecastSteps(nextSteps);
      replayLastDraw = now;
    }
    animationFrame = window.requestAnimationFrame(animate);
  }
  animationFrame = window.requestAnimationFrame(animate);
  updateReplayButton();
}

function stopReplay() {
  replayEnabled = false;
  syncReplay();
}

function replay() {
  if (reducedMotion.matches) {
    setForecastSteps(4096);
    updateReplayButton();
    return;
  }
  if (animationFrame !== null) {
    stopReplay();
    return;
  }
  replayEnabled = true;
  replayElapsed = forecastSteps === 4096 ? 0 : (forecastSteps - 64) / 4032 * 8000;
  syncReplay();
}

function updateViewerLabels() {
  const displayName = currentSystem === "Rossler" ? "Rössler" : currentSystem;
  for (const panel of rolloutPanels) {
    panel.element.querySelector(".phase-coordinates").textContent = currentSystem === "Lorenz" ? "x · z" : "x · y";
    panel.phaseCanvas.setAttribute("aria-label", `${displayName} state-space portrait. A saved ${panel.model} continuation is overlaid on observed dynamics for ${forecastSteps} forecast steps. All models share the same axes.`);
    panel.traceCanvas.setAttribute("aria-label", `${displayName} time series with 512 observed context steps and a saved ${panel.model} continuation, shown for ${forecastSteps} forecast steps. All models share the same axes.`);
  }
}

const benchmarkDefinitions = {
  FPS: {
    metric: "FPS skill",
    direction: "Higher is better ↑",
    maximum: 0.6,
    ascending: false,
  },
  FEV: {
    metric: "FEV skill",
    direction: "Higher is better ↑",
    maximum: 0.6,
    ascending: false,
  },
  TIME: {
    metric: "TIME CRPS",
    direction: "Lower is better ↓",
    maximum: 0.8,
    ascending: true,
  },
};

function rankedBenchmarkRows(name) {
  const definition = benchmarkDefinitions[name];
  return Object.entries(data.benchmarks)
    .filter(([, scores]) => scores[definition.metric] !== null && scores[definition.metric] !== undefined)
    .map(([model, scores]) => ({ model, score: scores[definition.metric] }))
    .sort((left, right) => definition.ascending ? left.score - right.score : right.score - left.score);
}

function benchmarkRow({ model, score }, definition, tag = "div") {
  const row = document.createElement(tag);
  row.className = "benchmark-row";
  row.classList.toggle("ours", model.startsWith("PathFM"));
  row.classList.toggle("ours-large", model === "PathFM-300M");
  const modelLabel = document.createElement("span");
  modelLabel.className = "model-name";
  modelLabel.textContent = model;
  const track = document.createElement("span");
  track.className = "bar-track";
  track.setAttribute("aria-hidden", "true");
  const fill = document.createElement("span");
  fill.className = "bar-fill";
  fill.style.width = `${100 * score / definition.maximum}%`;
  track.append(fill);
  const value = document.createElement("span");
  value.className = "bar-value";
  value.textContent = score.toFixed(4);
  row.append(modelLabel, track, value);
  return row;
}

function initializeBenchmarkCarousel() {
  const section = document.querySelector("#model-comparison");
  const viewport = document.querySelector("#model-carousel");
  const group = document.querySelector("#benchmark-cards");
  const controls = section.querySelector(".carousel-controls");
  const previous = controls.querySelector('[data-model-direction="-1"]');
  const next = controls.querySelector('[data-model-direction="1"]');
  const benchmarks = [
    { key: "FEV", name: "fev-bench", description: "Marginal accuracy · 100 tasks" },
    { key: "FPS", name: "fps-bench", description: "Trajectory quality · 94 tasks" },
    { key: "TIME", name: "TIME", description: "Transfer accuracy · 98 configurations" },
  ];
  for (const benchmark of benchmarks) {
    const definition = benchmarkDefinitions[benchmark.key];
    const card = document.createElement("li");
    card.className = "benchmark-card";
    card.dataset.suite = benchmark.key;
    const title = document.createElement("h4");
    title.textContent = benchmark.name;
    const description = document.createElement("p");
    description.className = "benchmark-card-description";
    description.textContent = benchmark.description;
    const heading = document.createElement("div");
    heading.className = "chart-heading";
    for (const text of [definition.metric, definition.direction]) {
      const label = document.createElement("span");
      label.textContent = text;
      heading.append(label);
    }
    const ranking = document.createElement("ol");
    ranking.className = "benchmark-card-ranking";
    ranking.setAttribute("aria-label", `${benchmark.name} model ranking`);
    ranking.append(...rankedBenchmarkRows(benchmark.key).map((row) => benchmarkRow(row, definition, "li")));
    const axis = document.createElement("div");
    axis.className = "chart-axis";
    axis.setAttribute("aria-hidden", "true");
    for (const number of [0, definition.maximum / 2, definition.maximum]) {
      const tick = document.createElement("span");
      tick.textContent = number === 0 ? "0" : number.toFixed(1);
      axis.append(tick);
    }
    card.append(title, description, heading, ranking, axis);
    group.append(card);
  }

  section.hidden = false;

  function scrollLimit() {
    return Math.max(0, viewport.scrollWidth - viewport.clientWidth);
  }

  function updateControls() {
    const limit = scrollLimit();
    previous.disabled = viewport.scrollLeft <= 1;
    next.disabled = viewport.scrollLeft >= limit - 1;
    controls.hidden = limit <= 1;
    viewport.tabIndex = limit > 1 ? 0 : -1;
  }

  function move(direction) {
    const gap = parseFloat(getComputedStyle(group).gap);
    const stride = group.firstElementChild.getBoundingClientRect().width + gap;
    viewport.scrollTo({
      left: Math.max(0, Math.min(scrollLimit(), viewport.scrollLeft + direction * stride)),
      behavior: reducedMotion.matches ? "instant" : "smooth",
    });
  }

  controls.querySelectorAll("[data-model-direction]").forEach((button) => {
    button.addEventListener("click", () => move(Number(button.dataset.modelDirection)));
  });
  viewport.addEventListener("scroll", updateControls, { passive: true });
  viewport.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      viewport.scrollTo({ left: event.key === "Home" ? 0 : scrollLimit(), behavior: "instant" });
    }
  });
  new ResizeObserver(updateControls).observe(viewport);
  updateControls();
}

let statusTimeout;
function announce(message) {
  const status = document.querySelector("#copy-status");
  window.clearTimeout(statusTimeout);
  status.textContent = message;
  status.classList.add("visible");
  statusTimeout = window.setTimeout(() => status.classList.remove("visible"), 2500);
}

async function copyText(button) {
  const source = document.getElementById(button.dataset.copy);
  const text = source.textContent;
  try {
    if (!navigator.clipboard) throw new Error("Clipboard API unavailable");
    await navigator.clipboard.writeText(text);
  } catch {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(source);
    selection.removeAllRanges();
    selection.addRange(range);
    const copied = document.execCommand("copy");
    if (!copied) {
      announce("Text selected. Press Ctrl+C or ⌘C to copy.");
      return;
    }
    selection.removeAllRanges();
  }
  const original = button.textContent;
  button.textContent = "Copied";
  announce(button.dataset.copy === "bibtex" ? "BibTeX copied to clipboard." : "Python example copied to clipboard.");
  window.setTimeout(() => { button.textContent = original; }, 2000);
}

document.querySelectorAll("[data-copy]").forEach((button) => {
  button.addEventListener("click", () => copyText(button));
});

if (data) {
  viewer.hidden = false;
  document.querySelector("#viewer-fallback").hidden = true;
  document.querySelector("#viewer-controls").hidden = false;

  const resizeObserver = new ResizeObserver(() => {
    for (const panel of rolloutPanels) {
      panel.phaseContext = configureCanvas(panel.phaseCanvas);
      panel.traceContext = configureCanvas(panel.traceCanvas);
    }
    drawViewer();
  });
  resizeObserver.observe(viewer);

  document.querySelectorAll("[data-system]").forEach((button) => {
    button.addEventListener("click", () => {
      suspendReplay();
      replayElapsed = 0;
      currentSystem = button.dataset.system;
      document.querySelectorAll("[data-system]").forEach((item) => {
        item.setAttribute("aria-pressed", String(item === button));
      });
      setForecastSteps(replayEnabled ? 64 : 4096);
      syncReplay();
    });
  });

  stepInput.addEventListener("input", () => {
    stopReplay();
    setForecastSteps(Number(stepInput.value));
    updateReplayButton();
  });
  replayButton.addEventListener("click", replay);
  document.addEventListener("visibilitychange", syncReplay);
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      stopReplay();
      setForecastSteps(4096);
    }
    syncReplay();
  });
  new IntersectionObserver(([entry]) => {
    viewerVisible = entry.isIntersecting;
    syncReplay();
  }, { rootMargin: "-80px 0px -40px 0px" }).observe(viewer);
  document.fonts.ready.then(drawViewer);
  document.querySelectorAll("[data-score-model]").forEach((cell) => {
    cell.textContent = data.benchmarks[cell.dataset.scoreModel][cell.dataset.scoreMetric].toFixed(4);
  });
  updateViewerLabels();
  initializeBenchmarkCarousel();
} else {
  document.querySelectorAll("[data-system]").forEach((button) => {
    button.disabled = true;
  });
}
