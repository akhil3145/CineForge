import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, cue, FONT, Headline, useLayout } from "../kit";
import { placeLabels } from "../labels";
import type { SceneOf } from "../storyboard";
import land from "./land.json"; // Natural Earth, public domain

const RAD = Math.PI / 180;
/** Mercator. The world is 360 units wide, so one unit is one degree along the equator. */
const flat = (lon: number, lat: number) => [lon, -Math.log(Math.tan(Math.PI / 4 + (lat * RAD) / 2)) / RAD] as const;
const OUTLINE = land.map((ring) => {
  let d = "";
  for (let i = 0; i < ring.length; i += 2) d += `${i ? "L" : "M"}${flat(ring[i], ring[i + 1]).map((v) => v.toFixed(2)).join(" ")}`;
  return `${d}Z`;
}).join("");

/** Moves from the wide world to the places that matter, which appear as they are mentioned. */
export const WorldMap: React.FC<{ scene: SceneOf<"map"> }> = ({ scene }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const { width, height, safe, support, portrait, headline } = useLayout();
  const n = scene.points.length;
  const starts = scene.points.map((p, i) => cue(scene.words, p.at, fps, 22 + (i / n) * durationInFrames * 0.55));
  // Each point goes on the side of the date line that is nearest to the one before it.
  let last = scene.points[0].lon;
  const spots = scene.points.map((p) => {
    last = p.lon + 360 * Math.round((last - p.lon) / 360);
    return flat(last, p.lat);
  });
  const xs = spots.map((s) => s[0]);
  const ys = spots.map((s) => s[1]);
  // The places sit between the headline and the captions, with room for their labels.
  const perLine = (width - safe.x * 2) / (headline * 0.44);
  const lines = scene.headline.split(" ").reduce((l, w) => (l.used + w.length > perLine ? { n: l.n + 1, used: w.length + 1 } : { n: l.n, used: l.used + w.length + 1 }), { n: 1, used: 0 }).n;
  const top = safe.top + lines * headline * 1.24 + 30;
  const room = { w: width - safe.x * 2 - (portrait ? 200 : 360), h: height - top - safe.bottom - (portrait ? 170 : 110) };
  const close = Math.min(room.w / Math.max(Math.max(...xs) - Math.min(...xs), 26), room.h / Math.max(Math.max(...ys) - Math.min(...ys), 18));
  const middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const near = interpolate(frame, [0, durationInFrames * 0.6], [0, 1], { extrapolateRight: "clamp", easing: Easing.inOut(Easing.cubic) });
  // Never quite still: a slow push continues after the move.
  const zoom = close * interpolate(near, [0, 1], [0.6, 0.97]) * (1 + (0.05 * frame) / durationInFrames);
  const centre = [width / 2, top + (height - safe.bottom - top) / 2];
  const at = ([x, y]: readonly [number, number], z = zoom) => [centre[0] + (x - middle[0]) * z, centre[1] + (y - middle[1]) * z] as const;
  const seen = spots.map((s) => at(s));
  // Sides are chosen for the final view and kept, so a label never jumps while the camera moves.
  const ends = spots.map((s, i) => { const [x, y] = at(s, close * 1.0185); return { x, y, w: scene.points[i].label.length * support * 0.54 + 44, h: support * 1.5 }; });
  const labels = placeLabels(ends, { x: safe.x, y: top, w: width - safe.x * 2, h: height - safe.bottom - top }).map((l, i) => ({ dx: l.x - ends[i].x, dy: l.y - ends[i].y, w: l.w, h: l.h }));
  return (
    <AbsoluteFill style={{ background: "#140d2b", fontFamily: FONT, color: CREAM }}>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <g transform={`translate(${at([0, 0]).join(" ")}) scale(${zoom})`}>
          {[-360, 0, 360].map((x) => (
            <path key={x} d={OUTLINE} transform={`translate(${x} 0)`} fill="#3d2b66" stroke="#7a5fb0" strokeWidth={1.6 / zoom} strokeLinejoin="round" />
          ))}
        </g>
        {scene.route
          ? seen.slice(1).map(([x, y], i) => {
              const [a, b] = seen[i];
              const drawn = interpolate(frame, [starts[i] + 6, Math.max(starts[i] + 14, starts[i + 1] + 4)], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) });
              const lift = Math.hypot(x - a, y - b) * 0.22;
              return <path key={i} d={`M${a} ${b}Q${(a + x) / 2} ${(b + y) / 2 - lift} ${x} ${y}`} pathLength={1} fill="none" stroke={AMBER} strokeWidth={7} strokeLinecap="round" strokeDasharray="1 1" strokeDashoffset={1 - drawn} opacity={drawn ? 1 : 0} />;
            })
          : null}
        {seen.map(([x, y], i) => {
          const pop = spring({ frame: frame - starts[i], fps, config: { damping: 13, mass: 0.7 } });
          const ring = Math.max(0, frame - starts[i]) % 45;
          return (
            <g key={i} opacity={Math.min(1, pop)}>
              <circle cx={x} cy={y} r={16 + ring * 1.5} fill="none" stroke={AMBER} strokeWidth={4} opacity={1 - ring / 45} />
              <circle cx={x} cy={y} r={16 * pop} fill={CREAM} stroke="#140d2b" strokeWidth={6} />
            </g>
          );
        })}
      </svg>
      {seen.map(([x, y], i) => {
        const pop = Math.min(1, spring({ frame: frame - starts[i], fps, config: { damping: 200 }, durationInFrames: 18 }));
        const { dx, dy, w, h } = labels[i];
        return (
          <div key={i} style={{ position: "absolute", left: x + dx, top: y + dy, width: w, height: h, scale: 0.8 + 0.2 * pop, transformOrigin: `${-dx}px ${-dy}px`, opacity: pop, background: "#140d2bd9", borderRadius: 14, fontSize: support, fontWeight: 650, lineHeight: `${h - 6}px`, textAlign: "center", whiteSpace: "nowrap" }}>
            {scene.points[i].label}
          </div>
        );
      })}
      <AbsoluteFill style={{ background: "linear-gradient(#140d2bf2, #140d2bb3 20%, transparent 42%)" }} />
      <Headline text={scene.headline} />
    </AbsoluteFill>
  );
};
