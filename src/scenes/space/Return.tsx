import { AbsoluteFill, Easing } from "remotion";
import { AMBER, CREAM, Night } from "../../kit";
import { arc, ramp } from "../../sky";
import { ease, line, mix, out, Stars, Text, useStage, type View } from "./parts";

/** 0: the Sun comes round to where the lap began. 1: it arrives, and the mark has drifted off and faded. */
export const Return: View = ({ scene }) => {
  const { frame, width, height, total, support, area, cx, cy, at } = useStage(scene, 30);
  const s = scene.stage;
  const R = Math.min(area.w, area.h) * 0.42;
  const c: [number, number] = [cx, cy + 20];
  const mark = -Math.PI / 2;
  const turn = s ? mix(0.955, 1, out(ramp(frame, 0, 40))) : mix(0.6, 0.955, Easing.inOut(Easing.sin)(ramp(frame, 0, total)));
  const now = arc(c, R, mark, turn, 1).at(-1)!;
  const away = s ? ease(ramp(frame, at - 14, total - 4)) : 0;
  const m = [c[0] + 190 * away, c[1] - R - 120 * away];
  return (
    <AbsoluteFill style={{ background: "#03050b" }}>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <Stars gone={0.1 * away} streak={0} width={width} height={height} />
        <circle cx={c[0]} cy={c[1]} r={R} fill="none" stroke={CREAM} strokeOpacity={0.14} strokeWidth={3} />
        <path d={line(arc(c, R, mark, turn, 240))} fill="none" stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
        <g opacity={(1 - away) ** 1.4}>
          <circle cx={m[0]} cy={m[1]} r={34} fill="none" stroke={CREAM} strokeWidth={4} strokeDasharray="9 9" />
          <Text x={m[0]} y={m[1] - 58} size={support * 0.85}>{scene.note ?? "Start"}</Text>
        </g>
        <circle cx={now[0]} cy={now[1]} r={18} fill={AMBER} />
      </svg>
    </AbsoluteFill>
  );
};
