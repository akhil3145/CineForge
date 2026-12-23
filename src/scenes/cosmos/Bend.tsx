import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER } from "../../kit";
import { clamp, Deep, Glint, go, line, mix, seeded, Svg, useShot, type View } from "./parts";

const CLUSTER = seeded("bend", 26);
const N = 17; // lines each way

/** Space as a sheet: it sinks under a crowd of galaxies, and light that runs across it has to turn. */
export const Bend: View = ({ scene }) => {
  const { f, w, h, p, at, then } = useShot(scene);
  const weight = go(f, at - 10, at + 26);
  const turn = -0.5 + 0.42 * p;
  const tilt = mix(0.62, 0.86, p);
  const sink = (x: number, y: number) => (-0.62 * weight) / Math.sqrt(1 + (x * x + y * y) * 9);
  const see = (x: number, y: number, z: number) => {
    const [a, b] = [x * Math.cos(turn) - y * Math.sin(turn), x * Math.sin(turn) + y * Math.cos(turn)];
    const far = 3.3 + b * Math.cos(tilt) - z * Math.sin(tilt);
    const k = (w * 1.32) / far;
    return [w / 2 + a * k, h * 0.41 + (-b * Math.sin(tilt) - z * Math.cos(tilt)) * k, far];
  };
  const place = (i: number) => (i / (N - 1) - 0.5) * 3.4;
  const thread = (x: (t: number) => number, y: (t: number) => number) => Array.from({ length: 60 }, (_, i) => { const t = i / 59; return see(x(t), y(t), sink(x(t), y(t))); });
  // The ray comes in straight, and leaves turned toward the weight.
  const ray = Array.from({ length: 90 }, (_, i) => { const x = mix(-1.7, 1.7, i / 89); const y = 0.62 - 0.42 * weight * (0.5 + Math.atan(x * 3.4) / 2.6) * (x > -0.9 ? clamp((x + 0.9) / 0.8) : 0); return see(x, y, sink(x, y) + 0.02); });
  const straight = Array.from({ length: 40 }, (_, i) => { const x = mix(-1.7, 1.7, i / 39); return see(x, 0.62, 0.02); });
  const drawn = go(f, then - 6, then + 22);
  const head = ray[Math.min(89, Math.floor(drawn * 89))];
  return (
    <AbsoluteFill>
      <Deep drift={p} glow={0.8} />
      <Svg w={w} h={h}>
        {Array.from({ length: N }, (_, i) => [thread((t) => mix(-1.7, 1.7, t), () => place(i)), thread(() => place(i), (t) => mix(-1.7, 1.7, t))]).flat().map((pts, i) => (
          <path key={i} d={line(pts)} fill="none" stroke={EMBER} strokeWidth={2.2} opacity={0.2 + 0.32 * clamp(1 - Math.abs(Math.floor(i / 2) - (N - 1) / 2) / (N / 2))} />
        ))}
        {CLUSTER.map(([a, b, c, d], i) => {
          const r = 0.05 + 0.36 * a * a;
          const [x, y] = [r * Math.cos(6.28 * b + p * 0.4), r * Math.sin(6.28 * b + p * 0.4)];
          const [sx, sy] = see(x, y, sink(x, y) + 0.1 + 0.16 * (c - 0.5));
          return <Glint key={i} x={sx} y={sy - (1 - weight) * h * 0.35 * (0.6 + d)} r={5 + 9 * d} shown={go(f, at - 12 + i * 0.4, at + 2 + i * 0.4)} colour="#ffcf94" rays={0} />;
        })}
        <path d={line(straight)} stroke={CREAM} strokeWidth={3} strokeDasharray="4 18" strokeLinecap="round" fill="none" opacity={0.55 * go(f, then - 14, then)} />
        <path d={line(ray.slice(0, Math.max(2, Math.floor(drawn * 89))))} stroke={AMBER} strokeWidth={18} opacity={0.22} strokeLinecap="round" fill="none" />
        <path d={line(ray.slice(0, Math.max(2, Math.floor(drawn * 89))))} stroke="#fff2d8" strokeWidth={6} strokeLinecap="round" fill="none" opacity={drawn > 0 ? 1 : 0} />
        <Glint x={head[0]} y={head[1]} r={15} shown={drawn > 0 ? 1 : 0} />
      </Svg>
    </AbsoluteFill>
  );
};
