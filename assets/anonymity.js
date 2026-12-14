import { analyze, bits, dependence, levels, sourceRows, surveySize } from "./anonymity-model.mjs";
import { broaderCopy } from "./anonymity-copy.mjs";
import { evidence } from "./portfolio-evidence.mjs";

const svgNamespace = "http://www.w3.org/2000/svg";
const numbers = new Intl.NumberFormat("en-US");
const precision = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });
const percentages = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });
const thumbStops = [0, 50, 100];

function makeGraphic(svg) {
  const initial = analyze(0).groups;
  const shapes = initial.map((_, index) => {
    const frame = document.createElementNS(svgNamespace, "rect");
    frame.setAttribute("y", "13");
    frame.setAttribute("height", "22");
    frame.classList.add("reference-frame");
    if (index === 0) frame.classList.add("match-frame");
    svg.append(frame);
    return frame;
  });

  return (groups) => {
    const total = groups.reduce((count, group) => count + group, 0);
    let left = 5;
    const usableWidth = 390;
    shapes.forEach((frame, index) => {
      const width = groups[index] ? usableWidth * groups[index] / total : 0;
      frame.style.width = `${width}px`;
      frame.style.transform = `translateX(${left}px)`;
      frame.style.opacity = index < groups.length ? "1" : "0";
      left += width;
    });
  };
}

const activeEffects = new WeakMap();

function updateCopy(element, copy, reducedMotion) {
  if (element.dataset.currentCopy === copy) return;
  const previous = element.dataset.currentCopy;
  const box = element.getBoundingClientRect();
  const animate = !reducedMotion.matches && typeof element.animate === "function" &&
    box.height > 0 && box.bottom >= 0 && box.top <= window.innerHeight;

  activeEffects.get(element)?.();
  element.dataset.currentCopy = copy;
  element.textContent = copy;
  if (!animate) return;

  const text = document.createElement("span");
  text.className = "new-copy";
  text.textContent = copy;
  element.replaceChildren(text);
  const fadeIn = text.animate(
    [{ opacity: 0.5, backgroundColor: "#CDEBE3" }, { opacity: 1, backgroundColor: "transparent" }],
    { duration: 260, easing: "ease-out" },
  );

  let fadeOut;
  let reflow;
  const isBlock = ["P", "H1", "H2", "H3"].includes(element.tagName);
  if (isBlock) {
    const nextHeight = element.getBoundingClientRect().height;
    const echo = document.createElement("span");
    echo.className = "copy-echo";
    echo.setAttribute("aria-hidden", "true");
    echo.textContent = previous;
    element.append(echo);
    fadeOut = echo.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: 150, fill: "forwards" });
    if (Math.abs(box.height - nextHeight) > 1) {
      reflow = element.animate(
        [{ height: `${box.height}px`, overflow: "clip" }, { height: `${nextHeight}px`, overflow: "clip" }],
        { duration: 240, easing: "ease-out" },
      );
    }
  }

  function finish() {
    fadeIn.cancel();
    fadeOut?.cancel();
    reflow?.cancel();
    element.textContent = copy;
    activeEffects.delete(element);
  }

  activeEffects.set(element, finish);
  fadeIn.onfinish = finish;
}

export function enableAnonymity(reducedMotion, onLevelChange = () => {}) {
  const section = document.querySelector("#k-anonymity");
  if (!section) return;

  const graphic = makeGraphic(section.querySelector("#reference-groups"));
  const controls = section.querySelector("#anonymity-controls");
  const slider = section.querySelector("#generalization-level");
  const stops = [...section.querySelectorAll(".generalization-stops span")];
  const profileSize = section.querySelector("#profile-size");
  const datasetK = section.querySelector("#dataset-k");
  const description = section.querySelector("#match-description");
  const announcement = section.querySelector("#anonymity-announcement");
  const referenceDescription = section.querySelector("#reference-description");
  const jointInformation = section.querySelector("#joint-information");
  const wholePortfolio = section.querySelector("#whole-portfolio");
  const conditionalResults = section.querySelector("#conditional-results");
  const awardBound = section.querySelector("#award-bound");
  const dependenceResult = section.querySelector("#dependence-result");
  const dependenceChoice = section.querySelector("#dependence-choice");
  const bar = document.querySelector("#generalization-bar");
  const activeLevel = bar.querySelector("#active-generalization");
  const resetButtons = [...document.querySelectorAll("[data-restore-detail]")];
  const fullOnly = [...document.querySelectorAll("[data-full-detail]")];
  const untilBroadest = [...document.querySelectorAll("[data-through-broader]")];
  const headerContact = document.querySelector(".header-github");
  const headerContactIcon = document.querySelector("#header-contact-icon");
  const headerContactText = document.querySelector("#header-contact-text");
  const contactToggle = document.querySelector("#reveal-contact");
  const contact = document.querySelector("#public-contact");
  const profileHref = headerContact.getAttribute("href");
  const defaultTitle = document.title;
  const copyBindings = [...document.querySelectorAll("[data-k-copy]")].map((element) => {
    const full = element.textContent;
    element.dataset.currentCopy = full;
    return { element, full, key: element.dataset.kCopy };
  });

  referenceDescription.textContent = `Observed counts use ${numbers.format(surveySize)} complete cases from the first ${numbers.format(sourceRows)} public records in file order, from the 2012 follow-up of the US High School Longitudinal Study of 2009. The analysis uses an unweighted historical sample and does not add my record.`;
  const share = (count) => percentages.format(count / surveySize);
  const formatBits = (value) => value === null ? "Unmeasured" : `${precision.format(value)} bits`;

  function showDependence() {
    const { lowest, highest, observed, underIndependence } = dependence(dependenceChoice.value);
    dependenceResult.textContent = `The two sample marginals alone allow ${numbers.format(lowest)} to ${numbers.format(highest)} matches. Independence would predict ${precision.format(underIndependence)}. The observed overlap is ${numbers.format(observed)} (${share(observed)}).`;
  }
  dependenceChoice.addEventListener("change", showDependence);
  showDependence();

  let currentLevel;
  let dragPointer;
  let thumbAnimation;

  function updateContact(fullDetail) {
    contactToggle.hidden = fullDetail;
    contactToggle.setAttribute("aria-expanded", "false");
    contactToggle.textContent = "Reveal public contact details";
    contact.hidden = !fullDetail;
    headerContact.setAttribute("href", fullDetail ? profileHref : "#connect");
    headerContact.setAttribute("aria-label", fullDetail ? "GitHub profile" : "Public contact details");
    headerContactIcon.setAttribute("href", fullDetail ? "#icon-github" : "#icon-mail");
    headerContactText.textContent = fullDetail ? "GitHub" : "Contact";
  }

  function glideTo(level) {
    cancelAnimationFrame(thumbAnimation);
    const destination = thumbStops[level];
    const from = Number(slider.value);
    if (from === destination || reducedMotion.matches) {
      slider.value = String(destination);
      return;
    }

    const start = performance.now();
    function frame(now) {
      const fraction = Math.max(0, Math.min(1, (now - start) / 190));
      const progress = 1 - (1 - fraction) ** 3;
      slider.value = String(from + (destination - from) * progress);
      if (fraction < 1) thumbAnimation = requestAnimationFrame(frame);
    }
    thumbAnimation = requestAnimationFrame(frame);
  }

  function render(level, announce = true) {
    glideTo(level);
    if (level === currentLevel) return;
    const { matchingRespondents, k, groups, trail, jointBits, awardBound: interval } = analyze(level);
    currentLevel = level;
    const stageName = levels[level];
    const reset = level === 0;
    document.documentElement.dataset.generalization = String(level);
    slider.setAttribute("aria-valuetext", stageName);
    stops.forEach((stop, index) => stop.classList.toggle("selected-stop", index === level));
    bar.hidden = reset;
    activeLevel.textContent = stageName;
    resetButtons.forEach((button) => button.setAttribute("aria-disabled", String(reset)));

    const copy = broaderCopy[level - 1];
    for (const { element, full, key } of copyBindings) {
      const next = copy && Object.hasOwn(copy, key) ? copy[key] : full;
      const hidden = next == null;
      if (announce) updateCopy(element, next ?? "", reducedMotion);
      element.hidden = hidden;
    }
    document.title = reset ? defaultTitle : `${copy.name} | Research Portfolio`;
    for (const element of fullOnly) element.hidden = !reset;
    for (const element of untilBroadest) element.hidden = level === 2;
    updateContact(reset);

    graphic(groups);
    profileSize.textContent = numbers.format(matchingRespondents);
    jointInformation.textContent = formatBits(jointBits);
    datasetK.textContent = `Dataset-wide k for these survey fields is ${numbers.format(k)}, the size of the sample’s smallest observed group.`;
    description.textContent = `${share(matchingRespondents)} of ${numbers.format(surveySize)} survey records · Dataset-wide k = ${numbers.format(k)}`;
    wholePortfolio.textContent = interval === null ?
      "Portfolio-wide match and information content are unquantified." :
      `At most ${interval.upper} documented recipient of the exact title. Matches across the entire portfolio are unmeasured.`;
    awardBound.hidden = interval === null;
    const { numerator, denominator } = evidence.champion.measure;
    awardBound.textContent = interval === null ? "" :
      `USA Shooting lists ${numerator} champion among ${denominator} results in the 2026 Women’s U18 trap category (${formatBits(bits(numerator, denominator))} within that event category). Any match requiring that exact title is bounded by the announced winner count. This does not measure overlap with my other attributes or prevalence among US students.`;
    conditionalResults.replaceChildren(...trail.map(({ label, matches, addedBits }) => {
      const row = document.createElement("tr");
      for (const value of [label, numbers.format(matches), formatBits(addedBits)]) {
        const cell = document.createElement("td");
        cell.textContent = value;
        row.append(cell);
      }
      return row;
    }));
    const strongest = trail.reduce((first, item) => item.addedBits > first.addedBits ? item : first);
    section.querySelector("#strongest-condition").textContent =
      `Largest step in this sequence: ${strongest.label.toLowerCase()} (${formatBits(strongest.addedBits)} added).`;
    onLevelChange(level);
    if (announce) {
      announcement.textContent = `${stageName}. ${numbers.format(matchingRespondents)} survey matches. Dataset-wide k: ${numbers.format(k)}. Joint sample information: ${formatBits(jointBits)}.`;
    }
  }

  render(0, false);
  controls.hidden = false;

  slider.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary) return;
    cancelAnimationFrame(thumbAnimation);
    dragPointer = event.pointerId;
  });
  window.addEventListener("pointerup", (event) => {
    if (event.pointerId !== dragPointer) return;
    dragPointer = undefined;
    render(Math.round(Number(slider.value) / 50));
  });
  window.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== dragPointer) return;
    dragPointer = undefined;
    glideTo(currentLevel);
  });
  slider.addEventListener("keydown", (event) => {
    const previous = ["ArrowLeft", "ArrowDown", "PageDown"].includes(event.key);
    const next = ["ArrowRight", "ArrowUp", "PageUp"].includes(event.key);
    const level = event.key === "Home" ? 0 :
      event.key === "End" ? levels.length - 1 :
      previous ? currentLevel - 1 : next ? currentLevel + 1 : undefined;
    if (level === undefined) return;
    event.preventDefault();
    render(Math.max(0, Math.min(levels.length - 1, level)));
  });
  // Assistive controls can change the native range without sending a pointer or key event.
  slider.addEventListener("input", () => {
    if (dragPointer !== undefined) return;
    // Capture the direction even when the native action moves by less than half a stop.
    const value = Number(slider.value);
    const base = thumbStops[currentLevel];
    const level = Math.abs(value - base) >= 25 ?
      Math.round(value / 50) : currentLevel + Math.sign(value - base);
    render(Math.max(0, Math.min(levels.length - 1, level)));
  });
  resetButtons.forEach((button) => button.addEventListener("click", () => {
    if (currentLevel === 0) return;
    if (bar.contains(button)) document.querySelector(".brand").focus({ preventScroll: true });
    render(0);
  }));
  contactToggle.addEventListener("click", () => {
    contact.hidden = !contact.hidden;
    contactToggle.setAttribute("aria-expanded", String(!contact.hidden));
    contactToggle.textContent = contact.hidden ? "Reveal public contact details" : "Hide contact details";
  });
  reducedMotion.addEventListener("change", ({ matches }) => {
    if (!matches) return;
    glideTo(currentLevel);
    copyBindings.forEach(({ element }) => activeEffects.get(element)?.());
  });
}
