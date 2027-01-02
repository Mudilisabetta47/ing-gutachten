/** Rounds an axis maximum to readable steps (0, ¼, ½, ¾, 1). */
export function niceTicks(max: number) {
  const step = [1, 2, 5, 10].map((f) => f * 10 ** Math.floor(Math.log10(Math.max(max, 100) / 4))).find((s) => s * 4 >= max) ?? max / 4;
  return [0, 1, 2, 3, 4].map((i) => i * step);
}
