import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT, INK } from "../../kit";
import { Chalk, Code, go, Label, LAND, mix, Slate, Svg, useShot, type View } from "./parts";

/** What the prize still waits for. 0: the pages become a journal. 1: two years, a square for each day. */
export const Journal: View = ({ scene }) => {
  const { f, w, h, p, total, at } = useShot(scene, 12);
  const cx = w / 2;
  if (scene.stage === 1) {
    const [across, days, size] = [26, 730, 33];
    const filled = go(f, 3, total - 10) * days;
    return (
      <AbsoluteFill>
        <Slate />
        <AbsoluteFill style={{ transform: `scale(${mix(1.04, 1, p)})`, transformOrigin: "50% 38%" }}>
          <Svg w={w} h={h}>
            {Array.from({ length: days }, (_, i) => <rect key={i} x={cx - (across * size) / 2 + (i % across) * size} y={h * 0.115 + Math.floor(i / across) * size} width={size - 8} height={size - 8} rx={4} fill={i < filled ? CREAM : "none"} stroke={CREAM} strokeWidth={2} opacity={i < filled ? (filled - i < 26 ? 1 : 0.62) : 0.2} />)}
            <Label x={cx} y={h * 0.672} size={78} weight={780} shown={go(f, at, at + 9, LAND)}>2 saal</Label>
          </Svg>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const shut = go(f, at - 6, at + 8);
  return (
    <AbsoluteFill>
      <Slate />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.05, p)})`, transformOrigin: "50% 40%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          {Array.from({ length: 6 }, (_, i) => {
            const come = go(f, i * 3 - 6, i * 3 + 8, LAND);
            return <g key={i} opacity={come} transform={`translate(${cx + (1 - come) * (i % 2 ? 620 : -620) + (i - 2.5) * 9} ${h * 0.39 + (i - 2.5) * 9 - (1 - come) * 200}) rotate(${(1 - come) * (i % 2 ? 30 : -30) + (i - 2.5) * 1.6})`}><rect x={-290} y={-390} width={580} height={780} rx={8} fill="#17171d" stroke={CREAM} strokeWidth={6} />{i === 5 ? <Code x={-240} y={-330} w={480} rows={17} gap={40} /> : null}</g>;
          })}
          {/* The cover folds over the pages from its left edge. */}
          {shut > 0 ? <g transform={`translate(${cx - 290} ${h * 0.39}) scale(${Math.max(0.01, shut)} 1)`}><rect x={0} y={-400} width={600} height={800} rx={10} fill={CREAM} /><rect x={36} y={-364} width={528} height={728} fill="none" stroke={INK} strokeWidth={5} /><text x={300} y={-190} textAnchor="middle" fontFamily={FONT} fontWeight={820} fontSize={128} letterSpacing={-5} fill={INK}>Journal</text><path d="M90 -140H510" stroke={INK} strokeWidth={7} /><circle cx={300} cy={90} r={110} fill="none" stroke={AMBER} strokeWidth={22} /></g> : null}
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
