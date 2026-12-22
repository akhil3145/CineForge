import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, FONT, useLayout } from "./kit";
import { distance, docked, ramp } from "./sky";
import type { Storyboard } from "./storyboard";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far the film has carried the viewer since it began. Large at the start and the end, in the corner between. */
export const Counter: React.FC<{ counter: NonNullable<Storyboard["counter"]>; firstEnd: number; total: number }> = ({ counter, firstEnd, total }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, portrait, safe } = useLayout();
  const t = Easing.inOut(Easing.cubic)(docked(frame, firstEnd, total));
  // The last picture dims so the final figure stands alone.
  const dim = ramp(frame, total - 45, total - 30);
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "#000", opacity: 0.6 * dim }} />
      <div
        style={{
          position: "absolute",
          left: mix(width / 2, safe.x, t),
          top: portrait ? mix(560, 96, t) : mix(330, 22, t),
          translate: `${-50 * (1 - t)}% 0`,
          fontFamily: FONT,
          color: CREAM,
          textShadow: "0 2px 18px rgba(0,0,0,0.65)",
          whiteSpace: "nowrap",
        }}
      >
        <div style={{ fontSize: mix(portrait ? 150 : 170, portrait ? 56 : 44, t), fontWeight: 760, lineHeight: 1, letterSpacing: "-0.03em", color: AMBER, fontVariantNumeric: "tabular-nums" }}>
          {distance(frame, fps, counter.speed).toLocaleString("en-US")} {counter.unit}
        </div>
        <div style={{ fontSize: mix(portrait ? 36 : 40, portrait ? 26 : 22, t), fontWeight: 500, lineHeight: 1.35, opacity: 0.88 }}>{counter.label}</div>
      </div>
    </AbsoluteFill>
  );
};
