import { AbsoluteFill, Img, staticFile } from "remotion";
import { AMBER, CREAM, EMBER, useProgress } from "../../kit";
import { ramp } from "../../sky";
import { FIELD, mix, Text, useStage, type View } from "./parts";

/** The whole galaxy, sliding across a field of others. */
export const Adrift: View = ({ scene }) => {
  const { frame, width, height, support, area, at } = useStage(scene, 40);
  const p = useProgress();
  const size = Math.min(width, height) * 0.62;
  const [x, y] = [mix(0.3, 0.62, p) * width, mix(0.44, 0.33, p) * height];
  return (
    <AbsoluteFill style={{ background: "#02030a" }}>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        {FIELD.map((g, i) => (
          <ellipse key={i} cx={(g.x * 1.2 - 0.05 - 0.09 * p * (0.4 + g.r / 6)) * width} cy={(g.y * 1.1 + 0.03 * p) * height} rx={g.r} ry={g.r * g.e} transform-origin="center" fill={i % 3 ? CREAM : EMBER} opacity={0.25 + 0.08 * g.r} />
        ))}
      </svg>
      <div style={{ position: "absolute", left: x - size / 2, top: y - size / 2, width: size, height: size, transform: "perspective(1400px) rotateX(48deg) rotateZ(-18deg)", borderRadius: "50%", overflow: "hidden", mixBlendMode: "screen", WebkitMaskImage: "radial-gradient(circle, #000 45%, transparent 69%)", maskImage: "radial-gradient(circle, #000 45%, transparent 69%)" }}>
        <Img src={staticFile(scene.asset!)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 50%", scale: 1.05 }} />
      </div>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        {scene.note ? <Text x={width / 2} y={area.y + area.h - 30} size={support * 1.9} shown={ramp(frame, at, at + 10)} colour={AMBER} weight={780}>{scene.note}</Text> : null}
      </svg>
    </AbsoluteFill>
  );
};
