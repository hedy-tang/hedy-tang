import { analyze, levels, sourceRows, surveyCounts, surveySize } from "./anonymity-model.mjs";
import { broaderCopy } from "./anonymity-copy.mjs";

const svgNamespace = "http://www.w3.org/2000/svg";
const numbers = new Intl.NumberFormat("en-US");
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
    const total = groups.reduce((count, group) => count + group.count, 0);
    let left = 5;
    const usableWidth = 390;
    shapes.forEach((frame, index) => {
      const width = groups[index] ? usableWidth * groups[index].count / total : 0;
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

export function enableAnonymity(reducedMotion) {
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
  const profileValues = section.querySelector("#profile-values");
  const profileFields = [...profileValues.querySelectorAll("[data-profile-field]")];
  const bar = document.querySelector("#generalization-bar");
  const activeLevel = bar.querySelector("#active-generalization");
  const resetButtons = [...document.querySelectorAll("[data-restore-detail]")];
  const mentorship = document.querySelector("#featured-mentor");
  const projectDate = document.querySelector("#featured-date");
  const startDate = document.querySelector("#featured-start");
  const featuredFacts = document.querySelector(".featured-facts");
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

  referenceDescription.textContent = `The table uses 2012 follow-up answers from the U.S. High School Longitudinal Study of 2009. It includes ${numbers.format(surveySize)} complete cases among the first ${numbers.format(sourceRows)} records in the public release, plus one portfolio record. The site uses aggregate counts only.`;
  const overlap = section.querySelector("#survey-overlap");
  const share = (count) => percentages.format(count / surveySize);
  overlap.textContent = `Across school sectors, ${share(surveyCounts.math)} reported math competitions, ${share(surveyCounts.sports)} reported organized sports outside school, and ${share(surveyCounts.both)} reported both.`;
  referenceDescription.hidden = false;
  overlap.hidden = false;
  profileValues.hidden = false;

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
    const { profile, profileSize: matching, matchingRespondents, k, groups } = analyze(level);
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
    if (announce) {
      for (const { element, full, key } of copyBindings) {
        updateCopy(element, copy?.[key] ?? full, reducedMotion);
      }
    }
    document.title = reset ? defaultTitle : `${copy.name} | Research Portfolio`;
    for (const element of fullOnly) element.hidden = !reset;
    for (const element of untilBroadest) element.hidden = level === 2;
    mentorship.hidden = !reset;
    projectDate.hidden = level === 2;
    featuredFacts.hidden = mentorship.hidden && projectDate.hidden;
    startDate.textContent = ["Winter 2025", "2025", ""][level];
    updateContact(reset);

    graphic(groups);
    profileSize.textContent = numbers.format(matching);
    datasetK.textContent = numbers.format(k);
    description.textContent = `${numbers.format(matchingRespondents)} of ${numbers.format(surveySize)} survey respondents match (${share(matchingRespondents)}).`;
    for (const field of profileFields) {
      const value = profile[field.dataset.profileField];
      field.parentElement.hidden = value === undefined;
      field.textContent = typeof value === "boolean" ? (value ? "Yes" : "No") : (value ?? "");
    }
    if (announce) {
      announcement.textContent = `${stageName}. ${description.textContent} My group including me: ${numbers.format(matching)}. Dataset-wide k: ${numbers.format(k)}.`;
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
