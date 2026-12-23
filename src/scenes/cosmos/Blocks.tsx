import { AbsoluteFill } from "remotion";
import { CREAM, FONT } from "../../kit";
import { Chalk, go, LAND, mix, Prime, Slate, Svg, useShot, type View } from "./parts";

const MADE = [[12, 2, 2, 3], [30, 2, 3, 5], [77, 7, 11]];
const Sign: React.FC<{ x: number; y: number; size: number; shown: number; children: string }> = ({ x, y, size, shown, children }) => <text x={x} y={y + size * 0.34} textAnchor="middle" fontFamily={FONT} fontWeight={600} fontSize={size} fill={CREAM} opacity={shown} filter="url(#chalk)">{children}</text>;

/** Numbers are built from primes. 0: a six opens and holds 2 and 3. 1: the same gold blocks make bigger numbers. */
export const Blocks: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 8);
  const cx = w / 2;
  const open = go(f, at - 2, at + 14);
  return (
    <AbsoluteFill>
      <Slate />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.05, p)})`, transformOrigin: "50% 38%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          {scene.stage === 0 ? (
            <g>
              {open > 0.05 ? <><Prime x={mix(cx, cx - 215, open)} y={h * 0.5} size={290} shown={open}>2</Prime><Prime x={mix(cx, cx + 215, open)} y={h * 0.5} size={290} shown={open}>3</Prime><Sign x={cx} y={h * 0.5} size={120} shown={open}>×</Sign></> : null}
              <g transform={`translate(${cx} ${mix(h * 0.38, h * 0.245, open)}) scale(${mix(1.15, 0.9, open)})`}>
                <rect x={-190} y={-190} width={380} height={380} rx={20} fill="#1b1b22" stroke={CREAM} strokeWidth={9} filter="url(#chalk)" />
                <text y={92} textAnchor="middle" fontFamily={FONT} fontWeight={780} fontSize={270} fill={CREAM} filter="url(#chalk)">6</text>
              </g>
              {[-1, 1].map((s) => <path key={s} d={`M${cx + s * 60} ${h * 0.245 + 185}L${cx + s * 190} ${h * 0.5 - 165}`} stroke={CREAM} strokeWidth={6} strokeDasharray="2 16" strokeLinecap="round" opacity={open * 0.7} />)}
            </g>
          ) : MADE.map(([n, ...parts], row) => {
            const y = h * (0.2 + row * 0.16);
            const from = row * 9 - 2;
            const step = 218;
            return (
              <g key={n}>
                <text x={w * 0.27} y={y + 52} textAnchor="end" fontFamily={FONT} fontWeight={780} fontSize={150} letterSpacing={-6} fill={CREAM} opacity={go(f, from + 6, from + 14)} filter="url(#chalk)">{n}</text>
                <Sign x={w * 0.325} y={y} size={90} shown={go(f, from + 6, from + 14)}>=</Sign>
                {parts.map((v, i) => { const come = go(f, from + i * 3, from + i * 3 + 10, LAND); return <g key={i}>{i ? <Sign x={w * 0.45 + i * step - step / 2} y={y} size={70} shown={come}>×</Sign> : null}<g transform={`translate(${(1 - come) * 260} 0)`}><Prime x={w * 0.45 + i * step} y={y} size={150} shown={come}>{v}</Prime></g></g>; })}
              </g>
            );
          })}
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
