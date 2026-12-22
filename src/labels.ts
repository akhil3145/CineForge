type Box = { x: number; y: number; w: number; h: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Puts each label around its point so that together they cover as little as possible of each other, of the
 * points and of the frame's edge. Tries every combination, because a good place for one can block the next.
 * Below comes first, because routes curve upwards. Returns the place of each label's top left corner.
 */
export const placeLabels = (points: Box[], area: Box, gap = 32) => {
  const dots = points.map((p) => ({ x: p.x - 22, y: p.y - 22, w: 44, h: 44 }));
  const options = points.map(({ x, y, w, h }, i) => {
    const across = (left: number) => Math.min(Math.max(left, area.x), area.x + area.w - w);
    const places = [[across(x - w / 2), y + gap], [across(x - w / 2), y - gap - h], [x + gap, y - h / 2], [x - gap - w, y - h / 2], ...[y + gap, y - gap - h].flatMap((top) => [[across(x - 30), top], [across(x - w + 30), top]])];
    return places.map(([left, top]) => {
      const box = { x: left, y: top, w, h };
      return { box, cost: w * h - overlap(box, area) + dots.reduce((sum, d, n) => sum + (n === i ? 0 : overlap(box, d)), 0) };
    });
  });
  let best = { cost: Infinity, boxes: [] as Box[] };
  const place = (boxes: Box[], cost: number) => {
    if (cost >= best.cost) return;
    if (boxes.length === points.length) best = { cost, boxes };
    else for (const o of options[boxes.length]) place([...boxes, o.box], cost + o.cost + boxes.reduce((sum, b) => sum + overlap(o.box, b), 0));
  };
  place([], 0);
  return best.boxes;
};

/** Whole numbers stay whole; a small value keeps its first digit, so 0.004 never shows as 0.0. */
export const decimals = (value: number) => (value % 1 ? Math.max(1, Math.ceil(-Math.log10(value))) : 0);
