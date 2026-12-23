import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER, INK, tint } from "../../kit";
import { along, clamp, Glint, go, line, mix, seeded, Svg, useShot, type View } from "./parts";

const COLOURS = [EMBER, "#8de0b0", "#f7a8c4", "#c9b2ff", AMBER];
// Corner points of each road, across and down as shares of the frame. Same door, same finish; the last is the longest.
const ROADS = [
  [[0.5, 0.17], [0.5, 0.29], [0.62, 0.29], [0.62, 0.45], [0.5, 0.45], [0.5, 0.63]],
  [[0.5, 0.17], [0.5, 0.23], [0.38, 0.23], [0.38, 0.51], [0.5, 0.51], [0.5, 0.63]],
  [[0.5, 0.17], [0.5, 0.29], [0.74, 0.29], [0.74, 0.57], [0.5, 0.57], [0.5, 0.63]],
  [[0.5, 0.17], [0.5, 0.23], [0.26, 0.23], [0.26, 0.57], [0.5, 0.57], [0.5, 0.63]],
  [[0.5, 0.17], [0.5, 0.2], [0.86, 0.2], [0.86, 0.4], [0.74, 0.4], [0.74, 0.35], [0.14, 0.35], [0.14, 0.63], [0.5, 0.63]],
];
const BLOCKS = seeded("town", 8 * 15);
const WHEN = [0.72, 0.8, 0.88, 0.96, 1.62]; // when each arrives, in lengths of the first shot's walk

/** A town at night from above. Five friends leave one door together and take five roads. */
export const Friends: View = ({ scene }) => {
  const { f, w, h, p, total, at, then } = useShot(scene);
  const second = scene.stage === 1;
  const roads = ROADS.map((corners) => corners.slice(1).flatMap(([x, y], i) => { const [a, b] = corners[i]; const n = Math.max(2, Math.round((Math.abs(x - a) * w + Math.abs(y - b) * h) / 12)); return Array.from({ length: n }, (_, k) => [mix(a, x, k / n) * w, mix(b, y, k / n) * h]); }));
  const walk = second ? 0.62 + 0.4 * (f / Math.max(24, total - 8)) : 0.62 * clamp((f - at) / Math.max(1, total - at));
  const zoom = second ? mix(1.12, 1.2, p) : mix(1.16, 1.12, go(f, 0, total));
  return (
    <AbsoluteFill style={{ background: "#070915", overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `perspective(1900px) rotateX(${mix(20, 14, second ? 1 : p)}deg) scale(${zoom}) translateY(${second ? mix(0, -34, p) : 0}px)`, transformOrigin: "50% 42%" }}>
        <Svg w={w} h={h}>
          {BLOCKS.map(([a, b, c, d], i) => {
            const [x, y] = [((i % 8) * 0.12 + 0.02) * w, (Math.floor(i / 8) * 0.0575 + 0.0) * h + 14];
            const [bw, bh] = [0.12 * w - 26, 0.0575 * h - 26];
            const lit = [a, b, c, d].map((v, k) => v > 0.62 && Math.sin(f / 23 + v * 40 + k) > -0.75);
            return <g key={i}><rect x={x + 13} y={y} width={bw} height={bh} rx={7} fill="#10142a" stroke="#1d2342" strokeWidth={2} />{lit.map((on, k) => on ? <rect key={k} x={x + 26 + (k % 2) * 40} y={y + 16 + Math.floor(k / 2) * 32} width={11} height={13} fill={AMBER} opacity={0.45} /> : null)}</g>;
          })}
          {roads.map((road, i) => {
            const reach = clamp(walk / WHEN[i]);
            const shown = second ? 1 : go(f, then - 8 + i * 3, then + 10 + i * 3);
            // Before they set off they come out one by one and stand side by side at the door.
            const wait = second ? 0 : 1 - go(f, at - 2, at + 9);
            const [onX, onY] = along(road, reach);
            const [x, y] = [onX + (i - 2) * 82 * wait, onY + 74 * wait - (second ? 0 : 60 * (1 - go(f, 8 + i * 6, 17 + i * 6)))];
            const off = (i - 2) * 5; // side by side where roads are shared
            return (
              <g key={i} transform={`translate(${off} ${off * 0.6})`}>
                <path d={line(road)} fill="none" stroke={COLOURS[i]} strokeWidth={4} strokeDasharray="2 13" strokeLinecap="round" opacity={0.5 * shown} />
                <path d={line(road.slice(0, Math.max(2, Math.floor(reach * road.length))))} fill="none" stroke={COLOURS[i]} strokeWidth={i === 4 && second ? 10 : 7} strokeLinecap="round" strokeLinejoin="round" opacity={reach > 0 ? 0.9 : 0} />
                {reach >= 1 ? <circle cx={x} cy={y} r={30 + go(walk, WHEN[i], WHEN[i] + 0.14) * 90} fill="none" stroke={COLOURS[i]} strokeWidth={5} opacity={0.8 * (1 - go(walk, WHEN[i], WHEN[i] + 0.14))} /> : <Glint x={x} y={y} r={second && i === 4 ? 17 + 2 * Math.sin(f / 3) : 14} colour={COLOURS[i]} rays={0} shown={second ? 1 : go(f, 8 + i * 6, 15 + i * 6)} />}
              </g>
            );
          })}
          <g transform={`translate(${w / 2} ${h * 0.155})`}><path d="M-62 34V-14L0 -62L62 -14V34Z" fill={INK} stroke={CREAM} strokeWidth={6} strokeLinejoin="round" /><rect x={-15} y={-4} width={30} height={38} fill={AMBER} /></g>
          <g transform={`translate(${w / 2} ${h * 0.64})`}><circle r={52} fill={tint(CREAM, 0.12)} stroke={CREAM} strokeWidth={5} /><circle r={18 + 3 * Math.sin(f / 7)} fill={CREAM} /></g>
        </Svg>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 60% at 50% 42%, transparent 45%, rgba(5,6,13,.92))" }} />
    </AbsoluteFill>
  );
};
