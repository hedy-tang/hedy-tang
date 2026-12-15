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

enableDisclosures();
enableEmailCopy();
enableAnonymity(reducedMotion, enableResearchSearch());
