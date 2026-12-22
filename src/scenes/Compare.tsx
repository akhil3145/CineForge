import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Backdrop, CREAM, cue, Headline, INK, Tag, tint, useLayout } from "../kit";
import type { SceneOf } from "../storyboard";

/** One picture fills the frame, then makes room for the second. Side by side in 16:9, stacked in 9:16. */
export const Compare: React.FC<{ scene: SceneOf<"compare"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { safe, portrait } = useLayout();
  const start = cue(scene.words, scene.at, fps, durationInFrames * 0.3);
  // 100 is the whole frame, 50 is half of it.
  const share = interpolate(frame, [start - 4, start + 20], [100, 50], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  const box = (from: number, size: number): React.CSSProperties => ({ position: "absolute", overflow: "hidden", ...(portrait ? { left: 0, right: 0, top: `${from}%`, height: `${size}%` } : { top: 0, bottom: 0, left: `${from}%`, width: `${size}%` }) });
  const above = safe.bottom + 28; // Just above the captions.
  return (
    <AbsoluteFill style={{ background: INK, overflow: "hidden" }}>
      <div style={box(0, share)}>
        <Backdrop asset={scene.first.asset} focus={scene.first.focus} />
        {/* Stacked, the first picture ends far above the captions, so its label follows its lower edge. */}
        <Tag text={scene.first.label} from={10} bottom={portrait ? interpolate(share, [50, 100], [28, above]) : above} />
      </div>
      <div style={{ ...box(share, 50), borderStyle: "solid", borderColor: CREAM, borderWidth: portrait ? "6px 0 0" : "0 0 0 6px" }}>
        <Backdrop asset={scene.second.asset} focus={scene.second.focus} zoom={[1.14, 1.02]} />
        <Tag text={scene.second.label} from={start + 14} bottom={above} />
      </div>
      <AbsoluteFill style={{ background: `linear-gradient(${tint(INK, 0.9)}, ${tint(INK, 0.65)} ${portrait ? 18 : 24}%, transparent ${portrait ? 34 : 44}%)` }} />
      <Headline text={scene.headline} />
    </AbsoluteFill>
  );
};
