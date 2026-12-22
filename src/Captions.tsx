import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, FONT, INK, tint, useLayout } from "./kit";
import { captionPages, type Word } from "./storyboard";

/** One caption line at a time, with the spoken word highlighted. */
export const Captions: React.FC<{ words: Word[]; sceneMs: number }> = ({ words, sceneMs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { caption } = useLayout();
  const ms = (frame / fps) * 1000;
  const page = captionPages(words, caption.maxChars, sceneMs).find((p) => ms >= p.startMs && ms < p.endMs);
  if (!page) return null;
  return (
    <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: caption.bottom }}>
      <div
        style={{
          background: tint(INK, 0.88),
          borderRadius: caption.size * 0.3,
          padding: `${caption.size * 0.2}px ${caption.size * 0.5}px ${caption.size * 0.26}px`,
          fontFamily: FONT,
          fontWeight: 650,
          fontSize: caption.size,
          lineHeight: 1.2,
          whiteSpace: "nowrap",
          color: CREAM,
          scale: interpolate(ms - page.startMs, [0, 120], [0.94, 1], { extrapolateRight: "clamp" }),
        }}
      >
        {page.words.map((w, i) => (
          // Colour only: a change of size or weight would make the line jump.
          <span key={i} style={{ color: ms >= w.startMs && ms < (page.words[i + 1]?.startMs ?? w.endMs) ? AMBER : undefined }}>
            {i ? " " : ""}
            {w.text}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};
