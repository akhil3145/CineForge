import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT } from "../../kit";
import { Deep, Glint, Svg, useShot, type View } from "./parts";

/** The cover picture: one explosion, four times round a galaxy and once apart, and a title in two weights. */
export const Cover: View = ({ scene }) => {
  const { w, h } = useShot(scene);
  const [cx, cy] = [w / 2, h * 0.36];
  return (
    <AbsoluteFill>
      <Deep tint={[0.45, 0.24, 0.12]} glow={1.5} />
      <Svg w={w} h={h}>
        <defs><radialGradient id="g"><stop offset="0" stopColor="#fff" /><stop offset=".12" stopColor="#ffe3b8" /><stop offset=".45" stopColor="#c8752f" stopOpacity=".45" /><stop offset="1" stopColor="#c8752f" stopOpacity="0" /></radialGradient></defs>
        <circle cx={cx} cy={cy} r={300} fill="none" stroke={AMBER} strokeWidth={26} opacity={0.12} /><circle cx={cx} cy={cy} r={300} fill="none" stroke={AMBER} strokeWidth={5} opacity={0.4} />
        <ellipse cx={cx} cy={cy} rx={230} ry={180} fill="url(#g)" transform={`rotate(-28 ${cx} ${cy})`} />
        {[0.15, 1.62, 3.4, 4.85].map((a, i) => <Glint key={a} x={cx + 300 * Math.cos(a)} y={cy + 300 * Math.sin(a)} r={[34, 27, 31, 38][i]} rays={1.1} />)}
        <Glint x={w * 0.84} y={h * 0.11} r={44} rays={1.2} />
      </Svg>
      <div style={{ position: "absolute", left: 84, right: 84, top: h * 0.625, fontFamily: FONT, color: CREAM, textAlign: "center", textWrap: "balance" }}>
        <div style={{ fontSize: 60, fontWeight: 420, letterSpacing: "0.02em" }}>{scene.note}</div>
        <div style={{ fontSize: 138, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.035em", color: AMBER, marginTop: 22 }}>{scene.headline}</div>
      </div>
    </AbsoluteFill>
  );
};
