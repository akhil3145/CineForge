import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT } from "../../kit";
import { Chalk, go, LAND, mix, Padlock, Slate, Svg, useShot, type View } from "./parts";

const STACK = [[0, 210], [22, 250], [-14, 170], [10, 240], [-20, 190]];

/** Two reasons, side by side: the lock that primes keep shut, and the results that rest on one block. */
export const Split: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 14);
  const [one, two] = [go(f, 1, 13, LAND), go(f, at, at + 12, LAND)];
  return (
    <AbsoluteFill>
      <Slate />
      <Svg w={w} h={h}>
        <Chalk />
        <path d={`M${w / 2} ${h * 0.14}V${mix(h * 0.14, h * 0.65, go(f, 0, 14))}`} stroke={CREAM} strokeWidth={6} opacity={0.5} filter="url(#chalk)" />
        {[one, two].map((shown, i) => <text key={i} x={w * (0.25 + i * 0.5)} y={h * 0.24 + (1 - shown) * 40} opacity={shown} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={210} fill={AMBER} filter="url(#chalk)">{i + 1}</text>)}
        <g opacity={one} transform={`translate(0 ${(1 - one) * 70})`}><Padlock x={w * 0.25} y={h * 0.5} size={300 * mix(1, 1.05, p)} /></g>
        <g opacity={two} transform={`translate(${w * 0.75} ${h * 0.61 + (1 - two) * 70}) scale(${mix(1, 1.05, p)})`}>
          <rect x={-90} y={-104} width={180} height={100} rx={8} fill={AMBER} opacity={0.6} filter="url(#soft)" /><rect x={-90} y={-104} width={180} height={104} rx={8} fill={AMBER} filter="url(#chalk)" />
          {STACK.map(([x, long], i) => <rect key={i} x={x - long / 2} y={-104 - (i + 1) * 78 + 4} width={long} height={70} rx={6} fill="#1b1b22" stroke={CREAM} strokeWidth={6} filter="url(#chalk)" transform={`rotate(${1.4 * Math.sin(i * 2 + f / 22)})`} />)}
        </g>
      </Svg>
    </AbsoluteFill>
  );
};
