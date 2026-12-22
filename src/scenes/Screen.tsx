import { AbsoluteFill, Easing, interpolate, useCurrentFrame } from "remotion";
import { AMBER, Backdrop, CREAM, FONT, Night, tint, useLayout } from "../kit";
import type { SceneOf } from "../storyboard";

/**
 * A real app in a floating window: it tilts in, and the camera eases toward the part that matters.
 * After another screen the window is already there, so a fade only changes what is inside it.
 */
export const Screen: React.FC<{ scene: SceneOf<"screen">; continues: boolean }> = ({ scene, continues }) => {
  const { width, height, portrait, safe } = useLayout();
  const frame = useCurrentFrame();
  const enter = continues ? 1 : interpolate(frame, [0, 26], [0, 1], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  const bar = portrait ? 64 : 52;
  // Landscape keeps clear of the captions; portrait keeps clear of the app buttons at the top and the captions below.
  const box = portrait
    ? { left: 64, top: safe.top + 20, width: width - 128, height: 1120 }
    : { left: (width - 1420) / 2, top: 56, width: 1420, height: Math.round((1420 * 9) / 16) + bar };
  return (
    <AbsoluteFill style={{ fontFamily: FONT, perspective: 2200 }}>
      <Night />
      <div style={{ position: "absolute", left: box.left - 80, top: box.top + 40, width: box.width + 160, height: box.height, borderRadius: 80, background: tint(AMBER, 0.16), filter: "blur(90px)", opacity: enter }} />
      <div
        style={{
          position: "absolute",
          ...box,
          borderRadius: portrait ? 30 : 24,
          overflow: "hidden",
          background: "#05080d",
          border: `1.5px solid ${tint(CREAM, 0.14)}`,
          boxShadow: "0 50px 120px rgba(0,0,0,0.55)",
          opacity: enter,
          transform: `translateY(${(1 - enter) * 90}px) rotateX(${(1 - enter) * 14}deg) scale(${0.93 + 0.07 * enter})`,
        }}
      >
        <div style={{ height: bar, display: "flex", alignItems: "center", gap: 12, padding: "0 24px", background: "#0b121c", borderBottom: `1px solid ${tint(CREAM, 0.08)}` }}>
          {[0, 1, 2].map((i) => <div key={i} style={{ width: 14, height: 14, borderRadius: 7, background: tint(CREAM, 0.22) }} />)}
          <div style={{ flex: 1, textAlign: "center", marginRight: 66, color: tint(CREAM, 0.62), fontSize: portrait ? 30 : 24, fontWeight: 500 }}>{scene.headline}</div>
        </div>
        <div style={{ position: "relative", height: box.height - bar, overflow: "hidden" }}>
          <Backdrop asset={scene.asset} focus={scene.focus} zoom={scene.zoom} />
        </div>
      </div>
      {/* Leaves the rest of the frame a touch darker, so the window reads first. */}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse at 50% ${portrait ? 40 : 45}%, transparent 55%, rgba(0,0,0,0.35))`, height }} />
    </AbsoluteFill>
  );
};
