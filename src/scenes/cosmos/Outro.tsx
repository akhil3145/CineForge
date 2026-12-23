import { AbsoluteFill } from "remotion";
import { AMBER } from "../../kit";
import { Deep, Glint, go, Label, LAND, mix, Svg, useShot, type View } from "./parts";

/** The closing line: a light goes once round and lands on the word it asks for. */
export const Outro: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene);
  const [cx, cy] = [w / 2, h * 0.4];
  const land = go(f, at - 10, at + 6, LAND);
  const turn = -Math.PI / 2 + 2 * Math.PI * go(f, 0, at + 4);
  const r = w * 0.3;
  const long = 2 * Math.PI * r;
  return (
    <AbsoluteFill>
      <Deep drift={3 + p} glow={mix(0.8, 1.3, land)} />
      <Svg w={w} h={h}>
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={AMBER} strokeWidth={6} strokeLinecap="round" strokeDasharray={`${long * go(f, 0, at + 4)} ${long}`} transform={`rotate(-90 ${cx} ${cy})`} opacity={0.75} />
        <circle cx={cx} cy={cy} r={r + w * 0.14 * go(f, at + 4, at + 34, LAND)} fill="none" stroke={AMBER} strokeWidth={4} opacity={f > at + 4 ? 0.5 * (1 - go(f, at + 4, at + 34)) : 0} />
        <Glint x={cx + r * Math.cos(turn)} y={cy + r * Math.sin(turn)} r={20 + 2 * Math.sin(f / 5)} shown={go(f, 0, 6)} />
        <Label x={cx} y={cy + 38} size={112} weight={760} shown={land}>Follow</Label>
      </Svg>
    </AbsoluteFill>
  );
};
