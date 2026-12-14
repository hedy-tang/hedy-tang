import { sourceRows, surveyCells } from "./hsls-counts.mjs";
import { evidence } from "./portfolio-evidence.mjs";

export { sourceRows };
export const levels = ["Full detail", "Broader", "Broadest"];
export const surveySize = surveyCells.reduce((total, row) => total + row.count, 0);

const portfolio = { sector: "Private school", math: true, summer: true, sports: true };
const count = (predicate) => surveyCells.reduce((total, row) => total + (predicate(row) ? row.count : 0), 0);
export const bits = (part, total) => part > 0 && total > 0 ? -Math.log2(part / total) || 0 : null;

const conditions = [
  { label: "Math competition or organized sport", keeps: (row) => row.math || row.sports },
  { label: "Math competition", keeps: (row) => row.math },
  { label: "Organized sports outside school", keeps: (row) => row.sports },
  { label: "Math summer program", keeps: (row) => row.summer },
  { label: "Private school sector", keeps: (row) => row.sector === "Private school" },
];

export function generalize(profile, level) {
  switch (level) {
    case 0: return { sector: profile.sector, math: profile.math, summer: profile.summer, sports: profile.sports };
    case 1: return { math: profile.math, sports: profile.sports };
    case 2: return { participation: profile.math || profile.sports };
    default: throw new RangeError("Invalid generalization level");
  }
}

export function analyze(level) {
  const profile = generalize(portfolio, level);
  const target = JSON.stringify(profile);
  const index = new Map();

  for (const cell of surveyCells) {
    // A cell is a multiplicity of observed records with identical survey fields.
    const key = JSON.stringify(generalize(cell, level));
    index.set(key, (index.get(key) ?? 0) + cell.count);
  }

  const matchingRespondents = index.get(target) ?? 0;
  const otherCounts = [...index.entries()].filter(([key]) => key !== target).map(([, count]) => count);
  const groups = matchingRespondents ? [matchingRespondents, ...otherCounts] : [0, ...otherCounts];
  const trail = [];
  let previous = surveySize;
  const conditionCount = [5, 3, 1][level];

  for (let i = 0; i < conditionCount; i++) {
    const active = conditions.slice(0, i + 1);
    const matches = count((row) => active.every(({ keeps }) => keeps(row)));
    trail.push({ label: conditions[i].label, matches, addedBits: bits(matches, previous) });
    previous = matches;
  }

  return {
    profile, matchingRespondents, k: Math.min(...index.values()), groups, trail,
    jointBits: bits(matchingRespondents, surveySize),
    awardBound: level === 0 ? { lower: 0, upper: evidence.champion.measure.numerator } : null,
  };
}

const math = (row) => row.math;
const sports = (row) => row.sports;
const summer = (row) => row.summer;
const both = (row) => row.math && row.sports;

export const scenarios = {
  "math-sports": { a: math, b: sports },
  "sports-summer": { a: both, b: summer },
};

export function dependence(key) {
  const { a, b } = scenarios[key];
  const left = count(a);
  const right = count(b);
  return {
    lowest: Math.max(0, left + right - surveySize),
    highest: Math.min(left, right),
    observed: count((row) => a(row) && b(row)),
    underIndependence: left * right / surveySize,
  };
}
