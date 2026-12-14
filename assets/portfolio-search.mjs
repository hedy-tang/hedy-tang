import { projects, themes } from "./portfolio-data.mjs";

export function researchText(project, level) {
  const fields = [project.title, project.institution, project.mentor, project.role, project.summary,
    project.status, project.output, project.contribution, ...project.questions.flatMap(({ title, description }) => [title, description])];
  return fields.map((field) => field[level] ?? "").join(" ").toLocaleLowerCase("en-US");
}

export function enableResearchSearch() {
  const form = document.querySelector(".research-filters");
  if (!form) return () => {};
  const input = form.querySelector("#research-query");
  const theme = form.querySelector("#research-theme");
  const status = form.querySelector("#research-results");
  const empty = document.querySelector(".research-empty");
  const cards = projects.map((project) => ({ project, element: document.getElementById(project.id) }));
  let level = 0;

  function refresh() {
    const terms = input.value.trim().toLocaleLowerCase("en-US").split(/\s+/).filter(Boolean);
    let count = 0;
    for (const { project, element } of cards) {
      const description = researchText(project, level);
      const matches = (!theme.value || project.concepts.includes(theme.value)) &&
        terms.every((term) => description.includes(term));
      element.hidden = !matches;
      if (matches) count++;
    }
    empty.hidden = count !== 0;
    status.textContent = `${count} of ${cards.length} research projects shown.`;
  }

  function clear() {
    input.value = "";
    theme.value = "";
    refresh();
  }

  form.hidden = false;
  input.addEventListener("input", refresh);
  theme.addEventListener("change", refresh);
  form.querySelector("#clear-research").addEventListener("click", () => {
    clear();
    input.focus();
  });
  document.addEventListener("click", (event) => {
    const anchor = event.target.closest("a[href^='#']");
    const target = anchor && document.getElementById(anchor.hash.slice(1));
    if (target?.matches("[data-research-card][hidden]")) clear();
  });
  // Fail the check during development if an authored theme has no definition.
  for (const { project } of cards) {
    if (project.concepts.some((concept) => !Object.hasOwn(themes, concept))) {
      throw new Error(`Unknown research theme on ${project.id}`);
    }
  }
  return (nextLevel) => {
    level = nextLevel;
    refresh();
  };
}
