import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER } from "../../kit";
import { ramp } from "../../sky";
import { Stars, Text, useStage, type View } from "./parts";

/** The diagram's paper is gone: the Sun itself, on the move, with its planets. */
export const Sun: View = ({ scene }) => {
  const { frame, width, height, support, cx, cy, at, fps } = useStage(scene, 20);
  const shown = ramp(frame, at, at + 10);
  return (
    <AbsoluteFill style={{ background: "#03050b" }}>
      <svg width={width} height={height}>
        <defs><radialGradient id="glow"><stop offset="0" stopColor={AMBER} stopOpacity={0.6} /><stop offset="1" stopColor={AMBER} stopOpacity={0} /></radialGradient></defs>
        <Stars gone={3 + frame / 26} streak={150} width={width} height={height} />
        <circle cx={cx} cy={cy - 60} r={330} fill="url(#glow)" />
        {[130, 215, 310].map((r, k) => {
          const a = 1.1 + 2.2 * k - (frame / fps) * (1.6 / (k + 1));
          return (
            <g key={r} transform={`translate(${cx} ${cy - 60})`}>
              <ellipse rx={r} ry={r * 0.42} fill="none" stroke={CREAM} strokeOpacity={0.35} strokeWidth={2} />
              <circle cx={r * Math.cos(a)} cy={r * 0.42 * Math.sin(a)} r={k === 2 ? 12 : 9} fill={k === 2 ? EMBER : CREAM} />
            </g>
          );
        })}
        <circle cx={cx} cy={cy - 60} r={62} fill={AMBER} />
        {scene.note ? <Text x={cx} y={cy + 330} size={support * 2.5} shown={shown} colour={AMBER} weight={780}>{scene.note}</Text> : null}
      </svg>
    </AbsoluteFill>
  );
};
