import { enableAnonymity } from "./anonymity.js";
import { enableResearchSearch } from "./portfolio-search.mjs";

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function enableDisclosures() {
  for (const details of document.querySelectorAll("details")) {
    const summary = details.querySelector(":scope > summary");
    const body = details.querySelector(":scope > .disclosure-body");
    if (!body || typeof body.animate !== "function") continue;

    let animation;
    let opening;

    function finish(isOpen) {
      details.open = isOpen;
      details.removeAttribute("data-closing");
      animation?.cancel();
      animation = undefined;
    }

    reducedMotion.addEventListener("change", ({ matches }) => {
      if (matches && animation) finish(opening);
    });

    summary.addEventListener("click", (event) => {
      if (reducedMotion.matches || event.defaultPrevented) return;
      event.preventDefault();

      const startHeight = details.open ? body.getBoundingClientRect().height : 0;
      opening = animation ? !opening : !details.open;
      animation?.cancel();
      details.open = true;
      details.toggleAttribute("data-closing", !opening);

      const endHeight = opening ? body.getBoundingClientRect().height : 0;
      animation = body.animate(
        [{ height: `${startHeight}px`, overflow: "clip" }, { height: `${endHeight}px`, overflow: "clip" }],
        { duration: 240, easing: "cubic-bezier(.2, .7, .3, 1)" },
      );
      animation.onfinish = () => finish(opening);
    });
  }
}

function enableEmailCopy() {
  const email = document.querySelector("#public-email span");
  const copy = document.querySelector("#copy-email");
  const status = document.querySelector("#email-status");
  if (!email || !copy || !status) return;

  copy.hidden = false;
  copy.addEventListener("click", async () => {
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      status.textContent = "Email copied";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(email);
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Email selected. Use your device’s copy command.";
    }
  });
}

const measurements = [0.24, 0.67, 0.39, 0, 0.81, 0.53, 0.71, 0.49];
const replacedParticipant = 3;
const neighbor = measurements.map((value, index) => index === replacedParticipant ? 1 : value);
const privacyLevels = [2, 1.7, 1.4, 1.1, 0.9, 0.7, 0.5, 0.35, 0.2];
const svgNamespace = "http://www.w3.org/2000/svg";
const plot = { min: -1, max: 2, left: 12, right: 468, top: 10, baseline: 98, maxDensity: 8 };
const ticks = [-1, 0, 0.5, 1, 2];

function mean(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function noiseScale(epsilon) {
  return 1 / (measurements.length * epsilon);
}

function laplaceQuantile(probability, scale) {
  const centered = probability - 0.5;
  return -scale * Math.sign(centered) * Math.log1p(-2 * Math.abs(centered));
}

function releaseEstimate(exact, scale) {
  const random = new Uint32Array(1);
  crypto.getRandomValues(random);
  // Midpoints keep the uniform sample strictly inside (0, 1).
  return exact + laplaceQuantile((random[0] + 0.5) / 2 ** 32, scale);
}

function laplaceDensity(value, center, scale) {
  return Math.exp(-Math.abs(value - center) / scale) / (2 * scale);
}

function plotX(value) {
  return plot.left + (value - plot.min) * (plot.right - plot.left) / (plot.max - plot.min);
}

function plotY(density) {
  return plot.baseline - density * (plot.baseline - plot.top) / plot.maxDensity;
}

function svgElement(parent, tag, attributes) {
  const element = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  parent.append(element);
  return element;
}

function chartFrame(svg) {
  svgElement(svg, "rect", {
    class: "chart-range", x: plotX(0), y: plot.top, width: plotX(1) - plotX(0), height: plot.baseline - plot.top,
  });
  const horizontalGrid = [2, 4, 6, 8].map((density) => `M${plot.left} ${plotY(density)}H${plot.right}`);
  const verticalGrid = ticks.map((tick) => `M${plotX(tick)} ${plot.top}V${plot.baseline}`);
  svgElement(svg, "path", { class: "chart-grid", d: [...horizontalGrid, ...verticalGrid].join(" ") });
  svgElement(svg, "path", {
    class: "chart-axis",
    d: `M${plot.left} ${plot.baseline}H${plot.right} ` +
      ticks.map((tick) => `M${plotX(tick)} ${plot.baseline}v4`).join(" "),
  });
}

function createDistribution(svg, className, center) {
  const values = Array.from({ length: 121 }, (_, index) => plot.min + index * (plot.max - plot.min) / 120);
  values.push(center);
  values.sort((a, b) => a - b);
  return {
    area: svgElement(svg, "path", { class: `chart-area ${className}` }),
    line: svgElement(svg, "path", { class: `chart-curve ${className}` }),
    center,
    values,
  };
}

function drawDistribution(curve, scale) {
  const points = curve.values.map((value) => {
    const density = laplaceDensity(value, curve.center, scale);
    return `${plotX(value).toFixed(2)} ${plotY(density).toFixed(2)}`;
  });
  const line = `M${points.join("L")}`;
  curve.line.setAttribute("d", line);
  curve.area.setAttribute("d", `${line}V${plot.baseline}H${plot.left}Z`);
}

function createMarker(svg, kind) {
  const line = svgElement(svg, "path", { class: `${kind}-marker` });
  const point = svgElement(svg, "path", { class: `${kind}-point` });
  return { line, point };
}

function drawMarker(marker, value, isRelease) {
  const side = value < plot.min ? -1 : value > plot.max ? 1 : 0;
  const x = plotX(value < plot.min ? plot.min : value > plot.max ? plot.max : value);
  const y = plot.baseline;
  marker.line.setAttribute("d", side ? "" : `M${x} ${isRelease ? 43 : plot.top}V${y}`);

  if (side) {
    // An arrow at the plot edge represents an out-of-range value, not an endpoint value.
    marker.point.setAttribute("d", `M${x + side * 4} ${y}l${-side * 10} -6v12Z`);
  } else if (isRelease) {
    marker.point.setAttribute("d", `M${x} ${y - 6}l6 6-6 6-6-6Z`);
  } else {
    marker.point.setAttribute("d", `M${x - 4} ${y}a4 4 0 1 0 8 0 4 4 0 1 0 -8 0Z`);
  }
}

function showDataset(element, data) {
  data.forEach((value, index) => {
    const replaced = index === replacedParticipant;
    const item = document.createElement(replaced ? "mark" : "span");
    item.textContent = value.toFixed(2);
    if (replaced) {
      const label = document.createElement("span");
      label.className = "visually-hidden";
      label.textContent = "Highlighted participant: ";
      item.prepend(label);
    }
    element.append(item);
  });
}

function enablePrivacyDemo() {
  const ui = document.querySelector("#privacy-interactive");
  if (!ui) return;

  const slider = ui.querySelector("#privacy-protection");
  const releaseButton = ui.querySelector("#release-estimate");
  const exactOutput = ui.querySelector("#exact-mean");
  const releaseOutput = ui.querySelector("#noisy-release");
  const releaseLocation = ui.querySelector("#release-location");
  const announcement = ui.querySelector("#privacy-announcement");
  const comparison = document.querySelector("#privacy-neighbor");
  const comparisonMeans = comparison.querySelector("#comparison-means");
  const parameters = document.querySelector("#privacy-parameters");

  const exactMean = mean(measurements);
  const neighborMean = mean(neighbor);
  exactOutput.textContent = exactMean.toFixed(3);
  showDataset(comparison.querySelector("#original-values"), measurements);
  showDataset(comparison.querySelector("#neighbor-values"), neighbor);

  const releaseChart = ui.querySelector('[data-chart="release"]');
  const comparisonChart = comparison.querySelector('[data-chart="comparison"]');
  chartFrame(releaseChart);
  chartFrame(comparisonChart);
  const releaseCurve = createDistribution(releaseChart, "original", exactMean);
  const originalCurve = createDistribution(comparisonChart, "original", exactMean);
  const neighborCurve = createDistribution(comparisonChart, "neighbor", neighborMean);
  comparisonChart.append(originalCurve.line);
  const curves = [releaseCurve, originalCurve, neighborCurve];
  const exactMarker = createMarker(releaseChart, "mean");
  const estimateMarker = createMarker(releaseChart, "release");
  drawMarker(exactMarker, exactMean, false);

  let animationFrame;
  let shownScale = noiseScale(privacyLevels[Number(slider.value)]);
  let shownEstimate = exactMean;
  let releaseDescription;

  function render(scale, estimate) {
    for (const curve of curves) drawDistribution(curve, scale);
    drawMarker(estimateMarker, estimate, true);
    shownScale = scale;
    shownEstimate = estimate;
  }

  function update({ animate = true, announce = false } = {}) {
    const level = Number(slider.value);
    const epsilon = privacyLevels[level];
    const scale = noiseScale(epsilon);
    const estimate = releaseEstimate(exactMean, scale);
    const displayedEstimate = estimate.toFixed(3);
    const location = estimate < plot.min ? "Below chart range" : estimate > plot.max ? "Above chart range" : "";
    const overlap = Math.exp(-Math.abs(neighborMean - exactMean) / (2 * scale));

    slider.setAttribute("aria-valuetext", `Level ${level + 1} of ${privacyLevels.length}`);
    releaseOutput.textContent = displayedEstimate;
    releaseLocation.textContent = location;
    releaseDescription = `Noisy release ${displayedEstimate}.${location ? ` ${location}.` : ""}`;
    comparisonMeans.textContent = `Exact means: ${exactMean.toFixed(3)} and ${neighborMean.toFixed(3)}. Distribution overlap: ${Math.round(overlap * 100)}%.`;
    parameters.textContent = `ε = ${epsilon.toFixed(2)} · Noise scale = ${scale.toFixed(3)} · n = ${measurements.length}`;
    if (announce) announcement.textContent = releaseDescription;

    cancelAnimationFrame(animationFrame);
    if (!animate || reducedMotion.matches) {
      render(scale, estimate);
      return;
    }

    const fromScale = shownScale;
    const fromEstimate = shownEstimate;
    const start = performance.now();
    function frame(now) {
      const fraction = Math.min(Math.max((now - start) / 240, 0), 1);
      const progress = 1 - (1 - fraction) ** 3;
      if (reducedMotion.matches || fraction === 1) {
        render(scale, estimate);
        return;
      }
      render(fromScale + (scale - fromScale) * progress, fromEstimate + (estimate - fromEstimate) * progress);
      animationFrame = requestAnimationFrame(frame);
    }
    animationFrame = requestAnimationFrame(frame);
  }

  update({ animate: false });
  ui.hidden = false;
  comparison.hidden = false;
  parameters.hidden = false;
  slider.addEventListener("input", () => update());
  slider.addEventListener("change", () => { announcement.textContent = releaseDescription; });
  releaseButton.addEventListener("click", () => update({ announce: true }));
}

enableDisclosures();
enableEmailCopy();
enableAnonymity(reducedMotion, enableResearchSearch());
enablePrivacyDemo();
