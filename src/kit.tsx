import { loadFont } from "@remotion/fonts";
import fontUrl from "@fontsource-variable/bricolage-grotesque/files/bricolage-grotesque-latin-opsz-normal.woff2";
import interUrl from "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2";
import hindiUrl from "@fontsource/tiro-devanagari-hindi/files/tiro-devanagari-hindi-devanagari-400-normal.woff2";
import { Video } from "@remotion/media";
import { headlineLines } from "./sky";
import { CAPTION_CHARS, plain, type Word } from "./storyboard";
import { AbsoluteFill, Easing, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";

loadFont({ family: "Bricolage Grotesque", url: fontUrl, weight: "200 800" });
loadFont({ family: "Inter", url: interUrl, weight: "100 900" });
loadFont({ family: "Tiro Devanagari Hindi", url: hindiUrl });

// The storyboard's theme sets these on the film, so one project can look different from another.
export const FONT = "var(--font)";
export const INK = "var(--ink)"; // background
export const CREAM = "var(--cream)"; // text
export const AMBER = "var(--amber)"; // accent
export const EMBER = "var(--ember)"; // second accent
export const GLOW = "var(--glow)";

/** A theme colour with some of the background showing through. */
export const tint = (colour: string, opacity: number) => `color-mix(in srgb, ${colour} ${Math.round(opacity * 100)}%, transparent)`;

/** 9:16 is laid out for itself, not cropped. Its bottom is kept clear of app buttons and captions. */
export const useLayout = () => {
  const { width, height } = useVideoConfig();
  const portrait = height > width;
  return {
    width,
    height,
    portrait,
    headline: portrait ? 116 : 150,
    support: portrait ? 48 : 52,
    safe: portrait
      ? { x: 84, top: 210, bottom: 590 }
      : { x: 120, top: 104, bottom: 180 },
    // Captions sit just below the safe area. In 9:16 that is still above the app's own buttons.
    caption: portrait ? { size: 66, bottom: 440, maxChars: CAPTION_CHARS["9x16"] } : { size: 54, bottom: 62, maxChars: CAPTION_CHARS["16x9"] },
  };
};

/** The space a drawing may use: the safe area, minus the headline above it when there is one. */
export const useDrawingArea = (headline?: string) => {
  const { width, height, safe, headline: size } = useLayout();
  const top = headline ? safe.top + headlineLines(headline, size, width - safe.x * 2) * size * 1.05 + 40 : safe.top;
  return { x: safe.x, y: top, w: width - safe.x * 2, h: height - safe.bottom - top };
};

/** Progress through the scene, 0 to 1. Linear by default so camera moves never stall. */
export const useProgress = (easing: (t: number) => number = Easing.linear) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  return interpolate(frame, [0, durationInFrames - 1], [0, 1], { easing });
};

/** The frame a word is spoken, or the fallback when no word was chosen. */
export const cue = (words: Word[] | undefined, at: string | undefined, fps: number, fallback: number) => {
  const word = at && words?.find((w) => plain(w.text) === plain(at));
  return word ? Math.round((word.startMs / 1000) * fps) : fallback;
};

/** 0 to 1 from a given frame, with a soft landing. */
export const useArrival = (from: number, frames = 22) => {
  const frame = useCurrentFrame();
  return interpolate(frame, [from, from + frames], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
};

/** A picture or clip that fills its box and always moves a little. */
export const Backdrop: React.FC<{ asset: string; focus?: [number, number]; zoom?: [number, number] }> = ({ asset, focus = [0.5, 0.5], zoom = [1.02, 1.14] }) => {
  const p = useProgress();
  const at = `${focus[0] * 100}% ${focus[1] * 100}%`;
  const style: React.CSSProperties = { width: "100%", height: "100%", objectPosition: at, transformOrigin: at, scale: interpolate(p, [0, 1], zoom) };
  const src = staticFile(asset);
  return /\.(mp4|webm|mov)$/i.test(asset) ? <Video src={src} muted style={style} objectFit="cover" /> : <Img src={src} style={{ ...style, objectFit: "cover" }} />;
};

/** A place or date on top of a picture, readable whatever is behind it. */
export const Tag: React.FC<{ text: string; from: number; bottom: number }> = ({ text, from, bottom }) => {
  const { safe, support } = useLayout();
  const shown = useArrival(from);
  return (
    <div style={{ position: "absolute", left: safe.x, bottom, opacity: shown, translate: `0 ${(1 - shown) * 20}px`, background: tint(INK, 0.85), borderLeft: `7px solid ${AMBER}`, padding: "10px 24px 14px 20px", fontFamily: FONT, fontSize: support, fontWeight: 650, lineHeight: 1.2, color: CREAM, whiteSpace: "nowrap" }}>{text}</div>
  );
};

/** The dark ground behind charts, numbers and quotes, with a glow that drifts. */
export const Night: React.FC = () => {
  const p = useProgress();
  return (
    <AbsoluteFill style={{ background: INK }}>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${interpolate(p, [0, 1], [15, 75])}% 110%, ${GLOW}, transparent 60%)` }} />
    </AbsoluteFill>
  );
};

/** Pinned to the top safe area. Pass `inline` to let it take its own space in a column instead. */
export const Headline: React.FC<{ text: string; delay?: number; inline?: boolean }> = ({ text, delay = 8, inline }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { headline, safe, width } = useLayout();
  return (
    <div
      style={{
        ...(inline ? {} : { position: "absolute", left: safe.x, top: safe.top }),
        width: width - safe.x * 2,
        textWrap: "balance",
        fontFamily: FONT,
        fontWeight: 760,
        fontSize: headline,
        lineHeight: 1.0,
        letterSpacing: "-0.035em",
        color: CREAM,
      }}
    >
      {text.split(" ").map((word, i) => {
        const y = spring({ frame: frame - delay - i * 3, fps, config: { damping: 200 }, durationInFrames: 20 });
        return (
          // Padding keeps descenders inside the mask.
          <span key={i} style={{ display: "inline-block", overflow: "hidden", paddingBottom: "0.16em", marginBottom: "-0.1em", marginRight: "0.24em" }}>
            <span style={{ display: "inline-block", translate: `0 ${(1 - y) * 140}%` }}>{word}</span>
          </span>
        );
      })}
    </div>
  );
};
