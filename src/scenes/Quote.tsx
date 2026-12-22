import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, Backdrop, CREAM, FONT, INK, Night, tint, useArrival, useLayout, useProgress } from "../kit";
import { speaksQuote, spokenWords, type SceneOf } from "../storyboard";

/** The words light up as they are spoken, or one after another when the voice says something else. */
export const Quote: React.FC<{ scene: SceneOf<"quote"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { safe, support, portrait } = useLayout();
  const p = useProgress();
  const shown = useArrival(6);
  const words = spokenWords(scene.quote);
  const spoken = speaksQuote(scene) ? scene.words : undefined;
  const starts = words.map((_, i) => (spoken?.[i] ? (spoken[i].startMs / 1000) * fps : 14 + (i / words.length) * durationInFrames * 0.45));
  const signed = useArrival(starts[words.length - 1] + 12);
  // Longer quotes get smaller type, so both formats hold all of them above the captions.
  const size = (portrait ? 118 : 132) * Math.min(1, Math.sqrt(58 / scene.quote.length));
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM }}>
      <Night />
      {scene.asset ? (
        <AbsoluteFill>
          <Backdrop asset={scene.asset} />
          <AbsoluteFill style={{ background: tint(INK, 0.77) }} />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ padding: `${safe.top}px ${safe.x}px ${safe.bottom}px`, justifyContent: "center", transformOrigin: "0% 50%", scale: 0.98 + 0.04 * p }}>
        <div style={{ fontSize: support, fontWeight: 600, color: AMBER, opacity: shown, marginBottom: support * 0.8 }}>{scene.headline}</div>
        <div style={{ fontSize: size, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.08, textWrap: "balance", textIndent: "-0.42em" }}>
          {words.map((w, i) => (
            <span key={i} style={{ opacity: shown * interpolate(frame, [starts[i] - 3, starts[i] + 5], [0.24, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
              {i ? " " : "“"}
              {w}
              {i === words.length - 1 ? "”" : ""}
            </span>
          ))}
        </div>
        <div style={{ fontSize: support, fontWeight: 500, marginTop: support * 0.9, opacity: signed, translate: `${(1 - signed) * -30}px 0` }}>{scene.by}</div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
