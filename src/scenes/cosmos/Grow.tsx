import { AbsoluteFill } from "remotion";
import { EMBER } from "../../kit";
import { clamp, Deep, Glint, go, mix, Svg, useShot, type View } from "./parts";

const SIDE = [-2, -1, 0, 1, 2];
const NODES = SIDE.flatMap((x) => SIDE.flatMap((y) => SIDE.map((z) => [x, y, z])));

/** A lattice of galaxies seen from inside. The space between them grows; the galaxies do not. */
export const Grow: View = ({ scene }) => {
  const { f, w, h, p, total, at } = useShot(scene);
  const size = mix(0.5, 0.62, p) + 0.95 * go(f, at - 10, total + 26, (t) => t * t * (3 - 2 * t));
  const [a, b] = [0.5 + 0.35 * p, 0.42];
  const see = ([x, y, z]: number[]) => {
    const [u, v] = [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];
    const [up, far] = [y * Math.cos(b) - v * Math.sin(b), v * Math.cos(b) + y * Math.sin(b)];
    const d = 4.1 + far * size;
    return d < 0.7 ? null : { x: w / 2 + (u * size * w * 1.15) / d, y: h * 0.4 + (up * size * w * 1.15) / d, k: 3.4 / d, seen: clamp((d - 0.7) / 1.2) * clamp((9 - d) / 4) };
  };
  return (
    <AbsoluteFill>
      <Deep drift={p * 0.6} glow={1} />
      <Svg w={w} h={h}>
        {NODES.flatMap((n, i) => [0, 1, 2].map((axis) => {
          const m = n.map((v, k) => v + (k === axis ? 1 : 0));
          const [s, e] = [see(n), m[axis] > 2 ? null : see(m)];
          return s && e ? <line key={`${i}${axis}`} x1={s.x} y1={s.y} x2={e.x} y2={e.y} stroke={EMBER} strokeWidth={2.2 * s.k} opacity={0.3 * Math.min(s.seen, e.seen)} /> : null;
        }))}
        {NODES.map((n, i) => { const s = see(n); return s ? <Glint key={i} x={s.x} y={s.y} r={6.5 * s.k} shown={s.seen} colour={i % 3 ? "#ffcf94" : "#9cc4ff"} rays={0} /> : null; })}
      </Svg>
    </AbsoluteFill>
  );
};
