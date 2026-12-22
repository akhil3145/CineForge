import { AbsoluteFill, Easing, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, cue, EMBER, FONT, Headline, INK, Night, tint, useArrival, useDrawingArea, useLayout, useProgress } from "../kit";
import { arc, fitGalaxy, ramp } from "../sky";
import type { SceneOf } from "../storyboard";

const line = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
const ease = Easing.inOut(Easing.cubic);

/** A label low in the frame that may wrap, unlike a Tag. */
const Plate: React.FC<{ text: string; shown: number; big?: string }> = ({ text, shown, big }) => {
  const { safe, support, width } = useLayout();
  return (
    <div style={{ position: "absolute", left: safe.x, bottom: safe.bottom + 28, maxWidth: width - safe.x * 2, opacity: shown, translate: `0 ${(1 - shown) * 20}px`, background: tint(INK, 0.85), borderLeft: `7px solid ${AMBER}`, padding: "10px 24px 14px 20px", fontFamily: FONT, fontSize: support, fontWeight: 650, lineHeight: 1.2, color: CREAM, textWrap: "balance" }}>
      {big ? <span style={{ color: AMBER, fontSize: support * 1.5, fontWeight: 760, fontVariantNumeric: "tabular-nums", marginRight: "0.3em" }}>{big}</span> : null}
      {text}
    </div>
  );
};

/** The Sun's marker: a dot and a ring. */
const Marker: React.FC<{ at: number[]; scale?: number }> = ({ at: [x, y], scale = 1 }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    <circle r={26} fill="none" stroke="#000" strokeOpacity={0.5} strokeWidth={7} />
    <circle r={26} fill="none" stroke={AMBER} strokeWidth={3.5} />
    <circle r={11} fill={AMBER} />
  </g>
);

const arrivalAt = (frame: number, from: number) => Easing.out(Easing.cubic)(ramp(frame, from, from + 12));

/** On the picture: where the Sun is and its orbit ("here"), or one lap round with a count ("lap"). */
const TopDown: React.FC<{ scene: SceneOf<"galaxy"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames, width, height } = useVideoConfig();
  const { safe, support } = useLayout();
  const p = useProgress();
  const [size, centre, sunAt] = [scene.size!, scene.centre!, scene.sun!];
  const fit = fitGalaxy(size, centre, sunAt, { width, height }, safe);
  const c = [fit.x + centre[0] * fit.k, fit.y + centre[1] * fit.k];
  const sun = [fit.x + sunAt[0] * fit.k, fit.y + sunAt[1] * fit.k];
  const from = Math.atan2(sun[1] - c[1], sun[0] - c[0]);
  const here = scene.view === "here";
  const land = cue(scene.words, scene.at, fps, 10);
  // "here" starts close on the Sun and pulls back to the galaxy; "lap" only drifts.
  const zoom = here ? 1 + 0.12 * (1 - Easing.out(Easing.cubic)(ramp(frame, 0, 30))) + 0.04 * p : 1.04 - 0.04 * p;
  const draw = cue(scene.words, scene.then, fps, land + 15);
  const drawn = here ? ease(ramp(frame, draw, draw + 28)) : 0;
  const inside = scene.view === "inside";
  const lit = inside ? ease(ramp(frame, land, land + 30)) : 0;
  const lap = here || inside ? 0 : Easing.inOut(Easing.sin)(ramp(frame, land, Math.min(land + 70, durationInFrames - 8)));
  const now = here ? sun : arc(c as [number, number], fit.radius, from, lap, 1).at(-1)!;
  const [arrived, settled, measuring, counting] = [useArrival(land, 10), useArrival(land + 10, 8), useArrival(land + 14, 12), useArrival(land, 12)];
  const landed = here ? arrived * 1.15 - settled * 0.15 : 1; // a small overshoot as it lands
  const measured = here ? measuring : 0;
  const orbit = (turn: number) => line(arc(c as [number, number], fit.radius, from, turn));
  return (
    <AbsoluteFill style={{ background: "#000", fontFamily: FONT, color: CREAM }}>
      <AbsoluteFill style={{ scale: zoom, transformOrigin: `${sun[0]}px ${sun[1]}px` }}>
        <Img src={staticFile(scene.asset!)} style={{ position: "absolute", left: fit.x, top: fit.y, width: size[0] * fit.k, height: size[1] * fit.k }} />
        <svg width={width} height={height} style={{ position: "absolute" }}>
          {inside ? <path d={`M0 0 H${width} V${height} H0 Z ${line(arc(c as [number, number], fit.radius, 0, 1))} Z`} transform-origin="center" fill="#02040a" fillRule="evenodd" opacity={0.8 * lit} /> : null}
          {inside ? <circle cx={c[0]} cy={c[1]} r={fit.radius} fill={AMBER} opacity={0.13 * lit} /> : null}
          {here ? null : <path d={orbit(1)} fill="none" stroke={AMBER} strokeOpacity={0.35} strokeWidth={3} />}
          {/* A dark edge under the amber keeps the line readable over the bright arms. */}
          {[["#000", 8, 0.45], [AMBER, 4, 1]].map(([stroke, w, o]) => (
            <path key={stroke} d={orbit(here ? Math.max(0.002, drawn) : Math.max(0.002, lap))} fill="none" stroke={stroke as string} strokeWidth={w as number} strokeOpacity={(here ? Math.min(1, drawn * 20) : 1) * (o as number)} strokeLinecap="round" />
          ))}
          <g opacity={measured}>
            <line x1={c[0]} y1={c[1]} x2={sun[0]} y2={sun[1]} stroke={CREAM} strokeOpacity={0.85} strokeWidth={2.5} strokeDasharray="8 8" />
            <path d={`M${c[0] - 14} ${c[1]} L${c[0] + 14} ${c[1]} M${c[0]} ${c[1] - 14} L${c[0]} ${c[1] + 14}`} stroke={CREAM} strokeWidth={3} />
          </g>
          <Marker at={now} scale={landed} />
          {/* Which way we go round: clockwise, as seen from the galaxy's north. */}
          {here ? <path d={`M${sun[0] - 50} ${sun[1] - 14} L${sun[0] - 66} ${sun[1]} L${sun[0] - 50} ${sun[1] + 14}`} fill="none" stroke={AMBER} strokeWidth={4} opacity={drawn > 0.05 ? 1 : 0} /> : null}
        </svg>
        {here && scene.marker ? <div style={{ position: "absolute", left: sun[0] + 42, top: sun[1] - support * 0.62, fontSize: support * 0.92, fontWeight: 700, textShadow: "0 2px 12px #000, 0 0 4px #000", opacity: Math.min(1, landed), whiteSpace: "nowrap" }}>{scene.marker}</div> : null}
      </AbsoluteFill>
      {scene.label && here ? <Plate text={scene.label} shown={measured} /> : null}
      {scene.label && inside ? <Plate text={scene.label} shown={arrivalAt(frame, draw)} /> : null}
      {scene.label && !here && !inside ? <Plate text={scene.label} shown={counting} big={Math.round((scene.count ?? 0) * lap).toLocaleString("en-US")} /> : null}
    </AbsoluteFill>
  );
};

/** The disc seen side-on, and the Sun's slow wave up and down through it. Not to scale in height. */
const Edge: React.FC<{ scene: SceneOf<"galaxy"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const { support } = useLayout();
  const p = useProgress();
  const area = useDrawingArea(scene.headline);
  const [cx, cy] = [area.x + area.w / 2, area.y + area.h * 0.42];
  const thick = Math.max(16, area.h * 0.035);
  const A = thick * 3.2; // how far the drawn wave strays from the middle
  const lambda = area.w * 0.3;
  const sunX = area.x + area.w * 0.76; // 26,000 of the disc's 50,000 light-years from the centre
  const x0 = sunX - (lambda * Math.asin(0.3)) / (2 * Math.PI); // the Sun is a little above the middle, rising
  const start = cue(scene.words, scene.at, fps, 10);
  const reach = area.x + (sunX - area.x) * ease(ramp(frame, start, start + 28));
  const wave = Array.from({ length: 161 }, (_, i) => {
    const x = area.x + ((reach - area.x) * i) / 160;
    return [x, cy - A * Math.sin((2 * Math.PI * (x - x0)) / lambda)];
  });
  const arrive = useArrival(Math.max(cue(scene.words, scene.then, fps, start + 28), start + 28), 12);
  const sunY = cy - A * 0.3;
  return (
    <AbsoluteFill style={{ fontFamily: FONT, color: CREAM }}>
      <Night />
      <AbsoluteFill style={{ scale: 1.02 - 0.02 * p }}>
        <svg width={width} height={height} style={{ position: "absolute" }}>
          <defs>
            <radialGradient id="disc">
              <stop offset="0" stopColor={CREAM} stopOpacity={0.9} />
              <stop offset="0.35" stopColor={EMBER} stopOpacity={0.55} />
              <stop offset="1" stopColor={EMBER} stopOpacity={0} />
            </radialGradient>
            <filter id="soft">
              <feGaussianBlur stdDeviation={4} />
            </filter>
          </defs>
          <g filter="url(#soft)">
            <ellipse cx={cx} cy={cy} rx={area.w * 0.5} ry={thick} fill="url(#disc)" />
            <ellipse cx={cx} cy={cy} rx={area.w * 0.1} ry={thick * 2.4} fill="url(#disc)" />
          </g>
          <path d={line(wave)} fill="none" stroke={AMBER} strokeWidth={4} strokeLinecap="round" />
          <g opacity={arrive}>
            <Marker at={[sunX, sunY]} />
            <path d={`M${sunX} ${sunY - 40} L${sunX} ${sunY - 78} M${sunX - 12} ${sunY - 64} L${sunX} ${sunY - 80} L${sunX + 12} ${sunY - 64}`} fill="none" stroke={AMBER} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
        {scene.note ? <div style={{ position: "absolute", right: width - area.x - area.w, top: cy + A + 34, fontSize: support * 0.7, color: tint(CREAM, 0.7), opacity: arrive }}>{scene.note}</div> : null}
      </AbsoluteFill>
      {scene.label ? <Plate text={scene.label} shown={arrive} /> : null}
      {scene.headline ? <Headline text={scene.headline} delay={4} /> : null}
    </AbsoluteFill>
  );
};

export const Galaxy: React.FC<{ scene: SceneOf<"galaxy"> }> = ({ scene }) => (scene.view === "edge" ? <Edge scene={scene} /> : <TopDown scene={scene} />);
