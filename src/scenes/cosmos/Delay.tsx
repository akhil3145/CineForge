import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER } from "../../kit";
import { Deep, Glint, go, Label, LAND, line, mix, Svg, useShot, type View } from "./parts";

const DAYS = 376;
/** A slow rise and a slower fall, as this kind of supernova does. The shape is a sketch; the gap is the measured one. */
const glow = (d: number) => (d < 0 ? 0 : (d / 90) ** 2 * Math.exp(2 * (1 - d / 90)));

/** The same explosion's rise and fall, seen twice. The gap between the two is what gets measured. */
export const Delay: View = ({ scene }) => {
  const { f, w, h, p, total, at } = useShot(scene);
  const [left, right, floor] = [w * 0.1, w * 0.94, h * 0.55];
  const x = (d: number) => mix(left, right, d / 760);
  const curve = (from: number, high: number) => Array.from({ length: 110 }, (_, i) => { const d = from + (i / 109) * 370; return [x(d), floor - high * glow(d - from)]; });
  const [first, second] = [curve(0, h * 0.26), curve(DAYS, h * 0.13)];
  const a = go(f, 0, 26);
  const b = go(f, 12, at + 14);
  const gap = go(f, at - 4, at + 20, LAND);
  const [x1, x2, y] = [x(90), x(90 + DAYS), h * 0.235];
  const drawn = (pts: number[][], t: number) => pts.slice(0, Math.max(2, Math.ceil(t * pts.length)));
  return (
    <AbsoluteFill>
      <Deep drift={p} glow={0.7} />
      <Svg w={w} h={h}>
        <g transform={`translate(${w / 2} ${h * 0.4}) scale(${mix(1, 1.045, f / total)}) translate(${-w / 2} ${-h * 0.4})`}>
          <line x1={left - 30} x2={right} y1={floor} y2={floor} stroke={CREAM} strokeWidth={3} opacity={0.4} />
          {([[first, EMBER, a], [second, AMBER, b]] as const).map(([pts, colour, t], i) => <g key={i}><path d={`${line(drawn(pts, t))}L${drawn(pts, t).at(-1)![0]} ${floor}L${pts[0][0]} ${floor}Z`} fill={colour} opacity={0.13} /><path d={line(drawn(pts, t))} fill="none" stroke={colour} strokeWidth={7} strokeLinecap="round" />{t > 0 && t < 1 ? <Glint x={drawn(pts, t).at(-1)![0]} y={drawn(pts, t).at(-1)![1]} r={11} colour={colour} rays={0.5} /> : null}</g>)}
          <Label x={x(90)} y={floor + 58} size={36} colour={EMBER} shown={go(f, 8, 24)}>2014</Label><Label x={x(90 + DAYS)} y={floor + 58} size={36} colour={AMBER} shown={go(f, 22, 38)}>2015</Label>
          {[x1, x2].map((v, i) => <line key={i} x1={v} x2={v} y1={y} y2={i ? floor - h * 0.13 : floor - h * 0.26} stroke={CREAM} strokeWidth={2.5} strokeDasharray="3 11" strokeLinecap="round" opacity={0.6 * gap} />)}
          <line x1={x1} x2={mix(x1, x2, gap)} y1={y} y2={y} stroke={CREAM} strokeWidth={6} strokeLinecap="round" opacity={gap > 0 ? 1 : 0} />
          <Label x={(x1 + x2) / 2} y={y - 40} size={112} weight={680} shown={gap}>{Math.round(DAYS * gap)} din</Label>
          <Label x={w / 2} y={floor + 122} size={28} shown={0.75 * go(f, at, at + 16)}>{`curves: sketch · gap: ${scene.note}`}</Label>
        </g>
      </Svg>
    </AbsoluteFill>
  );
};
