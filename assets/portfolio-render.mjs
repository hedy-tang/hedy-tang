import { coverage, evidence } from "./portfolio-evidence.mjs";
import { distinctions, interests, profileCopy, programs, projects, technicalKnowledge, themes } from "./portfolio-data.mjs";

export const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

export const portfolioCopy = { ...profileCopy };

function field(key, values, tag = "span", attrs = "") {
  portfolioCopy[key] = values;
  return `<${tag} data-k-copy="${key}"${attrs ? ` ${attrs}` : ""}${values[0] == null ? " hidden" : ""}>${escapeHtml(values[0] ?? "")}</${tag}>`;
}

function disclosure(label, body, css = "project-details") {
  return `<details class="${css}"><summary>${escapeHtml(label)}</summary><div class="disclosure-body">${body}</div></details>`;
}

function evidenceLinks(references) {
  if (!references.length) return "";
  return `<p class="portfolio-links" data-full-detail>Context ${references.map((id) => {
    const item = evidence[id];
    return `<a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a>`;
  }).join(" · ")}</p>`;
}

function questions(project) {
  return `<div class="details-copy research-questions"><section><h4>My contribution</h4>${field(`${project.id}-contribution`, project.contribution, "p")}</section>${project.questions.map(({ title, description }, index) => {
    const id = `${project.id}-q${index}`;
    return `<section>${field(`${id}-title`, title, "h4")}${field(`${id}-description`, description, "p")}</section>`;
  }).join("")}${project.related.length ? `<p class="portfolio-links">Related research ${project.related.map((id) => {
    const related = projects.find((item) => item.id === id);
    return field(`${project.id}-related-${id}`, related.title, "a", `href="#${id}"`);
  }).join(" · ")}</p>` : ""}${evidenceLinks(project.references)}</div>`;
}

function projectMetadata(project) {
  return `<div class="project-meta">
    ${field(`${project.id}-role`, project.role, "strong")}
    ${field(`${project.id}-institution`, project.institution)}
    ${field(`${project.id}-mentor`, project.mentor)}
    ${field(`${project.id}-date`, project.date)}
  </div>`;
}

function outcome(project) {
  if (!project.output[0] && !project.status[0]) return "";
  const output = project.id === "sepsis" ? "" : field(`${project.id}-output`, project.output, "span");
  return `<p class="research-outcome">${field(`${project.id}-status`, project.status, "strong")} ${output}</p>`;
}

const icons = ["records", "representation", "classifier"];
const figureSteps = [
  [["Clinical records", "Microbiology culture text and longitudinal physiological measurements"], ["Clinical records", "Text and repeated observations"], ["Source records", "Text and time-series data"]],
  [["Representations", "TF-IDF n-grams and BioClinicalBERT embeddings"], ["Representations", "Term weighting and contextual embeddings"], ["Representations", "Statistical and learned features"]],
  [["Evaluation", "Logistic regression, stochastic gradient descent, and XGBoost"], ["Evaluation", "Linear and tree-based classifiers"], ["Evaluation", "Supervised model comparison"]],
];

export function renderFeatured() {
  const project = projects[0];
  return `<article class="featured" id="sepsis" data-research-card aria-labelledby="sepsis-title">
    <div class="featured-copy">
      <p class="project-label">Featured project</p>
      ${field("sepsis-title", project.title, "h3", 'id="sepsis-title"')}
      <div class="featured-meta">${projectMetadata(project)}</div>
      ${field("sepsis-summary", project.summary, "p")}
      ${outcome(project)}
      <p data-full-detail><a class="button button-secondary" href="./sepsis-cultures-proj/">Read the paper abstract</a></p>
      ${disclosure("Research questions and methods", questions(project))}
    </div>
    <figure class="method-figure" aria-labelledby="figure-title">
      <figcaption id="figure-title">From records to evaluation</figcaption>
      <ol class="method-steps">${figureSteps.map((step, index) => `<li>
        <span class="method-icon"><svg class="icon" aria-hidden="true"><use href="#icon-${icons[index]}"/></svg></span>
        <div>${field(`sepsis-figure-label-${index}`, step.map(([label]) => label), "strong")}${field(`sepsis-figure-detail-${index}`, step.map(([, description]) => description))}</div>
      </li>`).join("")}</ol>
    </figure>
  </article>`;
}

export function renderSelected() {
  return projects.slice(1).map((project, index) => `<article class="project-row${index === 6 ? " research-wide" : ""}" id="${project.id}" data-research-card aria-labelledby="${project.id}-title">
    <div class="project-visual ${index % 3 === 0 ? "privacy-visual" : index % 3 === 1 ? "quantum-visual" : "environment-visual"}" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="selected-copy">
      ${projectMetadata(project)}
      ${field(`${project.id}-title`, project.title, "h3", `id="${project.id}-title"`)}
      ${field(`${project.id}-summary`, project.summary, "p")}
      ${outcome(project)}
      ${disclosure("Research questions and methods", questions(project))}
    </div>
  </article>`).join("\n");
}

export function renderPrograms() {
  return programs.map(({ id, name, detail, references }) => `<li>${disclosure(
    name[0], `<div class="details-copy">${field(`program-${id}-detail`, detail, "p")}${evidenceLinks(references)}</div>`,
    "program-details",
  ).replace(`<summary>${escapeHtml(name[0])}</summary>`, `<summary>${field(`program-${id}-name`, name)}</summary>`)}</li>`).join("\n");
}

export function renderTechnical() {
  return technicalKnowledge.map(({ id, title, state, definition, prerequisites, related }) => disclosure(
    title[0], `<div class="details-copy">
    ${field(`skill-${id}-state`, state, "p", 'class="skill-state"')}
    ${field(`skill-${id}-definition`, definition, "p")}
    ${prerequisites?.length ? `<p data-full-detail>Foundations ${prerequisites.map(escapeHtml).join(", ")}</p>` : ""}
    <p class="portfolio-links">Related research ${related.map((projectId) => field(
      `skill-${id}-related-${projectId}`, projects.find((project) => project.id === projectId).title, "a", `href="#${projectId}"`,
    )).join(" · ")}</p></div>`, "program-details",
  ).replace(`<summary>${escapeHtml(title[0])}</summary>`, `<summary>${field(`skill-${id}-title`, title)}</summary>`)).join("\n");
}

export function renderDistinctions() {
  return distinctions.map(({ title, project }, index) => {
    const item = project ? field(`award-${index}`, title, "a", `href="#${project}"`) : field(`award-${index}`, title);
    return `<li${title[2] == null ? " data-through-broader" : ""}>${item}</li>`;
  }).join("\n");
}

function measureLabel(item) {
  const measure = item.measure;
  if (!measure) return "Joint prevalence unavailable";
  if (measure.denominator) return `${measure.numerator} of ${measure.denominator} in this event category`;
  if (measure.lowerBound) return `${measure.lowerBound.toLocaleString("en-US")}+ · ${measure.kind}`;
  if (measure.numerator) return `About ${measure.numerator.toLocaleString("en-US")} · ${measure.kind}`;
  return "Linked survey observations";
}

export function renderEvidence() {
  return coverage.map((category, index) => `<li>
    ${field(`evidence-${index}`, category.levels, "strong")}
    <p data-full-detail>${escapeHtml(category.comparison)}</p>
    ${category.sources.length ? `<ul class="evidence-sources" data-full-detail>${category.sources.map((key) => {
      const item = evidence[key];
      return `<li><a href="${escapeHtml(item.url)}">${escapeHtml(item.title)}</a>${item.roster ? ` · <a href="${escapeHtml(item.roster)}">Organizer’s results sheet</a>` : ""}
        <span>${escapeHtml(measureLabel(item))} · ${escapeHtml(item.population)}${item.year ? ` · ${item.year}` : ""}</span>
        <span>${escapeHtml(item.note)}</span></li>`;
    }).join("")}</ul>` : ""}
  </li>`).join("\n");
}

export function renderFilters() {
  return `<label>Search research <input type="search" id="research-query" placeholder="Search topics or methods"></label>
    <label>Theme <select id="research-theme"><option value="">All themes</option>
      ${Object.entries(themes).map(([id, label]) => `<option value="${id}">${escapeHtml(label)}</option>`).join("")}
    </select></label>
    <button class="button button-secondary" id="clear-research" type="button">Clear</button>
    <p class="visually-hidden" id="research-results" role="status"></p>`;
}

export const sections = {
  interests: interests.map((values, index) => field(`interest-${index}`, values, "li")).join("\n"),
  featured: renderFeatured(),
  selected: renderSelected(),
  programs: renderPrograms(),
  technical: renderTechnical(),
  distinctions: renderDistinctions(),
  evidence: renderEvidence(),
  filters: renderFilters(),
};
