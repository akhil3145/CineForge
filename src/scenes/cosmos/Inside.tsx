import { AbsoluteFill } from "remotion";
import { AMBER, EMBER, INK, tint } from "../../kit";
import { Chalk, go, mix, Person, seeded, Svg, useShot, type View } from "./parts";

const ROWS = seeded("proof", 34 * 16);

/** A machine's proof: line after line, running away from us on the ground and overhead. `lit` is the row the torch has reached. */
const Lines: React.FC<{ w: number; h: number; run: number; lit?: number; far: number }> = ({ w, h, run, lit, far }) => (
  <g>
    {[1, -1].flatMap((side) => Array.from({ length: 34 }, (_, k) => {
      const z = 1 + (k - (run % 1)) * 0.34;
      const y = far * h + (side * h * 0.52) / z;
      const wide = (w * 3.1) / z;
      const gold = side === 1 && k === lit;
      let x = w / 2 - wide / 2;
      return (
        <g key={`${side}${k}`} opacity={gold ? 1 : Math.min(1, 1.15 - k / 34) * (side === 1 ? 0.75 : 0.4)}>
          {ROWS.slice(((k + Math.floor(run)) % 34) * 16, ((k + Math.floor(run)) % 34) * 16 + 16).map(([a, b], i) => {
            const [from, long] = [x, wide * (0.02 + a * 0.065)];
            x += long + wide * (0.006 + b * 0.012);
            return <rect key={i} x={from} y={y} width={long} height={Math.max(1.6, 17 / z)} rx={Math.max(0.8, 8 / z)} fill={gold ? AMBER : EMBER} opacity={gold ? 1 : 0.35 + b * 0.6} />;
          })}
        </g>
      );
    }))}
  </g>
);

/** Behind the door. 0: nothing but the machine's lines, rushing by. 1: one of us walks in, and the torch turns one line gold. */
export const Inside: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 14);
  const alone = scene.stage === 0;
  const cx = w / 2;
  const lit = alone ? 0 : go(f, at - 4, at + 14);
  return (
    <AbsoluteFill style={{ background: INK }}>
      <AbsoluteFill style={{ background: `radial-gradient(ellipse 60% 22% at 50% 41%, ${tint(EMBER, 0.32)}, transparent)` }} />
      <AbsoluteFill style={{ transform: `scale(${alone ? mix(1.12, 1, p) : mix(1, 1.05, p)})`, transformOrigin: "50% 41%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          <Lines w={w} h={h} run={alone ? f * 0.11 : 0} far={0.41} lit={lit > 0.5 ? 9 : undefined} />
          {alone ? null : <>
            <ellipse cx={cx + 40} cy={h * 0.41 + (h * 0.52) / (1 + 9 * 0.34)} rx={300 * lit} ry={64} fill={AMBER} opacity={0.42 * lit} filter="url(#soft)" />
            <ellipse cx={cx - 40} cy={mix(h * 0.72, h * 0.681, go(f, 0, 26))} rx={92} ry={13} fill="#000" opacity={0.75} />
            <Person x={cx - 40} y={mix(h * 0.72, h * 0.68, go(f, 0, 26))} h={mix(275, 250, go(f, 0, 26))} step={(1 - go(f, 18, 30)) * Math.sin(f / 3.4) + 0.5} torch={mix(30, 13, go(f, 4, at + 8))} reach={190} />
          </>}
        </Svg>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse 80% 55% at 50% 50%, transparent 45%, rgba(0,0,0,.88))" }} />
    </AbsoluteFill>
  );
};
