import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { CREAM, FONT, Headline, INK, useLayout, useProgress } from "../kit";
import type { SceneOf } from "../storyboard";

const grow = (frame: number, from: number, to: number) =>
  interpolate(frame, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });

/** Air crossed by sunlight at noon and at sunset. Both lengths follow the drawn geometry. */
export const SunPath: React.FC<{ scene: SceneOf<"sunpath"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const p = useProgress();
  const { width, height, portrait, support } = useLayout();
  const R = portrait ? 1000 : 1500;
  const air = portrait ? 170 : 185;
  const x = width * (portrait ? 0.24 : 0.33);
  const y = height * (portrait ? 0.56 : 0.64);
  const longPath = Math.sqrt((R + air) ** 2 - R ** 2);
  const noon = grow(frame, 14, 40);
  const sunset = grow(frame, 38, 76);
  const label = (left: number, top: number, value: string, name: string, colour: string, shown: number) => (
    <div style={{ position: "absolute", left, top, opacity: shown, color: colour, fontFamily: FONT, fontWeight: 700, lineHeight: 1.05 }}>
      <div style={{ fontSize: support * 2 }}>{value}</div>
      <div style={{ fontSize: support, fontWeight: 500, color: CREAM }}>{name}</div>
    </div>
  );
  return (
    <AbsoluteFill style={{ background: INK }}>
      <AbsoluteFill style={{ transformOrigin: `${x}px ${y}px`, transform: `scale(${1 + 0.09 * p}) rotate(${interpolate(p, [0, 1], [1.6, -1.2])}deg)` }}>
        <svg width={width} height={height} style={{ overflow: "visible" }}>
          <circle cx={x} cy={y + R} r={R + air} fill="#35508f" />
          <circle cx={x} cy={y + R} r={R + air * 0.5} fill="#4c74bd" />
          <circle cx={x} cy={y + R} r={R} fill="#0f1a2e" />
          <line x1={x} y1={y - air - (portrait ? 330 : 205)} x2={x} y2={y - air} stroke={CREAM} strokeWidth={5} opacity={0.35 * noon} />
          <line x1={x} y1={y - air} x2={x} y2={y - air + air * noon} stroke="#fff6d8" strokeWidth={16} />
          <line x1={x + longPath} y1={y} x2={x + longPath + 1400} y2={y} stroke={CREAM} strokeWidth={5} opacity={0.35 * sunset} />
          <line x1={x + longPath} y1={y} x2={x + longPath - longPath * sunset} y2={y} stroke="#ff5a2e" strokeWidth={16} />
          <circle cx={x} cy={y} r={20} fill={CREAM} />
        </svg>
        {label(x + 34, y - air - support * 3.4, scene.noon, "Noon", "#fff6d8", noon)}
        {label(x + longPath * 0.46, y + 40, scene.sunset, "Sunset", "#ff8a5e", grow(frame, 62, 80))}
      </AbsoluteFill>
      <Headline text={scene.headline} delay={4} />
    </AbsoluteFill>
  );
};
