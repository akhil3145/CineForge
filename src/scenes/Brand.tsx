import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, cue, FONT, Night, tint, useArrival, useLayout } from "../kit";
import type { SceneOf } from "../storyboard";

/** The logo lights up, the name rises letter by letter, then the tagline, link and fine print. */
export const Brand: React.FC<{ scene: SceneOf<"brand"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { portrait, support, width } = useLayout();
  const logo = spring({ frame: frame - 4, fps, config: { damping: 14, mass: 0.8 } });
  // The tagline follows its first spoken word, but never before the name has mostly risen (its letters start 2 frames apart from frame 14).
  const tagline = useArrival(Math.max(14 + scene.headline.length * 2, cue(scene.words, scene.tagline?.split(" ")[0], fps, 40)));
  const end = useArrival(Math.max(50, durationInFrames - 70));
  const name = portrait ? 150 : 170;
  const tile = portrait ? 240 : 200;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM, alignItems: "center", justifyContent: "center", textAlign: "center" }}>
      <Night />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 42%, ${tint(AMBER, 0.22 * logo)}, transparent ${portrait ? 45 : 38}%)` }} />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center", gap: portrait ? 44 : 34, width: width - 160, marginTop: portrait ? -160 : -40 }}>
        {scene.logo ? (
          <Img
            src={staticFile(scene.logo)}
            style={{ width: tile, height: tile, scale: 0.7 + 0.3 * logo, opacity: Math.min(1, logo * 1.4), filter: `drop-shadow(0 0 ${40 * logo}px ${tint(AMBER, 0.55)})`, clipPath: `circle(${interpolate(logo, [0, 1], [0, 75])}% at 50% 50%)` }}
          />
        ) : null}
        <div style={{ fontSize: name, fontWeight: 720, letterSpacing: "-0.04em", lineHeight: 1 }}>
          {[...scene.headline].map((c, i) => {
            const t = interpolate(frame, [14 + i * 2, 34 + i * 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
            return <span key={i} style={{ display: "inline-block", whiteSpace: "pre", opacity: t, translate: `0 ${(1 - t) * 40}%`, filter: `blur(${(1 - t) * 12}px)` }}>{c}</span>;
          })}
        </div>
        {scene.tagline ? <div style={{ fontSize: support * 1.15, fontWeight: 500, lineHeight: 1.3, textWrap: "balance", color: tint(CREAM, 0.85), opacity: tagline, translate: `0 ${(1 - tagline) * 24}px` }}>{scene.tagline}</div> : null}
      </div>
      {scene.url || scene.note ? (
        <div style={{ position: "absolute", bottom: portrait ? 300 : 70, width: width - 240, display: "flex", flexDirection: "column", alignItems: "center", gap: 14, opacity: end }}>
          {scene.url ? <div style={{ fontSize: support * 0.8, fontWeight: 600, color: AMBER }}>{scene.url}</div> : null}
          {scene.note ? <div style={{ fontSize: support * 0.55, fontWeight: 450, lineHeight: 1.35, color: tint(CREAM, 0.6), textWrap: "balance" }}>{scene.note}</div> : null}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
