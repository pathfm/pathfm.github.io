"use strict";

(() => {
  const data = window.PATHFM_LATENCY;
  if (!data) return;

  const namespace = "http://www.w3.org/2000/svg";
  const plots = Array.from(document.querySelectorAll("[data-latency-suite]"));
  const picker = document.querySelector("#latency-model-select");
  const byId = new Map(data.models.map((model) => [model.id, model]));
  const textMeasure = document.createElement("canvas").getContext("2d");
  let selected = "pathfm";

  const labelDirections = {
    FEV: {
      pathfm: [0, 1], pathfm300: [0, -1], chronos2: [0, -1],
      timesfm3: [0, -1], tirex2: [0, 1], sundial: [0, 1], toto2: [0, 1],
    },
    FPS: {
      pathfm: [0, -1], pathfm300: [0, -1], chronos2: [0, -1],
      timesfm3: [0, -1], tirex2: [0, 1], sundial: [0, 1], toto2: [0, 1],
    },
  };

  function modelColor(id) {
    return id.startsWith("pathfm") ? "var(--caltech-orange)" : "#98a2ad";
  }

  function element(name, attributes = {}, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function selectModel(id, announce = false) {
    selected = id;
    const model = byId.get(id);
    picker.value = id;
    for (const svg of plots) {
      svg.querySelectorAll(".latency-point").forEach((point) => {
        point.classList.toggle("is-selected", point.dataset.model === id);
        point.setAttribute("aria-pressed", String(point.dataset.model === id));
      });
      svg.querySelectorAll(".latency-plot-label").forEach((label) => {
        label.classList.toggle("is-selected", label.dataset.model === id);
      });
    }
    document.querySelector("#latency-selected-size").textContent = `${(model.parameters / 1e6).toFixed(1)}M`;
    document.querySelector("#latency-selected-fev-skill").textContent = model.scores.FEV.skill.toFixed(4);
    document.querySelector("#latency-selected-fps-skill").textContent = model.scores.FPS.skill.toFixed(4);
    document.querySelector("#latency-selected-time").textContent = model.scores.FPS.latency_ms.toFixed(1);
    if (announce) {
      document.querySelector("#latency-selection-status").textContent = `${model.name}, ${(model.parameters / 1e6).toFixed(1)} million parameters. FEV skill ${model.scores.FEV.skill.toFixed(4)}, FPS skill ${model.scores.FPS.skill.toFixed(4)}. 32 paths in ${model.scores.FPS.latency_ms.toFixed(1)} milliseconds.`;
    }
  }

  function placeLabels(points, bounds, suite, fontSize) {
    const overlaps = (a, b) => a.left < b.right + 4 && a.right + 4 > b.left && a.top < b.bottom + 4 && a.bottom + 4 > b.top;
    const hitsCircle = (box, point) => {
      const dx = Math.max(box.left - point.x, 0, point.x - box.right);
      const dy = Math.max(box.top - point.y, 0, point.y - box.bottom);
      return Math.hypot(dx, dy) < point.r + 3;
    };
    const candidates = points.map((point) => {
      textMeasure.font = `600 ${fontSize}px Arial`;
      const width = Math.ceil(textMeasure.measureText(point.model.name).width) + 8;
      const height = fontSize + 8;
      const preference = labelDirections[suite][point.model.id];
      const directions = [preference, [0, -1], [0, 1], [-1, 0], [1, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]];
      const choices = [];
      for (const extra of [0, 12, 26, 42]) {
        directions.forEach(([dx, dy], rank) => {
          const x = Math.max(bounds.left + width / 2, Math.min(bounds.right - width / 2, point.x + dx * (point.r + 7 + width / 2 + extra)));
          const y = point.y + dy * (point.r + 7 + height / 2 + extra);
          const box = { left: x - width / 2, right: x + width / 2, top: y - height / 2, bottom: y + height / 2, x, y, width, height };
          if (box.top < bounds.top || box.bottom > bounds.bottom || points.some((other) => hitsCircle(box, other))) return;
          choices.push({ ...box, cost: extra + rank * 4 + Math.abs(x - point.x) * 0.1 });
        });
      }
      return { point, choices: choices.sort((a, b) => a.cost - b.cost) };
    }).sort((a, b) => a.choices.length - b.choices.length);
    const assigned = new Map();
    let attempts = 0;
    function assign(index) {
      if (index === candidates.length) return true;
      if (++attempts > 12000) return false;
      const { point, choices } = candidates[index];
      for (const box of choices) {
        if ([...assigned.values()].some((other) => overlaps(box, other))) continue;
        assigned.set(point.model.id, box);
        if (assign(index + 1)) return true;
        assigned.delete(point.model.id);
      }
      return false;
    }
    // All names remain available even if a very narrow embedded view cannot fit them.
    if (!assign(0)) {
      for (const { point, choices } of candidates) {
        const choice = choices.find((box) => ![...assigned.values()].some((other) => overlaps(box, other))) || choices[0];
        if (choice) assigned.set(point.model.id, choice);
      }
    }
    return assigned;
  }

  function renderPlot(svg) {
    const width = svg.getBoundingClientRect().width;
    const height = svg.getBoundingClientRect().height;
    if (width < 100 || height < 80) return;
    const suite = svg.dataset.latencySuite;
    const compact = width < 410;
    const fontSize = compact ? 11 : 12;
    const circleScale = compact ? 0.52 : 0.68;
    const left = compact ? 36 : 44;
    const right = width - 16;
    const top = 22;
    const bottom = height - 52;
    const domain = suite === "FEV" ? [0.3, 0.525] : [0.38, 0.58];
    const x = (value) => left + Math.log(value / 15) / Math.log(20) * (right - left);
    const y = (value) => bottom - (value - domain[0]) / (domain[1] - domain[0]) * (bottom - top);
    const radius = (model) => Math.sqrt(model.parameters / 1e6) * circleScale;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.replaceChildren();
    svg.append(element("title", {}, `${suite} skill versus median inference latency`));
    svg.append(element("desc", {}, "Higher skill and lower latency are better. The horizontal axis is logarithmic. Circle area is proportional to parameter count. Focus or select a circle to update the shared model inspector."));

    const ticks = suite === "FEV" ? [0.3, 0.35, 0.4, 0.45, 0.5] : [0.4, 0.45, 0.5, 0.55];
    const axes = element("g", { "aria-hidden": "true" });
    for (const value of ticks) {
      axes.append(element("line", { x1: left, x2: right, y1: y(value), y2: y(value), class: "latency-grid" }));
      axes.append(element("text", { x: left - 9, y: y(value) + 4, "text-anchor": "end", class: "latency-axis" }, value.toFixed(2)));
    }
    axes.append(element("line", { x1: left, x2: right, y1: bottom, y2: bottom, class: "latency-grid" }));
    for (const value of [20, 50, 100, 200]) {
      axes.append(element("line", { x1: x(value), x2: x(value), y1: bottom, y2: bottom + 4, class: "latency-grid" }));
      axes.append(element("text", { x: x(value), y: bottom + 19, "text-anchor": "middle", class: "latency-axis" }, String(value)));
    }
    axes.append(element("text", { x: (left + right) / 2, y: height - 6, "text-anchor": "middle", class: "latency-axis" }, "Latency (ms) · logarithmic scale"));
    svg.append(axes);

    const points = data.models.map((model) => ({
      model, x: x(model.scores[suite].latency_ms), y: y(model.scores[suite].skill), r: radius(model),
    }));
    // Draw larger models first so their circles do not cover smaller ones.
    for (const geometry of [...points].sort((a, b) => b.r - a.r)) {
      const { model } = geometry;
      const score = model.scores[suite];
      const point = element("g", {
        class: `latency-point${model.id.startsWith("pathfm") ? " is-pathfm" : ""}`,
        "data-model": model.id,
        transform: `translate(${geometry.x} ${geometry.y})`,
        tabindex: "0",
        role: "button",
        "aria-label": `${model.name}. ${suite} skill ${score.skill.toFixed(4)}, median latency ${score.latency_ms.toFixed(1)} milliseconds, ${(model.parameters / 1e6).toFixed(1)} million parameters.`,
      });
      point.style.setProperty("--point-color", modelColor(model.id));
      point.append(element("circle", { r: geometry.r, class: "latency-bubble" }));
      point.append(element("circle", { r: 1.8, class: "latency-center", "aria-hidden": "true" }));
      point.append(element("circle", { r: Math.max(geometry.r, 13), fill: "transparent", "aria-hidden": "true" }));
      point.addEventListener("pointerenter", (event) => {
        if (event.pointerType !== "touch") selectModel(model.id);
      });
      point.addEventListener("focus", () => selectModel(model.id, true));
      point.addEventListener("click", () => selectModel(model.id, true));
      point.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectModel(model.id, true);
        }
      });
      svg.append(point);
    }

    const labels = placeLabels(points, { left: left + 2, right: right - 2, top: 6, bottom: bottom - 4 }, suite, fontSize);
    for (const geometry of points) {
      const { model } = geometry;
      const box = labels.get(model.id);
      if (!box) continue;
      const label = element("g", {
        class: `latency-plot-label${model.id.startsWith("pathfm") ? " is-pathfm" : ""}`,
        "data-model": model.id,
        "aria-hidden": "true",
      });
      label.style.fontSize = `${fontSize}px`;
      const targetX = Math.max(box.left, Math.min(box.right, geometry.x));
      const targetY = Math.max(box.top, Math.min(box.bottom, geometry.y));
      const distance = Math.hypot(targetX - geometry.x, targetY - geometry.y);
      const offset = (geometry.r + 2) / distance;
      label.append(element("line", {
        x1: geometry.x + (targetX - geometry.x) * offset,
        y1: geometry.y + (targetY - geometry.y) * offset,
        x2: targetX, y2: targetY,
        stroke: modelColor(model.id), "stroke-opacity": "0.55", "stroke-width": "0.8",
      }));
      label.append(element("rect", { x: box.left, y: box.top, width: box.width, height: box.height, rx: "2", class: "latency-label-background" }));
      const text = element("text", {
        x: box.x, y: box.y + fontSize * 0.35, "text-anchor": "middle",
        fill: model.id.startsWith("pathfm") ? modelColor(model.id) : "#535b65",
      }, model.name);
      label.append(text);
      svg.append(label);
    }
    selectModel(selected);
  }

  for (const model of data.models) {
    const option = document.createElement("option");
    option.value = model.id;
    option.textContent = model.name;
    picker.append(option);

    const row = document.createElement("tr");
    const title = document.createElement("th");
    title.scope = "row";
    title.textContent = model.name;
    row.append(title);
    for (const value of [
      (model.parameters / 1e6).toFixed(1),
      model.scores.FEV.skill.toFixed(4),
      model.scores.FEV.latency_ms.toFixed(1),
      model.scores.FPS.skill.toFixed(4),
      model.scores.FPS.latency_ms.toFixed(1),
    ]) {
      const cell = document.createElement("td");
      cell.textContent = value;
      row.append(cell);
    }
    document.querySelector("#latency-table-body").append(row);
  }

  picker.addEventListener("change", () => selectModel(picker.value, true));
  document.querySelector("#latency-interactive").hidden = false;
  document.querySelector("#latency-fallback").hidden = true;
  document.querySelector(".latency-series-key").hidden = false;
  const observer = new ResizeObserver((entries) => {
    entries.forEach(({ target }) => renderPlot(target));
  });
  plots.forEach((svg) => observer.observe(svg));
  selectModel(selected);
})();
