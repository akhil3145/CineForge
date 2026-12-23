import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT } from "../../kit";
import { Chalk, go, Label, LAND, mix, Slate, Svg, useShot, type View } from "./parts";

const isPrime = (n: number) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return n > 1; };

// 34 across: with 30 or so the primes would line up in stripes that only come from the width of the grid.
const [ACROSS, GAP] = [34, 28];
const WIDE = Array.from({ length: 1000 }, (_, i) => [(i % ACROSS) - 16.5, Math.floor(i / ACROSS) - 14.5, isPrime(i + 1) ? 1 : 0]);

/** 0: 1 to 30 in chalk; the primes catch light one after another. 1: all numbers to 1000 from above, the primes as sparks. */
export const Primes: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 6);
  const [left, top, dx, dy] = [w * 0.14, h * 0.15, w * 0.18, h * 0.099];
  if (scene.stage === 1) {
    const rise = go(f, 0, 34);
    return (
      <AbsoluteFill>
        <Slate />
        <AbsoluteFill style={{ transform: `scale(${mix(4.4, 1, rise) * mix(1, 0.985, p)}) rotate(${mix(-9, 0, rise)}deg)`, transformOrigin: "50% 39%" }}>
          <Svg w={w} h={h}>
            {WIDE.map(([x, y, prime], i) => <circle key={i} cx={w / 2 + x * GAP} cy={h * 0.39 + y * GAP} r={prime ? 9.5 : 3} fill={prime ? AMBER : CREAM} opacity={prime ? 0.8 + 0.2 * Math.sin(f / 6 + i) : 0.26} />)}
          </Svg>
        </AbsoluteFill>
        <AbsoluteFill style={{ background: "linear-gradient(transparent 63%, rgba(10,10,13,.9) 66%)" }} />
        <Svg w={w} h={h}><Label x={w / 2} y={h * 0.682} size={56} weight={680} shown={go(f, 20, 30, LAND)}>1 se 1000: 168 prime</Label></Svg>
      </AbsoluteFill>
    );
  }
  let order = 0;
  return (
    <AbsoluteFill>
      <Slate />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.05, p)})`, transformOrigin: "50% 40%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          {Array.from({ length: 30 }, (_, i) => {
            const n = i + 1;
            const [x, y] = [left + (i % 5) * dx, top + Math.floor(i / 5) * dy];
            const come = go(f, Math.floor(i / 5) * 2, Math.floor(i / 5) * 2 + 8, LAND);
            const lit = isPrime(n) ? go(f, at + order * 2.5, at + order++ * 2.5 + 8, LAND) : 0;
            return (
              <g key={n} opacity={come} transform={`translate(${x} ${y + (1 - come) * 26}) scale(${1 + 0.1 * lit})`}>
                {lit > 0 ? <><circle r={74} fill={AMBER} opacity={0.42 * lit} filter="url(#soft)" /><circle r={67} fill="none" stroke={AMBER} strokeWidth={7} opacity={lit} filter="url(#chalk)" /></> : null}
                <text y={29} textAnchor="middle" fontFamily={FONT} fontWeight={lit > 0.5 ? 780 : 560} fontSize={82} letterSpacing={-3} fill={lit > 0.5 ? AMBER : CREAM} opacity={lit > 0.5 ? 1 : 0.42} filter="url(#chalk)">{n}</text>
              </g>
            );
          })}
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
