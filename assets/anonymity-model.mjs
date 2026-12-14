import { sourceRows, surveyCells } from "./hsls-counts.mjs";

export { sourceRows };

export const levels = ["Full detail", "Broader", "Broadest"];

const portfolio = {
  sector: "Private school",
  math: true,
  sports: true,
};

export const surveySize = surveyCells.reduce((total, row) => total + row.count, 0);
export const surveyCounts = surveyCells.reduce((counts, row) => {
  if (row.math) counts.math += row.count;
  if (row.sports) counts.sports += row.count;
  if (row.math && row.sports) counts.both += row.count;
  return counts;
}, { math: 0, sports: 0, both: 0 });

export function generalize(profile, level) {
  if (!Number.isInteger(level) || level < 0 || level >= levels.length) {
    throw new RangeError("Invalid generalization level");
  }

  switch (level) {
    case 0:
      return { sector: profile.sector, math: profile.math, sports: profile.sports };
    case 1:
      return { math: profile.math, sports: profile.sports };
    case 2:
      return { participation: profile.math || profile.sports };
  }
}

export function analyze(level) {
  const profile = generalize(portfolio, level);
  const profileKey = JSON.stringify(profile);
  // Add the portfolio separately. The historical survey counts never include it.
  const profileGroup = { values: profile, count: 1 };
  const groupsByKey = new Map([[profileKey, profileGroup]]);

  for (const cell of surveyCells) {
    // A cell represents repeated identical tuples. Generalizing it once, then
    // adding its frequency, is equivalent to transforming each respondent.
    const values = generalize(cell, level);
    const key = JSON.stringify(values);
    if (!groupsByKey.has(key)) groupsByKey.set(key, { values, count: 0 });
    groupsByKey.get(key).count += cell.count;
  }

  const groups = [...groupsByKey.values()];
  return {
    profile,
    profileSize: profileGroup.count,
    matchingRespondents: profileGroup.count - 1,
    k: Math.min(...groups.map((group) => group.count)),
    groups,
    profileGroup,
  };
}
