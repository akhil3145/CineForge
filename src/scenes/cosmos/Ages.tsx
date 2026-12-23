import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER } from "../../kit";
import { Deep, Glint, go, Label, LAND, mix, Svg, useShot, type View } from "./parts";

/** The light falls through time, ten billion years to scale. The Earth forms when it is more than halfway here. */
export const Ages: View = ({ scene }) => {
  const { f, w, h, p, total, at } = useShot(scene);
  const long = h * 2.6;
  const when = (years: number) => (1 - years / 10) * long; // billions of years ago
  const fall = go(f, 6, total - 6, (t) => mix(t, t * t * (3 - 2 * t), 0.7));
  const y = fall * long;
  const x = w * 0.3;
  const eye = y - h * mix(0.3, 0.52, fall);
  const earth = go(y, when(4.54) - 90, when(4.54) + 120, LAND);
  return (
    <AbsoluteFill>
      <Deep drift={p * 3} tint={[0.3, 0.2, 0.5]} glow={0.8} />
      <Svg w={w} h={h}>
        <g transform={`translate(0 ${-eye})`}>
          <line x1={x} x2={x} y1={0} y2={long} stroke={CREAM} strokeWidth={3} opacity={0.3} />
          {Array.from({ length: 11 }, (_, i) => <g key={i} opacity={0.75}><line x1={x - 22} x2={x + 22} y1={when(i)} y2={when(i)} stroke={CREAM} strokeWidth={3} />{i ? <Label x={x - 44} y={when(i) + 14} size={40} anchor="end">{i}</Label> : null}</g>)}
          <line x1={x} x2={x} y1={0} y2={y} stroke={AMBER} strokeWidth={9} strokeLinecap="round" />
          <Glint x={x} y={0} r={20} shown={1} />
          <Label x={x + 70} y={14} size={54} weight={640} anchor="start" colour={AMBER} shown={go(f, at - 14, at + 6, LAND)}>dhamaka</Label>
          <Label x={x + 70} y={70} size={36} anchor="start" shown={go(f, at - 8, at + 12, LAND)}>lagbhag 10 arab saal pehle</Label>
          <g opacity={earth} transform={`translate(${x + 128} ${when(4.54)}) scale(${mix(0.3, 1, earth)})`}><circle r={52} fill="#17396e" /><path d="M-52 0a52 52 0 0 1 104 0a52 28 0 0 0 -104 0" fill="#5fa2f5" /><circle r={62} fill="none" stroke={EMBER} strokeWidth={4} opacity={0.5} /></g>
          <Label x={x + 214} y={when(4.54) - 4} size={48} weight={640} anchor="start" colour={EMBER} shown={earth}>Dharti bani</Label>
          <Label x={x + 214} y={when(4.54) + 46} size={34} anchor="start" shown={earth}>4.5 arab saal pehle</Label>
          <Label x={x + 70} y={long + 16} size={54} weight={640} anchor="start" shown={go(fall, 0.9, 1)}>aaj</Label>
          <Glint x={x} y={y} r={22 + 2 * Math.sin(f / 3)} />
        </g>
      </Svg>
    </AbsoluteFill>
  );
};
