import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER, FONT, INK } from "../../kit";
import { Chalk, Code, go, Label, LAND, mix, Padlock, Prime, Slate, Svg, useShot, type View } from "./parts";

/** The lock on a bank's app. 0: the phone, closing in. 1: two primes multiply and it shuts. 2: the phone again, still safe. 3: the machine's light passes and nothing opens. */
export const Lock: View = ({ scene }) => {
  const { f, w, h, p, total, at, then } = useShot(scene, 8, 30);
  const cx = w / 2;
  const { stage } = scene;
  if (stage === 0 || stage === 2) {
    const near = stage === 0 ? go(f, at, total) : 1 - go(f, 0, total) * 0.9;
    const safe = stage === 2 ? go(f, at - 2, at + 8, LAND) : 0;
    return (
      <AbsoluteFill>
        <Slate />
        <AbsoluteFill style={{ transform: `scale(${mix(1, 1.32, near) * mix(1, 1.07, p)}) rotate(${mix(-3, 0, near)}deg)`, transformOrigin: "50% 40%" }}>
          <Svg w={w} h={h}>
            <Chalk />
            <rect x={cx - 270} y={h * 0.115} width={540} height={h * 0.54} rx={64} fill="#15151b" stroke={CREAM} strokeWidth={9} filter="url(#chalk)" />
            <rect x={cx - 70} y={h * 0.13} width={140} height={22} rx={11} fill={CREAM} opacity={0.35} />
            {/* A bank, as everyone draws one. */}
            <g transform={`translate(${cx} ${h * 0.235})`} stroke={CREAM} strokeWidth={8} fill="none" strokeLinejoin="round" strokeLinecap="round" filter="url(#chalk)"><path d="M-92 -10L0 -62L92 -10Z" />{[-60, -20, 20, 60].map((x) => <path key={x} d={`M${x} 6V58`} />)}<path d="M-92 72H92" /></g>
            <circle cx={cx} cy={h * 0.41} r={150} fill={AMBER} opacity={0.14 + 0.1 * safe} filter="url(#soft)" />
            <Padlock x={cx} y={h * 0.415} size={200} />
            {[0, 1, 2].map((i) => <rect key={i} x={cx - 180} y={h * 0.525 + i * 52} width={[360, 270, 320][i]} height={18} rx={9} fill={CREAM} opacity={0.18 * (1 - safe)} />)}
            {safe ? <path d={`M${cx - 60} ${h * 0.56}l44 46l84 -98`} fill="none" stroke={AMBER} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray={`${safe} 2`} filter="url(#chalk)" /> : null}
          </Svg>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  if (stage === 1) {
    const [meet, shut] = [go(f, at + 6, at + 20), go(f, then - 2, then + 7, LAND)];
    return (
      <AbsoluteFill>
        <Slate />
        <AbsoluteFill style={{ transform: `scale(${mix(1, 1.04, p)})`, transformOrigin: "50% 40%" }}>
          <Svg w={w} h={h}>
            <Chalk />
            <Padlock x={cx} y={h * 0.512} size={465} shut={shut}><text y={30} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={66} letterSpacing={-2} fill={CREAM} opacity={meet}>3233</text></Padlock>
            <g transform={`translate(0 ${mix(0, 26, meet)})`}><Prime x={mix(cx - 330, cx - 170, meet)} y={h * 0.15} size={190} shown={go(f, 0, 9, LAND)}>61</Prime><Prime x={mix(cx + 330, cx + 170, meet)} y={h * 0.15} size={190} shown={go(f, 3, 12, LAND)}>53</Prime><text x={cx} y={h * 0.15 + 34} textAnchor="middle" fontFamily={FONT} fontWeight={600} fontSize={100} fill={CREAM} opacity={meet}>×</text></g>
            <Label x={cx} y={h * 0.672} size={44} weight={520} shown={go(f, at + 14, at + 24) * 0.85}>chhota udaharan</Label>
          </Svg>
        </AbsoluteFill>
      </AbsoluteFill>
    );
  }
  const sweep = go(f, 2, total - 8);
  return (
    <AbsoluteFill>
      <Slate />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.04, p)})`, transformOrigin: "50% 42%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          <g transform={`translate(${mix(-w * 1.05, w * 1.05, sweep)} 0)`}><rect x={0} y={h * 0.14} width={w} height={h * 0.5} fill={EMBER} opacity={0.12} filter="url(#soft)" /><Code x={40} y={h * 0.15} w={w - 80} rows={24} gap={40} /></g>
          <circle cx={cx} cy={h * 0.4} r={330} fill={INK} opacity={0.8} filter="url(#soft)" />
          <Padlock x={cx + 5 * Math.sin(f * 1.4) * go(f, total * 0.3, total * 0.4) * (1 - go(f, total * 0.55, total * 0.75))} y={h * 0.42} size={520} />
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
