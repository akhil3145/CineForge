import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, FONT, useLayout } from "./kit";
import { distance, docked, ramp } from "./sky";
import type { Storyboard } from "./storyboard";

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** How far the film has carried the viewer since it began. Large at the start and the end, in the corner between. */
export const Counter: React.FC<{ counter: NonNullable<Storyboard["counter"]>; firstEnd: number; total: number; shots?: { start: number; end: number }[] }> = ({ counter, firstEnd, total, shots }) => {
  const now = useCurrentFrame();
  const frame = shots ? now - shots[0].start : now;
  const { fps } = useVideoConfig();
  const { width, portrait, safe } = useLayout();
  const t = shots ? 0 : Easing.inOut(Easing.cubic)(docked(now, firstEnd, total));
  // The last picture dims so the final figure stands alone.
  const dim = ramp(now, total - 45, total - 30);
  if (shots && !shots.some((s) => now >= s.start && now < s.end)) return null;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{ background: "#000", opacity: 0.6 * dim }} />
      <div
        style={{
          position: "absolute",
          left: mix(width / 2, safe.x, t),
          textAlign: shots ? "center" : undefined,
          opacity: shots ? ramp(frame, 0, 10) : 1,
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
        <div style={{ fontSize: mix(portrait ? 36 : 40, portrait ? 26 : 22, t), fontWeight: 500, lineHeight: 1.35, marginTop: shots ? 14 : 0, opacity: 0.88 }}>{counter.label}</div>
        {counter.closing ? <div style={{ fontSize: portrait ? 46 : 48, fontWeight: 650, marginTop: 26, opacity: ramp(now, total - 50, total - 36) }}>{counter.closing}</div> : null}
      </div>
    </AbsoluteFill>
  );
};
