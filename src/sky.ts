// Geometry for the distance counter and the orbit and galaxy scenes. No React here, so the tests can run it.

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 0 before `from`, 1 after `to`, a straight line between. */
export const ramp = (frame: number, from: number, to: number) => clamp01((frame - from) / (to - from));

/** Distance covered since the first frame, in whole units. */
export const distance = (frame: number, fps: number, speed: number) => Math.floor((frame / fps) * speed);

/**
 * 1 when the counter sits in its corner, 0 when it is large in the middle. It is large through the first
 * scene, slips into the corner over its last 12 frames, and comes back out once the last line has been said.
 */
export const docked = (frame: number, firstEnd: number, total: number) => Math.min(ramp(frame, firstEnd - 12, firstEnd), 1 - ramp(frame, total - 45, total - 30));

/**
 * Earth's place, in orbit radii from where the Sun set off, after `years` orbits. The Sun moves along x and
 * covers `ratio` orbit widths per orbit. The orbit is seen a little from above (0.28) and tilted by `tilt`
 * degrees to the galaxy's disc, which runs along x. y is up.
 */
export const earth = (years: number, ratio: number, tilt: number, phase = 0) => {
  const a = phase + 2 * Math.PI * years;
  const r = (tilt * Math.PI) / 180;
  const [u, v] = [Math.cos(a), 0.28 * Math.sin(a)];
  return { x: 2 * ratio * years + u * Math.cos(r) - v * Math.sin(r), y: u * Math.sin(r) + v * Math.cos(r) };
};

/** Lines a headline takes. shortcut: assumes an average letter of 0.55 em; measure the text if headlines start to clip. */
export const headlineLines = (text: string, size: number, width: number) => Math.max(1, Math.ceil((text.length * size * 0.55) / width));

/**
 * Where a top-down picture of the galaxy goes on screen: scale k from picture pixels, and the screen point of
 * the picture's top left corner. The Sun's orbit fills 62% of the safe height, as long as the picture is not
 * cropped to less than 1/1.2 of its width, and the orbit sits in the middle of the safe area.
 */
export const fitGalaxy = (size: [number, number], centre: [number, number], sun: [number, number], frame: { width: number; height: number }, safe: { top: number; bottom: number }) => {
  const radius = Math.hypot(sun[0] - centre[0], sun[1] - centre[1]);
  const room = frame.height - safe.top - safe.bottom;
  const k = Math.min((0.62 * room) / (2 * radius), (frame.width * 1.2) / size[0]);
  const middle = [(centre[0] + sun[0]) / 2, (centre[1] + sun[1]) / 2];
  return { k, x: frame.width / 2 - middle[0] * k, y: safe.top + room / 2 - middle[1] * k, radius: radius * k };
};

/** Points along a circle around c, clockwise on screen from angle `from` for `turn` of a full turn. */
export const arc = (c: [number, number], radius: number, from: number, turn: number, steps = 120) =>
  Array.from({ length: Math.max(2, Math.ceil(steps * turn) + 1) }, (_, i) => {
    const a = from + (2 * Math.PI * turn * i) / Math.max(1, Math.ceil(steps * turn));
    return [c[0] + radius * Math.cos(a), c[1] + radius * Math.sin(a)];
  });

/** One scale for a journey across `width` pixels: the bodies' radii and the distance between their centres agree. */
export const tripScale = (width: number, margin: number, km: number, sizes: [number, number]) => {
  const k = (width - 2 * margin) / km;
  return { k, from: (sizes[0] / 2) * k, to: (sizes[1] / 2) * k };
};

/** n points spread evenly over a disc of radius 1, the first at its centre, like the seeds of a sunflower. */
export const sunflower = (n: number) =>
  Array.from({ length: n }, (_, i) => {
    const [r, a] = [Math.sqrt(i / n), i * Math.PI * (3 - Math.sqrt(5))];
    return [r * Math.cos(a), r * Math.sin(a)];
  });

/** How far a steady pull has bent a path off its straight line, 0 to 1, after the share t of the time. */
export const orbitBend = (t: number) => t * t;

/** Millions of years ago: the first dinosaurs, and the last ones that were not birds. */
export const DINOSAURS = { first: 230, last: 66 };
/** Where a moment of the past falls in the lap we are finishing, 0 when it began to 1 now. */
export const clockAngle = (millionYearsAgo: number) => (230 - millionYearsAgo) / 230;

/** The nudge a far galaxy seems to get: toward the point we fall toward, largest at right angles to it, none at it. */
export const dipole = (at: [number, number], apex: [number, number], quarter: number, largest: number) => {
  const [dx, dy] = [apex[0] - at[0], apex[1] - at[1]];
  const d = Math.hypot(dx, dy);
  const push = largest * Math.sin((Math.min(d / quarter, 1) * Math.PI) / 2);
  return d ? [(dx / d) * push, (dy / d) * push] : [0, 0];
};

export type Lens = { mass: number; core: number; oval: number };
/**
 * Where the images of a point behind a lens appear, first arrival first. The lens is a stretched, softened isothermal
 * one, the usual first model of a galaxy. `size` is how much brighter an image is than the point itself (no sign);
 * `late` its arrival time in the lens's own unit: the longer way round plus the delay from the lens's gravity.
 */
export const lensImages = ({ mass, core, oval }: Lens, [bx, by]: [number, number]) => {
  const [ex, ey] = [1 - oval, 1 + oval];
  const depth = (x: number, y: number) => Math.sqrt(core * core + ex * x * x + ey * y * y);
  const from = (x: number, y: number) => [x - (mass * ex * x) / depth(x, y) - bx, y - (mass * ey * y) / depth(x, y) - by];
  const slopes = (x: number, y: number) => {
    const d3 = depth(x, y) ** 3;
    return [1 - (mass * ex * (core * core + ey * y * y)) / d3, (mass * ex * ey * x * y) / d3, 1 - (mass * ey * (core * core + ex * x * x)) / d3];
  };
  const found: { x: number; y: number; size: number; late: number }[] = [];
  const reach = 2.2 * mass;
  for (let i = 0; i <= 60; i++)
    for (let j = 0; j <= 60; j++) {
      let [x, y] = [reach * (i / 30 - 1), reach * (j / 30 - 1)];
      // Newton's method from every point of a grid; most of them walk to the same few answers.
      for (let n = 0; n < 40; n++) {
        const [fx, fy] = from(x, y);
        const [a, b, d] = slopes(x, y);
        const det = a * d - b * b;
        if (Math.abs(det) < 1e-9) break;
        const step = Math.min(1, (0.2 * mass) / Math.hypot((d * fx - b * fy) / det, (a * fy - b * fx) / det));
        [x, y] = [x - (step * (d * fx - b * fy)) / det, y - (step * (a * fy - b * fx)) / det];
      }
      const [fx, fy] = from(x, y);
      if (!(Math.hypot(fx, fy) < 1e-9) || found.some((o) => Math.hypot(o.x - x, o.y - y) < 1e-4)) continue;
      const [a, b, d] = slopes(x, y);
      found.push({ x, y, size: 1 / Math.abs(a * d - b * b), late: ((x - bx) ** 2 + (y - by) ** 2) / 2 - mass * depth(x, y) });
    }
  return found.sort((p, q) => p.late - q.late);
};
