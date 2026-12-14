// The authored disclosure copy comes from the same source as the static HTML.
import { portfolioCopy } from "./portfolio-render.mjs";

export const broaderCopy = [1, 2].map((level) =>
  Object.fromEntries(Object.entries(portfolioCopy).map(([key, values]) => [key, values[level]]))
);
