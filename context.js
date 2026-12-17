"use strict";

(() => {
  const data = window.PATHFM_CONTEXT;
  const svg = document.querySelector("#context-plot");
  if (!data || !svg) return;

  const namespace = "http://www.w3.org/2000/svg";
  const buttons = Array.from(document.querySelectorAll("[data-context]"));
  const points = data.points;
  const formatContext = (value) => value.toLocaleString("en-US");
  const signed = (value) => `${value < 0 ? "−" : "+"}${Math.abs(value).toFixed(4)}`;
  let selected = points[0];

  function element(name, attributes = {}, text) {
    const node = document.createElementNS(namespace, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function select(context, announce = false) {
    selected = points.find((point) => point.context === context);
    document.querySelector("#context-selected-limit").textContent = formatContext(context);
    document.querySelector("#context-selected-gain").textContent = signed(selected.difference);
    document.querySelector("#context-selected-pathfm").textContent = selected.pathfm_fps.toFixed(4);
    document.querySelector("#context-selected-baseline").textContent = selected.baseline_fps.toFixed(4);
    document.querySelector("#context-selected-ci").textContent = `[${selected.task_ci95.map(signed).join(", ")}]`;
    buttons.forEach((button) => button.setAttribute("aria-pressed", String(Number(button.dataset.context) === context)));
    draw();
    if (announce) {
      document.querySelector("#context-selection-status").textContent =
        `${formatContext(context)} context steps. PathFM-300M FPS ${selected.pathfm_fps.toFixed(4)}. ` +
        `TimesFM-3 FPS ${selected.baseline_fps.toFixed(4)}. Difference ${signed(selected.difference)}. ` +
        `Paired task 95 percent confidence interval ${selected.task_ci95.map(signed).join(" to ")}.`;
    }
  }

  function draw() {
    const width = svg.clientWidth;
    const height = svg.clientHeight;
    if (width < 100 || height < 80) return;
    const compact = width < 420;
    const left = compact ? 36 : 42;
    const right = width - (compact ? 18 : 25);
    const top = 24;
    const bottom = height - 57;
    const x = (context) => left + (Math.log2(context) - 6) / 7 * (right - left);
    const y = (score) => bottom - (score - 0.36) / 0.22 * (bottom - top);
    const chart = element("g");
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);

    for (const score of [0.4, 0.45, 0.5, 0.55]) {
      chart.append(element("line", {
        x1: left, x2: right, y1: y(score), y2: y(score), stroke: "#e9eaed", "stroke-width": 1,
      }));
      chart.append(element("text", {
        x: left - 10, y: y(score) + 4, "text-anchor": "end", fill: "#6e6e73", "font-size": 11,
      }, score.toFixed(2)));
    }
    chart.append(element("line", {
      x1: x(selected.context), x2: x(selected.context), y1: top, y2: bottom,
      stroke: "#d5d8dc", "stroke-dasharray": "3 5",
    }));
    chart.append(element("line", {
      x1: left, x2: right, y1: bottom, y2: bottom, stroke: "#e5e5e7",
    }));
    for (const point of points) {
      chart.append(element("line", {
        x1: x(point.context), x2: x(point.context), y1: bottom, y2: bottom + 5, stroke: "#cfd3d8",
      }));
      chart.append(element("text", {
        x: x(point.context), y: bottom + 23, "text-anchor": "middle",
        fill: point.context === selected.context ? "#1d1d1f" : "#6e6e73",
        "font-size": 11, "font-weight": point.context === selected.context ? 600 : 400,
      }, formatContext(point.context)));
    }
    chart.append(element("text", {
      x: (left + right) / 2, y: height - 7, "text-anchor": "middle",
      fill: "#6e6e73", "font-size": compact ? 10 : 11,
    }, "History limit (steps) · logarithmic scale"));

    for (const [key, color, dash] of [
      ["baseline_fps", "#7a8590", "5 5"],
      ["pathfm_fps", "var(--caltech-orange)", ""],
    ]) {
      chart.append(element("path", {
        d: points.map((point, index) => `${index ? "L" : "M"}${x(point.context)},${y(point[key])}`).join(" "),
        fill: "none", stroke: color, "stroke-width": 2.5, "stroke-dasharray": dash,
        "stroke-linejoin": "round", "data-context-series": key,
      }));
      for (const point of points) {
        const active = point.context === selected.context;
        const size = active ? 5.5 : 4;
        const attributes = {
          fill: active ? color : "white", stroke: color, "stroke-width": 2,
          "data-context-point": point.context, "data-series": key,
          "data-score": point[key],
        };
        chart.append(key === "pathfm_fps"
          ? element("circle", { ...attributes, cx: x(point.context), cy: y(point[key]), r: size })
          : element("rect", { ...attributes, x: x(point.context) - size, y: y(point[key]) - size, width: size * 2, height: size * 2, rx: 1 }));
      }
    }
    const anchor = selected.context === 64 ? "start" : selected.context === 8192 ? "end" : "middle";
    chart.append(element("text", {
      x: x(selected.context), y: y(selected.pathfm_fps) - 16, "text-anchor": anchor,
      fill: "var(--caltech-orange)", "font-size": 13, "font-weight": 600, class: "context-point-label",
    }, selected.pathfm_fps.toFixed(4)));
    chart.append(element("text", {
      x: x(selected.context), y: y(selected.baseline_fps) + 24, "text-anchor": anchor,
      fill: "#5e6872", "font-size": 13, "font-weight": 500, class: "context-point-label",
    }, selected.baseline_fps.toFixed(4)));

    // Native buttons provide the keyboard equivalent of selecting a plot column.
    points.forEach((point, index) => {
      const start = index === 0 ? left - 16 : (x(points[index - 1].context) + x(point.context)) / 2;
      const end = index === points.length - 1 ? right + 16 : (x(point.context) + x(points[index + 1].context)) / 2;
      const hitArea = element("rect", {
        x: start, y: top - 10, width: end - start, height: bottom - top + 42,
        fill: "transparent", class: "context-hit-area", "data-context-hit": point.context,
        "aria-hidden": "true",
      });
      hitArea.addEventListener("click", () => select(point.context, true));
      chart.append(hitArea);
    });
    svg.replaceChildren(chart);
  }

  svg.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
    const hitArea = event.target.closest("[data-context-hit]");
    if (!hitArea) return;
    const context = Number(hitArea.dataset.contextHit);
    if (context !== selected.context) select(context);
  });
  buttons.forEach((button) => button.addEventListener("click", () => select(Number(button.dataset.context), true)));
  svg.removeAttribute("hidden");
  document.querySelector("#context-fallback").hidden = true;
  document.querySelector("#context-picker").hidden = false;
  draw();
  new ResizeObserver(draw).observe(svg);
})();
