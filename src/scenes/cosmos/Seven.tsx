import { AbsoluteFill } from "remotion";
import { AMBER, CREAM } from "../../kit";
import { Chalk, go, Label, LAND, mix, Slate, Svg, useShot, type View } from "./parts";

/** The seven problems of the year 2000 as seven doors. Ours is the one that lights up. */
export const Seven: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 20);
  const lit = go(f, at - 4, at + 10);
  return (
    <AbsoluteFill>
      <Slate />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.05, p)})`, transformOrigin: "50% 36%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          {Array.from({ length: 7 }, (_, i) => {
            const [top, ours] = [i < 3, i === 1];
            const [x, y] = [top ? w * (0.5 + (i - 1) * 0.27) : w * (0.5 + (i - 4.5) * 0.23), h * (top ? 0.315 : 0.55)];
            const [r, tall] = [top ? 104 : 90, top ? 350 : 320];
            const come = go(f, i * 2, i * 2 + 10, LAND);
            const arch = `M${x - r} ${y}V${y - tall + r}A${r} ${r} 0 0 1 ${x + r} ${y - tall + r}V${y}Z`;
            return (
              <g key={i} opacity={come * (ours ? 1 : mix(1, 0.45, lit))} transform={`translate(0 ${(1 - come) * 40})`}>
                {ours ? <path d={arch} fill={AMBER} opacity={0.7 * lit} filter="url(#soft)" /> : null}
                <path d={arch} fill={ours && lit > 0.5 ? AMBER : "#1b1b22"} stroke={CREAM} strokeWidth={7} filter="url(#chalk)" />
                <path d={`M${x} ${y - tall + 6}V${y}`} stroke={ours && lit > 0.5 ? "#4a3510" : CREAM} strokeWidth={4} opacity={0.6} />
              </g>
            );
          })}
          <Label x={w / 2} y={h * 0.615} size={64} weight={760} shown={go(f, at, at + 10, LAND)}>Clay Mathematics Institute</Label>
          <Label x={w / 2} y={h * 0.655} size={56} weight={560} shown={go(f, at + 4, at + 14, LAND)}>2000</Label>
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
