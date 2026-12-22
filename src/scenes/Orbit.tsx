import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, cue, EMBER, FONT, Headline, INK, Night, tint, useArrival, useDrawingArea, useLayout, useProgress } from "../kit";
import { earth, ramp } from "../sky";
import type { SceneOf } from "../storyboard";

type Area = ReturnType<typeof useDrawingArea>;
const line = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
const SIZES = [6, 9, 10, 7, 19, 16, 12, 12]; // planets, Mercury to Neptune: only their order of size is kept

/** The textbook picture: rings draw on, planets go round (inner ones faster), and the Sun stays put. */
const Still: React.FC<{ scene: SceneOf<"orbit">; area: Area }> = ({ scene, area }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const { support } = useLayout();
  const p = useProgress();
  const [cx, cy] = [area.x + area.w / 2, area.y + area.h / 2];
  const R = Math.min(area.w, area.h) / 2 - 24;
  const sun = R * 0.075;
  const pin = useArrival(cue(scene.words, scene.at, fps, Math.round(durationInFrames * 0.6)));
  return (
    <AbsoluteFill style={{ scale: 0.98 + 0.02 * p }}>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <defs>
          <radialGradient id="sun-glow">
            <stop offset="0" stopColor={AMBER} stopOpacity={0.45} />
            <stop offset="1" stopColor={AMBER} stopOpacity={0} />
          </radialGradient>
        </defs>
        <circle cx={cx} cy={cy} r={sun * 3.2} fill="url(#sun-glow)" />
        {SIZES.map((size, k) => {
          const r = R * (0.2 + (0.8 * k) / 7);
          // Counter-clockwise, as seen from above the Sun's north pole; Kepler would make the outer ones far slower.
          const a = 1.3 * k - (2.4 / (k + 1) ** 1.5) * (frame / fps);
          return (
            <g key={k}>
              <circle cx={cx} cy={cy} r={r} fill="none" stroke={CREAM} strokeOpacity={0.35} strokeWidth={2} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - ramp(frame, 4 + 3 * k, 22 + 3 * k)} />
              <circle cx={cx + r * Math.cos(a)} cy={cy + r * Math.sin(a)} r={size} fill={EMBER} opacity={ramp(frame, 18 + 3 * k, 26 + 3 * k)} />
            </g>
          );
        })}
        <circle cx={cx} cy={cy} r={sun} fill={AMBER} />
        {scene.note ? <line x1={cx} y1={cy - sun - 8} x2={cx} y2={cy - sun - 8 - 50 * pin} stroke={CREAM} strokeOpacity={0.7} strokeWidth={2} /> : null}
      </svg>
      {scene.note ? (
        <div style={{ position: "absolute", left: cx, top: cy - sun - 58 - support * 1.4, translate: "-50% 0", opacity: pin, background: tint(INK, 0.85), padding: "6px 18px 10px", borderRadius: 10, fontFamily: FONT, fontSize: support * 0.9, fontWeight: 600, color: CREAM, whiteSpace: "nowrap" }}>{scene.note}</div>
      ) : null}
    </AbsoluteFill>
  );
};

/**
 * Earth's orbit, tilted to the galaxy's disc. When the Sun sets off, the camera pulls back and Earth's trail
 * turns out almost straight at true scale. When `then` is said the height is stretched, and labelled so.
 */
const Wave: React.FC<{ scene: SceneOf<"orbit">; area: Area }> = ({ scene, area }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const { support } = useLayout();
  const { ratio, tilt, stretch } = scene;
  const go = cue(scene.words, scene.at, fps, 36);
  const then = cue(scene.words, scene.then, fps, go + 45);
  const [cx, cy] = [area.x + area.w / 2, area.y + area.h * 0.45];
  const span = 1.6; // orbits of path on screen at the end
  const s0 = Math.min(area.w, area.h) * 0.35; // pixels per orbit radius while the orbit is shown close up
  const s1 = (area.w * 0.86) / (2 * ratio * span);
  const z = Easing.inOut(Easing.cubic)(ramp(frame, go, go + 30));
  const s = s0 * (s1 / s0) ** z;
  const end = durationInFrames - 8;
  const years = span * ramp(frame, go, end);
  const k = 1 + (stretch - 1) * Easing.inOut(Easing.cubic)(ramp(frame, then, then + 24));
  const phase = (2 * Math.PI * Math.min(frame, go)) / 45;
  const origin = cx + (area.x + area.w * 0.07 - cx) * z;
  const at = ({ x, y }: { x: number; y: number }) => [origin + x * s, cy - y * s * k];
  const trail = Array.from({ length: Math.ceil(years * 120) + 1 }, (_, i) => at(earth(Math.min(years, i / 120), ratio, tilt, phase)));
  const orbit = Array.from({ length: 121 }, (_, i) => at(earth(0, ratio, tilt, (2 * Math.PI * i) / 120)));
  const sun = [origin + 2 * ratio * years * s, cy];
  const now = at(earth(years, ratio, tilt, phase));
  const close = 1 - z;
  const rho = s0 * 0.55;
  const angle = Array.from({ length: 31 }, (_, i) => {
    const a = (((tilt * i) / 30) * Math.PI) / 180;
    return [origin + rho * Math.cos(a), cy - rho * Math.sin(a)];
  });
  const t = (tilt * Math.PI) / 180;
  const lap = go + (end - go) / span; // the frame the first orbit is complete
  const bracket = { x0: origin, x1: origin + 2 * ratio * s, y: cy + s * k + 34, shown: ramp(frame, lap, lap + 12) };
  const stretched = ramp(frame, then, then + 15);
  const text: React.CSSProperties = { position: "absolute", fontFamily: FONT, fontSize: support * 0.85, fontWeight: 600, color: CREAM, lineHeight: 1.2 };
  return (
    <AbsoluteFill>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        {/* The galaxy's disc runs straight across; the Sun travels along it. */}
        <line x1={area.x} y1={cy} x2={area.x + area.w} y2={cy} stroke={EMBER} strokeOpacity={0.35} strokeWidth={2} strokeDasharray="10 10" />
        <g opacity={close}>
          <path d={line(orbit)} fill="none" stroke={CREAM} strokeOpacity={0.5} strokeWidth={2} strokeDasharray="6 8" />
          <line x1={origin - Math.cos(t) * s * 1.3} y1={cy + Math.sin(t) * s * 1.3} x2={origin + Math.cos(t) * s * 1.3} y2={cy - Math.sin(t) * s * 1.3} stroke={CREAM} strokeOpacity={0.6} strokeWidth={2} />
          <path d={line(angle)} fill="none" stroke={AMBER} strokeWidth={3} />
        </g>
        {years > 0 ? <line x1={origin} y1={cy} x2={sun[0]} y2={cy} stroke={AMBER} strokeWidth={4} /> : null}
        {years > 0 ? <path d={line(trail)} fill="none" stroke={EMBER} strokeWidth={3.5} strokeLinejoin="round" /> : null}
        <g opacity={bracket.shown}>
          <path d={`M${bracket.x0} ${bracket.y - 12} L${bracket.x0} ${bracket.y} L${bracket.x1} ${bracket.y} L${bracket.x1} ${bracket.y - 12}`} fill="none" stroke={CREAM} strokeOpacity={0.8} strokeWidth={2} />
        </g>
        <circle cx={sun[0]} cy={sun[1]} r={Math.max(10, 0.12 * s)} fill={AMBER} />
        <circle cx={now[0]} cy={now[1]} r={Math.max(7, 0.06 * s)} fill={EMBER} />
      </svg>
      <div style={{ ...text, left: origin + rho * 1.1, top: cy - rho * 0.62 - support * 0.5, fontSize: support * 0.8, color: AMBER, opacity: close }}>{tilt}°</div>
      {scene.note ? <div style={{ ...text, left: area.x, width: area.w, top: cy + s0 * 1.15 + 20, textAlign: "center", textWrap: "balance", opacity: close }}>{scene.note}</div> : null}
      {scene.year ? <div style={{ ...text, left: (bracket.x0 + bracket.x1) / 2, top: bracket.y + 12, translate: "-50% 0", whiteSpace: "nowrap", opacity: bracket.shown }}>{scene.year}</div> : null}
      {scene.stretchNote ? <div style={{ ...text, right: width - area.x - area.w, top: cy - s1 * stretch - 40 - support, color: tint(CREAM, 0.75), opacity: stretched }}>{scene.stretchNote}</div> : null}
    </AbsoluteFill>
  );
};

export const Orbit: React.FC<{ scene: SceneOf<"orbit"> }> = ({ scene }) => {
  const area = useDrawingArea(scene.headline);
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM }}>
      <Night />
      {scene.view === "still" ? <Still scene={scene} area={area} /> : <Wave scene={scene} area={area} />}
      {scene.headline ? <Headline text={scene.headline} delay={4} /> : null}
    </AbsoluteFill>
  );
};
