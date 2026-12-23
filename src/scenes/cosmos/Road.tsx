import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT } from "../../kit";
import { Chalk, mix, Person, Slate, Svg, useShot, type View } from "./parts";

const FIRST = 94;
const isPrime = (n: number) => { for (let d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; };

/** A road of numbers, seen by whoever walks it: a lamp stands at each prime, now close together, now far apart. */
export const Road: View = ({ scene }) => {
  const { f, w, h, p } = useShot(scene);
  const [cx, far] = [w / 2, h * 0.24];
  const at = (z: number) => far + (h * 0.5) / z;
  return (
    <AbsoluteFill>
      <Slate light={[50, 24]} />
      <Svg w={w} h={h}>
        <Chalk />
        <path d={`M${cx - 14} ${far + 20}L${cx - 640} ${h}H${cx + 640}L${cx + 14} ${far + 20}Z`} fill={CREAM} opacity={0.05} />
        {[-1, 1].map((s) => <path key={s} d={`M${cx + s * 14} ${far + 20}L${cx + s * 640} ${h}`} stroke={CREAM} strokeWidth={6} opacity={0.45} filter="url(#chalk)" />)}
        {Array.from({ length: 26 }, (_, i) => 25 - i).map((k) => {
          const n = FIRST + k;
          const z = 0.95 + (k - f * 0.055) * 0.42;
          if (z < 0.75) return null;
          const [y, prime, side] = [at(z), isPrime(n), n % 4 === 1 ? 1 : -1];
          const x = cx + side * (430 / z);
          const near = Math.min(1, 1.25 - z / 9);
          return (
            <g key={n} opacity={near}>
              {prime ? <><ellipse cx={cx} cy={y} rx={300 / z} ry={46 / z} fill={AMBER} opacity={0.42} filter="url(#soft)" />
                <path d={`M${x} ${y}V${y - 330 / z}`} stroke={CREAM} strokeWidth={Math.max(2, 13 / z)} filter="url(#chalk)" />
                <circle cx={x} cy={y - 350 / z} r={74 / z} fill={AMBER} opacity={0.55} filter="url(#soft)" /><circle cx={x} cy={y - 350 / z} r={30 / z} fill="#fff3d6" /></> : null}
              <text x={cx} y={y + 24 / z} textAnchor="middle" fontFamily={FONT} fontWeight={prime ? 800 : 560} fontSize={118 / z} fill={prime ? AMBER : CREAM} opacity={prime ? 1 : 0.45} transform={`translate(0 ${y * 0.45}) scale(1 .55)`}>{n}</text>
            </g>
          );
        })}
        <Person x={cx + 170} y={h * 0.665} h={250} step={f / 3.4} torch={mix(-8, -16, p)} reach={230} />
      </Svg>
    </AbsoluteFill>
  );
};
