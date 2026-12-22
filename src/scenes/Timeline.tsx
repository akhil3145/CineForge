import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, cue, FONT, Headline, Night, useLayout, useProgress } from "../kit";
import type { SceneOf } from "../storyboard";

/** Dates along a line that grows to each one as it is mentioned. Across in 16:9, down in 9:16. */
export const Timeline: React.FC<{ scene: SceneOf<"timeline"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { width, safe, support, portrait } = useLayout();
  const p = useProgress();
  const n = scene.events.length;
  const starts = scene.events.map((e, i) => cue(scene.words, e.at, fps, 18 + (i / n) * durationInFrames * 0.6));
  // Everything along the line is a share of its length, whatever the headline leaves over.
  const step = 100 / n;
  const reach = interpolate(frame, [Math.min(6, starts[0] - 1), ...starts], [0, ...starts.map((_, i) => i * step + 1)], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) + Math.max(0, frame - starts[n - 1]) * 0.12;
  const across = (width - safe.x * 2) / n;
  const longest = Math.max(...scene.events.map((e) => e.date.length));
  const date = portrait ? `min(${support * 1.75}px, ${42 / n}cqh)` : Math.min(support * 1.8, (across - 30) / (longest * 0.56));
  const label = portrait ? `min(${support}px, ${31 / n}cqh)` : Math.min(support * 0.95, across / 8);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM }}>
      <Night />
      <AbsoluteFill style={{ padding: `${safe.top}px ${safe.x}px ${safe.bottom}px`, gap: support * (portrait ? 1.7 : 1) }}>
        <Headline text={scene.headline} delay={4} inline />
        <div style={{ flex: 1, containerType: "size", position: "relative", translate: portrait ? `0 ${16 - 16 * p}px` : `${24 - 24 * p}px 0` }}>
          <div style={{ position: "absolute", background: AMBER, borderRadius: 3, ...(portrait ? { left: 14, top: 17, width: 6, height: `${reach}%` } : { left: 0, top: "calc(34% + 14px)", height: 6, width: `${reach}%` }) }} />
          {scene.events.map((e, i) => {
            const pop = spring({ frame: frame - starts[i], fps, config: { damping: 15, mass: 0.7 } });
            const shown = Math.min(1, pop);
            return (
              <div key={i} style={{ position: "absolute", ...(portrait ? { left: 0, right: 0, top: `${i * step}%` } : { top: "34%", left: `${i * step}%`, width: `calc(${step}% - 30px)` }) }}>
                <div style={{ position: "absolute", width: 34, height: 34, borderRadius: 17, background: CREAM, scale: pop }} />
                <div style={{ opacity: shown, ...(portrait ? { paddingLeft: 84, marginTop: "-0.4em", fontSize: date, translate: `${(1 - shown) * 30}px 0` } : { paddingTop: 62, translate: `0 ${(1 - shown) * 30}px` }) }}>
                  <div style={{ fontSize: date, fontWeight: 760, letterSpacing: "-0.03em", lineHeight: 1.1, whiteSpace: "nowrap" }}>{e.date}</div>
                  <div style={{ fontSize: label, fontWeight: 500, lineHeight: 1.2, marginTop: "0.08em" }}>{e.label}</div>
                </div>
              </div>
            );
          })}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
