import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT } from "../../kit";
import { Chalk, go, mix, Slate, Svg, useShot, type View } from "./parts";

/** The name of the problem, written by hand across the board. */
export const Title: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 10);
  const rows = [["Riemann", at - 8, at + 6, 200], ["hypothesis", at + 5, at + 22, 164]] as const;
  return (
    <AbsoluteFill>
      <Slate light={[50, 38]} />
      <AbsoluteFill style={{ transform: `scale(${mix(1, 1.05, p)})`, transformOrigin: "50% 38%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          <text x={w / 2} y={h * 0.5} textAnchor="middle" fontFamily={FONT} fontWeight={300} fontStyle="italic" fontSize={1000} fill={CREAM} opacity={0.05}>ζ</text>
          {rows.map(([text, from, to, size], i) => (
            <g key={text}>
              <clipPath id={`write${i}`}><rect x={0} y={h * 0.2} width={mix(w * 0.05, w, go(f, from, to))} height={h * 0.4} /></clipPath>
              <text x={w / 2} y={h * 0.36 + i * 190} textAnchor="middle" fontFamily={FONT} fontWeight={760} fontSize={size} letterSpacing={-8} fill={CREAM} filter="url(#chalk)" clipPath={`url(#write${i})`}>{text}</text>
            </g>
          ))}
          <path d={`M${w * 0.1} ${h * 0.36 + 250}Q${w * 0.4} ${h * 0.36 + 226} ${mix(w * 0.1, w * 0.9, go(f, at + 20, at + 32))} ${h * 0.36 + 244}`} fill="none" stroke={AMBER} strokeWidth={13} strokeLinecap="round" opacity={go(f, at + 19, at + 22)} filter="url(#chalk)" />
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
