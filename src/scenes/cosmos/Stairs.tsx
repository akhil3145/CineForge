import { AbsoluteFill } from "remotion";
import { AMBER, CREAM } from "../../kit";
import { Chalk, clamp, go, Label, LAND, line, mix, Person, Slate, Svg, useShot, type View } from "./parts";

// Everything drawn here is computed: the primes are counted, the estimate is the logarithmic integral, and the limit is
// Schoenfeld's (1976), which holds from 2657 on if the Riemann hypothesis is true.
const [FROM, TO] = [9800, 10000];
const COUNT = (() => {
  const composite = new Uint8Array(TO + 1);
  const count = new Uint16Array(TO + 1);
  for (let n = 2; n <= TO; n++) {
    count[n] = count[n - 1] + (composite[n] ? 0 : 1);
    if (!composite[n]) for (let m = n * n; m <= TO; m += n) composite[m] = 1;
  }
  return count;
})();
const estimate = (x: number) => { let [sum, term] = [0.5772156649 + Math.log(Math.log(x)), 1]; for (let k = 1; k < 60; k++) { term *= Math.log(x) / k; sum += term / k; } return sum; };
const limit = (x: number) => (Math.sqrt(x) * Math.log(x)) / (8 * Math.PI);
const XS = Array.from({ length: 81 }, (_, i) => FROM + (i * (TO - FROM)) / 80);

/** The number of primes climbs a step at each prime. 0: the climb. 1: the estimate runs beside it. 2: it never leaves the two limits around the estimate. */
export const Stairs: View = ({ scene }) => {
  const { f, w, h, p, at, total } = useShot(scene, 4);
  const { stage } = scene;
  const [left, right, bottom, up] = [w * 0.08, w * 0.83, h * 0.49, h * 0.0034];
  const px = (n: number) => mix(left, right, (n - FROM) / (TO - FROM));
  const py = (v: number) => bottom - (v - 1181) * up;
  const steps: number[][] = [[px(FROM), py(COUNT[FROM])]];
  for (let n = FROM + 1; n <= TO; n++) if (COUNT[n] > COUNT[n - 1]) steps.push([px(n), py(COUNT[n - 1])], [px(n), py(COUNT[n])]);
  steps.push([px(TO), py(COUNT[TO])]);
  const come = stage === 0 ? go(f, 2, total - 10) : 1;
  const here = Math.round(mix(FROM, TO, come));
  const guess = stage === 0 ? 0 : stage === 1 ? go(f, at - 4, at + 22) : 1;
  const told = stage === 1 ? go(f, at + 12, at + 22, LAND) : guess;
  const shown = stage === 2 ? go(f, at - 18, at + 4) : 0;
  const edge = (side: number) => XS.map((x) => [px(x), py(estimate(x) + side * limit(x))]);
  const [high, low] = [edge(1), edge(-1)];
  return (
    <AbsoluteFill>
      <Slate light={[60, 38]} />
      <AbsoluteFill style={{ transform: `scale(${stage === 0 ? mix(1, 1.04, p) : stage === 1 ? mix(1.04, 1, p) : mix(1, 1.045, p)}) translateY(${stage === 0 ? mix(60, 0, p) : 0}px)`, transformOrigin: "60% 40%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          <defs><linearGradient id="under" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={CREAM} stopOpacity=".3" /><stop offset="1" stopColor={CREAM} stopOpacity=".02" /></linearGradient></defs>
          <path d={`${line([...high, ...[...low].reverse()])}Z`} fill={AMBER} opacity={0.13 * shown} />
          <clipPath id="sofar"><rect x={0} y={0} width={px(here) + 4} height={h} /></clipPath>
          <path d={`${line(steps)}V${h * 0.6}H${left}Z`} fill="url(#under)" clipPath="url(#sofar)" />
          <path d={line(edge(0))} stroke={CREAM} strokeWidth={5} strokeDasharray="3 15" strokeLinecap="round" opacity={guess > 0 ? 0.75 : 0} clipPath={guess < 1 ? "url(#guessed)" : undefined} />
          <clipPath id="guessed"><rect x={0} y={0} width={mix(left, right, guess)} height={h} /></clipPath>
          <Label x={left + 14} y={py(estimate(FROM)) - 34} size={42} anchor="start" weight={560} shown={clamp(guess * 3)}>andaza</Label>
          <path d={line(steps)} fill="none" stroke={CREAM} strokeWidth={9} strokeLinejoin="round" filter="url(#chalk)" clipPath="url(#sofar)" />
          {shown > 0 && [high, low].map((side, i) => <g key={i}><path d={line(side.slice(0, Math.max(2, Math.round(81 * shown))))} fill="none" stroke={AMBER} strokeWidth={22} opacity={0.45} filter="url(#soft)" /><path d={line(side.slice(0, Math.max(2, Math.round(81 * shown))))} fill="none" stroke={AMBER} strokeWidth={8} filter="url(#chalk)" /></g>)}
          <Person x={px(here) - 16} y={py(COUNT[here]) - 3} h={132} step={come < 1 ? f / 2.6 : 0} />
          <Label x={left} y={h * 0.58} size={48} anchor="start" weight={560}>{`${here.toLocaleString("en-US")} tak kitne prime?`}</Label>
          <Label x={left} y={h * 0.632} size={88} anchor="start" weight={780}>{`asli ${COUNT[here]}`}</Label>
          <Label x={right} y={h * 0.632} size={56} anchor="end" weight={560} shown={told}>{`andaza ${Math.round(estimate(TO))}`}</Label>
          <Label x={right + 22} y={py(estimate(TO)) - limit(TO) * up + 14} size={50} anchor="start" weight={760} colour={AMBER} shown={clamp(shown * 2 - 1)}>{`+${Math.round(limit(TO))}`}</Label>
          <Label x={right + 22} y={py(estimate(TO)) + limit(TO) * up + 18} size={50} anchor="start" weight={760} colour={AMBER} shown={clamp(shown * 2 - 1)}>{`−${Math.round(limit(TO))}`}</Label>
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
