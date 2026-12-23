import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER, FONT, INK } from "../../kit";
import { Chalk, Code, go, Label, LAND, mix, Slate, Svg, useShot, type View } from "./parts";

const BEFORE = [["7", "January"], ["19", "March"], ["2", "May"], ["28", "June"], ["15", "August"], ["6", "October"]];
const Page: React.FC<{ day: string; month: string }> = ({ day, month }) => (
  <g>
    <rect x={-300} y={-330} width={600} height={700} rx={16} fill={CREAM} /><rect x={-300} y={-330} width={600} height={128} rx={16} fill={INK} stroke={CREAM} strokeWidth={8} />
    <text y={-242} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={70} fill={CREAM}>{month}</text>
    <text y={150} textAnchor="middle" fontFamily={FONT} fontWeight={820} fontSize={360} letterSpacing={-18} fill={INK}>{day}</text>
    <text y={290} textAnchor="middle" fontFamily={FONT} fontWeight={600} fontSize={84} fill={INK}>2026</text>
  </g>
);

/** 0: a year of pages flies off and stops on the day. 1: one day later, two others check the same lines. */
export const Calendar: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 14);
  const cx = w / 2;
  if (scene.stage === 0) {
    const landed = at + 4;
    return (
      <AbsoluteFill>
        <Slate />
        <AbsoluteFill style={{ transform: `scale(${mix(1, 1.06, p)})`, transformOrigin: "50% 40%" }}>
          <Svg w={w} h={h}>
            <Chalk />
            <ellipse cx={cx} cy={h * 0.4} rx={330} ry={390} fill={AMBER} opacity={0.35 * go(f, landed, landed + 14)} filter="url(#soft)" />
            <g transform={`translate(${cx} ${h * 0.4})`}><Page day="20" month="November" /></g>
            {BEFORE.map((_, i) => BEFORE.length - 1 - i).map((i) => {
              const off = go(f, landed - (BEFORE.length - i) * 4, landed - (BEFORE.length - i) * 4 + 9);
              return off >= 1 ? null : <g key={i} transform={`translate(${cx + off * (i % 2 ? -1 : 1) * 700} ${h * 0.4 - off * 900}) rotate(${off * (i % 2 ? -40 : 34)})`}><Page day={BEFORE[i][0]} month={BEFORE[i][1]} /></g>;
            })}
          </Svg>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const turn = go(f, 3, 14);
  return (
    <AbsoluteFill>
      <Slate />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.055, p)})`, transformOrigin: "50% 40%" }}>
      <Svg w={w} h={h}>
        <Chalk />
        <g transform={`translate(${cx} ${h * 0.235}) scale(.56)`}><Page day="21" month="November" />{turn < 1 ? <g transform={`translate(${turn * 800} ${-turn * 900}) rotate(${turn * 36})`}><Page day="20" month="November" /></g> : null}</g>
        {["Lean FRO", "Mathlib"].map((name, i) => {
          const come = go(f, 8 + i * 6, 19 + i * 6, LAND);
          const x = w * (i ? 0.53 : 0.08);
          return (
            <g key={name} opacity={come} transform={`translate(0 ${(1 - come) * 50})`}>
              <rect x={x} y={h * 0.375} width={w * 0.39} height={h * 0.285} rx={18} fill="#131318" stroke={CREAM} strokeWidth={6} filter="url(#chalk)" />
              <Label x={x + w * 0.195} y={h * 0.413} size={58} weight={760}>{name}</Label>
              <circle cx={x + w * 0.195} cy={h * 0.53} r={120} fill={EMBER} opacity={0.12} filter="url(#soft)" />
              <Code x={x + 30} y={h * 0.436} w={w * 0.39 - 60} rows={11} gap={37} from={i * 30} gold={go(f, at - 2 + i * 3, at + 17 + i * 3) * 1.05} />
            </g>
          );
        })}
      </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
