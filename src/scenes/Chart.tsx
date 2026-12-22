import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { CREAM, cue, FONT, Headline, Night, useLayout, useProgress } from "../kit";
import { decimals } from "../labels";
import type { SceneOf } from "../storyboard";

export const Chart: React.FC<{ scene: SceneOf<"chart"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { width, safe, support } = useLayout();
  const p = useProgress();
  const max = Math.max(...scene.bars.map((b) => b.value));
  const value = support * 1.7;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM }}>
      <Night />
      {/* A column, so the bars take whatever height the headline leaves. */}
      <AbsoluteFill style={{ padding: `${safe.top}px ${safe.x}px ${safe.bottom}px`, gap: support * 0.6 }}>
        <Headline text={scene.headline} delay={4} inline />
        <div style={{ flex: 1, display: "flex", alignItems: "flex-end", gap: width * 0.03, transformOrigin: "0% 100%", transform: `scale(${0.97 + 0.03 * p})` }}>
          {scene.bars.map((bar, i) => {
            const g = spring({ frame: frame - cue(scene.words, bar.at, fps, 16 + i * 9), fps, config: { damping: 18, mass: 0.9 } });
            const shown = Math.min(1, g);
            return (
              <div key={bar.label} style={{ flex: 1, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end" }}>
                <div style={{ fontSize: value, lineHeight: 1.2, fontWeight: 760, opacity: shown, fontVariantNumeric: "tabular-nums" }}>{(bar.value * shown).toFixed(decimals(bar.value))}{scene.unit}</div>
                {/* 0.93 leaves room for the spring to overshoot. */}
                <div style={{ height: `calc((100% - ${value * 1.2 + support * 1.1 + 14}px) * ${(0.93 * bar.value * g) / max})`, minHeight: 6, background: bar.colour, borderRadius: "14px 14px 0 0" }} />
                <div style={{ fontSize: support * 0.92, fontWeight: 500, paddingTop: 14, lineHeight: 1.2 }}>{bar.label}</div>
              </div>
            );
          })}
        </div>
        <div style={{ fontSize: support * 0.8, opacity: 0.8 }}>{scene.note}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
