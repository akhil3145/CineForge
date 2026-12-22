import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, Backdrop, CREAM, EMBER, FONT, Headline, INK, Night, tint, useArrival, useLayout, useProgress } from "../kit";
import { ramp, tripScale } from "../sky";
import type { SceneOf } from "../storyboard";

/** The journey the number buys, to scale: a marker crosses from one body to the other while a clock runs. */
const Trip: React.FC<{ trip: NonNullable<SceneOf<"stat">["trip"]> }> = ({ trip }) => {
  const frame = useCurrentFrame();
  const { width, durationInFrames } = useVideoConfig();
  const { safe, support } = useLayout();
  const shown = useArrival(24, 14);
  const [w, h, m] = [width - 2 * safe.x, support * 4, support * 1.3];
  const cy = h / 2;
  const r = tripScale(w, m, trip.km, trip.sizes);
  const [x0, x1] = [m + r.from + 6, w - m - r.to - 6];
  const t = Easing.inOut(Easing.cubic)(ramp(frame, 40, durationInFrames - 16));
  const x = x0 + (x1 - x0) * t;
  const label = { fontSize: support * 0.75, fontWeight: 600, fill: CREAM, textAnchor: "middle" as const };
  return (
    <div style={{ flex: 1, display: "flex", alignItems: "center", opacity: shown }}>
      <svg width={w} height={h} style={{ overflow: "visible" }}>
        <line x1={m} y1={cy} x2={w - m} y2={cy} stroke={CREAM} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="6 8" />
        <line x1={x0} y1={cy} x2={x} y2={cy} stroke={AMBER} strokeWidth={4} strokeLinecap="round" />
        <circle cx={m} cy={cy} r={r.from} fill={EMBER} />
        {/* Never under 1.5 px, or the Moon would vanish on a phone. */}
        <circle cx={w - m} cy={cy} r={Math.max(1.5, r.to)} fill={CREAM} />
        <circle cx={x} cy={cy} r={7} fill={AMBER} />
        <text x={m} y={cy + support * 1.35} {...label}>{trip.from}</text>
        <text x={w - m} y={cy + support * 1.35} {...label}>{trip.to}</text>
        <text x={w / 2} y={cy + support * 1.35} {...label} fill={tint(CREAM, 0.7)}>{`${trip.km.toLocaleString("en-US")} km`}</text>
        <text x={Math.min(x, w - support * 1.6)} y={cy - support * 0.75} {...label} fill={AMBER} fontSize={support * 0.85}>{`${Math.round(trip.minutes * t)} min`}</text>
      </svg>
    </div>
  );
};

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
          {scene.trip ? <Trip trip={scene.trip} /> : null}
          <div style={{ fontSize: size, fontWeight: 780, letterSpacing: "-0.045em", lineHeight: 0.95, fontVariantNumeric: "tabular-nums", color: AMBER, whiteSpace: "nowrap", opacity: Math.min(1, up * 3) }}>{write(scene.value * up)}</div>
          <div style={{ fontSize: support, fontWeight: 500, lineHeight: 1.25, marginTop: support * 0.5, textWrap: "balance", opacity: Math.max(0, up * 2 - 1) }}>{scene.note}</div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
