"use strict";

(() => {
  const svg = document.querySelector("#path-functional-plot");
  if (!svg) return;
  // Fixed illustrative trajectories; these are separate from the saved model predictions.
  const history = [2.4, 2.8, 2.65, 3.0];
  const futures = [
    [3.4, 4.0, 4.8, 6.1, 5.6, 4.9, 4.2, 3.8],
    [2.8, 3.5, 4.0, 4.4, 5.2, 5.8, 5.0, 4.6],
    [3.0, 2.7, 3.4, 3.9, 4.3, 4.1, 3.7, 3.4],
  ];
  const threshold = 4.5;
  const names = ["A", "B", "C"];
  const definitions = {
    total: {
      title: "Cumulative totals",
      description: "Add the eight forecast values along each path. The resulting totals form a predictive distribution.",
      value: (path) => path.reduce((sum, value) => sum + value, 0).toFixed(1),
    },
    peak: {
      title: "Peak values",
      description: "Take the largest value on each path. The ensemble describes uncertainty in the peak.",
      value: (path) => Math.max(...path).toFixed(1),
    },
    crossing: {
      title: "First threshold crossings",
      description: "Record the first forecast step above 4.5. Some paths never cross within the horizon.",
      value: (path) => {
        const index = path.findIndex((value) => value > threshold);
        return index < 0 ? "Not reached" : `Step ${index + 1}`;
      },
    },
  };
  let mode = "total";
  let selected = 0;

  function element(name, attributes = {}, text) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function draw() {
    const { width, height } = svg.getBoundingClientRect();
    if (width < 100 || height < 80) return;
    const left = 27;
    const right = width - 24;
    const top = 22;
    const bottom = height - 31;
    const x = (step) => left + (step + 3) / 11 * (right - left);
    const y = (value) => bottom - value / 7 * (bottom - top);
    const line = (values, first) => values.map((value, index) => `${index ? "L" : "M"}${x(first + index)},${y(value)}`).join(" ");
    const chosen = futures[selected];
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.replaceChildren();
    svg.append(element("title", {}, `Illustrative forecast paths: ${definitions[mode].title.toLowerCase()}`));
    svg.append(element("rect", { x: left, y: top, width: x(0) - left, height: bottom - top, fill: "#f7f8f9" }));
    for (const tick of [0, 2, 4, 6]) {
      svg.append(element("line", { x1: left, x2: right, y1: y(tick), y2: y(tick), class: "path-grid" }));
      svg.append(element("text", { x: left - 8, y: y(tick) + 3, class: "path-axis", "text-anchor": "end" }, tick));
    }
    for (const tick of [0, 4, 8]) {
      svg.append(element("text", { x: x(tick), y: bottom + 20, class: "path-axis", "text-anchor": "middle" }, tick === 0 ? "Now" : `+${tick}`));
    }
    svg.append(element("text", { x: left + 5, y: 12, class: "path-axis" }, "History"));
    svg.append(element("text", { x: x(0) + 9, y: 12, class: "path-axis" }, "Forecast steps"));
    svg.append(element("line", { x1: x(0), x2: x(0), y1: top, y2: bottom, stroke: "#c0c6cb", "stroke-dasharray": "3 4" }));
    if (mode === "total") {
      const barWidth = (x(1) - x(0)) * 0.68;
      chosen.forEach((value, index) => {
        svg.append(element("rect", {
          x: x(index + 1) - barWidth / 2, y: y(value), width: barWidth, height: bottom - y(value),
          fill: "#087f72", "fill-opacity": "0.1", class: "functional-total-bar",
        }));
      });
    }
    if (mode === "crossing") {
      svg.append(element("line", {
        x1: x(0), x2: right, y1: y(threshold), y2: y(threshold),
        stroke: "#c17036", "stroke-width": "1.1", "stroke-dasharray": "4 4", class: "functional-threshold",
      }));
      svg.append(element("text", { x: x(0) + 5, y: y(threshold) - 7, fill: "#a75c25", "font-size": "10" }, "Threshold 4.5"));
    }
    svg.append(element("path", { d: line(history, -3), fill: "none", stroke: "#535d66", "stroke-width": "1.7" }));
    const order = [0, 1, 2].filter((index) => index !== selected).concat(selected);
    for (const index of order) {
      svg.append(element("path", {
        d: line([history[history.length - 1], ...futures[index]], 0),
        fill: "none", stroke: index === selected ? "#087f72" : "#b1bac2",
        "stroke-width": index === selected ? "2.3" : "1.4",
        "stroke-linejoin": "round", "stroke-linecap": "round",
        "data-example-path": index, class: "functional-forecast-path",
      }));
    }
    let lastLabel = -Infinity;
    for (const index of [0, 1, 2].sort((a, b) => futures[b][7] - futures[a][7])) {
      const valueY = y(futures[index][7]);
      const labelY = Math.max(valueY, lastLabel + 14);
      lastLabel = labelY;
      svg.append(element("line", { x1: right + 2, x2: right + 7, y1: valueY, y2: labelY, stroke: "#b1bac2", "stroke-width": "0.8" }));
      svg.append(element("text", {
        x: right + 10, y: labelY + 3, "font-size": "10", "font-weight": index === selected ? "700" : "400",
        fill: index === selected ? "#087f72" : "#727b84",
      }, names[index]));
    }
    const eventIndex = mode === "peak"
      ? chosen.indexOf(Math.max(...chosen))
      : mode === "crossing" ? chosen.findIndex((value) => value > threshold) : -1;
    if (eventIndex >= 0) {
      const eventX = x(eventIndex + 1);
      const eventY = y(chosen[eventIndex]);
      svg.append(element("line", {
        x1: mode === "peak" ? x(0) : eventX,
        x2: mode === "peak" ? right : eventX,
        y1: eventY, y2: mode === "peak" ? eventY : bottom,
        stroke: "#ff6c0c", "stroke-dasharray": "3 4", "stroke-opacity": "0.65",
      }));
      svg.append(element("circle", { cx: eventX, cy: eventY, r: 4.5, fill: "#ff6c0c", stroke: "white", "stroke-width": 2, class: "functional-event" }));
    }
    svg.setAttribute("aria-label", `Illustrative ensemble, eight forecast steps. ${definitions[mode].title}: ${futures.map((path, index) => `path ${names[index]} ${definitions[mode].value(path)}`).join(", ")}. Path ${names[selected]} is highlighted.`);
  }

  function update() {
    document.querySelectorAll("[data-functional]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.functional === mode));
    });
    document.querySelectorAll("[data-path]").forEach((button) => {
      const index = Number(button.dataset.path);
      const value = definitions[mode].value(futures[index]);
      button.setAttribute("aria-pressed", String(index === selected));
      button.setAttribute("aria-label", `Path ${names[index]}, ${value}`);
      button.querySelector("strong").textContent = value;
      button.classList.toggle("is-unreached", value === "Not reached");
    });
    document.querySelector("#path-functional-title").textContent = definitions[mode].title;
    document.querySelector("#path-functional-description").textContent = definitions[mode].description;
    document.querySelectorAll("[data-functional-score]").forEach((card) => {
      card.classList.toggle("is-highlighted", card.dataset.functionalScore === mode);
    });
    draw();
  }

  document.querySelectorAll("[data-functional]").forEach((button) => {
    button.addEventListener("click", () => { mode = button.dataset.functional; update(); });
  });
  document.querySelectorAll("[data-path]").forEach((button) => {
    button.disabled = false;
    button.addEventListener("click", () => { selected = Number(button.dataset.path); update(); });
  });
  document.querySelector(".function-controls").hidden = false;
  new ResizeObserver(draw).observe(svg);
  update();
})();
