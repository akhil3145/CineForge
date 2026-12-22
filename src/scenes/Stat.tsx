import { AbsoluteFill } from "remotion";
import { AMBER, Backdrop, CREAM, FONT, Headline, INK, Night, tint, useArrival, useLayout, useProgress } from "../kit";
import type { SceneOf } from "../storyboard";

/** One number that counts up to its value. */
export const Stat: React.FC<{ scene: SceneOf<"stat"> }> = ({ scene }) => {
  const { safe, support, portrait } = useLayout();
  const p = useProgress();
  const up = useArrival(12, 48);
  const decimals = (String(scene.value).split(".")[1] ?? "").length;
  const write = (n: number) => `${scene.before}${n.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${scene.after}`;
  // The final text decides the size, so the number never grows out of the frame while it counts.
  // --digit is the theme font's average character width, as a share of its size.
  const size = `min(${portrait ? 330 : 400}px, 66cqh, calc(100cqw / ${write(scene.value).length} / var(--digit)))`;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM }}>
      <Night />
      {scene.asset ? (
        <AbsoluteFill>
          <Backdrop asset={scene.asset} />
          <AbsoluteFill style={{ background: `linear-gradient(${tint(INK, 0.85)}, ${tint(INK, 0.69)} 45%, ${tint(INK, 0.94)})` }} />
        </AbsoluteFill>
      ) : null}
      <AbsoluteFill style={{ padding: `${safe.top}px ${safe.x}px ${safe.bottom + 20}px`, gap: support * 0.5 }}>
        <Headline text={scene.headline} delay={4} inline />
        {/* cqh is a share of the height the headline leaves over. */}
        <div style={{ flex: 1, containerType: "size", display: "flex", flexDirection: "column", justifyContent: "flex-end", transformOrigin: "0% 100%", scale: 0.97 + 0.03 * p }}>
          <div style={{ fontSize: size, fontWeight: 780, letterSpacing: "-0.045em", lineHeight: 0.95, fontVariantNumeric: "tabular-nums", color: AMBER, whiteSpace: "nowrap", opacity: Math.min(1, up * 3) }}>{write(scene.value * up)}</div>
          <div style={{ fontSize: support, fontWeight: 500, lineHeight: 1.25, marginTop: support * 0.5, textWrap: "balance", opacity: Math.max(0, up * 2 - 1) }}>{scene.note}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
