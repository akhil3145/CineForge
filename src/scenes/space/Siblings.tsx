import { AbsoluteFill, random } from "remotion";
import { AMBER, CREAM, EMBER, INK, Night } from "../../kit";
import { ramp } from "../../sky";
import { ease, mix, Text, useStage, type View } from "./parts";

const BORN = Array.from({ length: 90 }, (_, i) => ({ r: random(`br${i}`) - 0.5, a: random(`ba${i}`) - 0.5, v: random(`bv${i}`) - 0.5, s: 3 + 4 * random(`bs${i}`) }));

/** The stars born with the Sun: one tight cluster, then strung out all the way round the disc. */
export const Siblings: View = ({ scene }) => {
  const { frame, width, height, total, support, area, cx, cy, at } = useStage(scene, 30);
  const R = Math.min(area.w, area.h) * 0.4;
  const t = ease(ramp(frame, at - 22, total - 6));
  const base = -0.9 + (frame / 30) * 0.35;
  const place = (r: number, a: number): [number, number] => [cx + r * Math.cos(a), cy + 0.62 * r * Math.sin(a)];
  const sun = place(R, base);
  return (
    <AbsoluteFill>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <defs><radialGradient id="faint"><stop offset="0" stopColor={CREAM} stopOpacity={0.4} /><stop offset="0.3" stopColor={EMBER} stopOpacity={0.16} /><stop offset="1" stopColor={EMBER} stopOpacity={0} /></radialGradient></defs>
        <ellipse cx={cx} cy={cy} rx={R * 1.35} ry={R * 0.84} fill="url(#faint)" />
        <ellipse cx={cx} cy={cy} rx={R} ry={R * 0.62} fill="none" stroke={CREAM} strokeOpacity={0.14} strokeWidth={2} />
        {BORN.map((b, i) => {
          // Stars a little closer in go round a little faster; over billions of years that spreads them everywhere.
          const [x, y] = place(R * (1 + b.r * mix(0.13, 0.5, t)), base + b.a * 0.14 + b.v * 2 * Math.PI * t);
          return <circle key={i} cx={x} cy={y} r={b.s} fill={EMBER} opacity={0.9} />;
        })}
        <circle cx={sun[0]} cy={sun[1]} r={14} fill={AMBER} stroke={INK} strokeWidth={4} />
        <Text x={sun[0]} y={sun[1] - 34} size={support * 0.85} colour={AMBER}>Sun</Text>
      </svg>
    </AbsoluteFill>
  );
};
