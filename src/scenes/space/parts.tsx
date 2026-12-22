import { Easing, random, useCurrentFrame, useVideoConfig } from "remotion";
import { CREAM, cue, FONT, INK, useDrawingArea, useLayout } from "../../kit";
import type { SceneOf } from "../../storyboard";

export type View = React.FC<{ scene: SceneOf<"space"> }>;
export const line = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
export const ease = Easing.inOut(Easing.cubic);
export const out = Easing.out(Easing.cubic);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** What most drawings need: the frame, the space they may use, and when their two moments come. */
export const useStage = (scene: SceneOf<"space">, first = 10, second = 40) => {
  const frame = useCurrentFrame();
  const { fps, width, height, durationInFrames: total } = useVideoConfig();
  const { support, portrait } = useLayout();
  const area = useDrawingArea(scene.headline);
  const at = cue(scene.words, scene.at, fps, first);
  return { frame, fps, width, height, total, support, portrait, area, cx: area.x + area.w / 2, cy: area.y + area.h / 2, at, then: cue(scene.words, scene.then, fps, second) };
};

export const Text: React.FC<{ x: number; y: number; size: number; shown?: number; colour?: string; weight?: number; anchor?: "start" | "middle" | "end"; children: React.ReactNode }> = ({ x, y, size, shown = 1, colour = CREAM, weight = 650, anchor = "middle", children }) => (
  <text x={x} y={y} fontSize={size} fontWeight={weight} fill={colour} opacity={shown} textAnchor={anchor} fontFamily={FONT} stroke={INK} strokeWidth={size * 0.16} strokeLinejoin="round" paintOrder="stroke" style={{ fontVariantNumeric: "tabular-nums" }}>{children}</text>
);

const STARS = Array.from({ length: 260 }, (_, i) => ({ x: random(`x${i}`), y: random(`y${i}`), z: 0.25 + 0.75 * random(`z${i}`) ** 2, o: 0.3 + 0.7 * random(`o${i}`) }));

/** Stars sliding past, down and to the left. `gone` is how far, in frame heights; `streak` how long each trail is. */
export const Stars: React.FC<{ gone: number; streak: number; width: number; height: number }> = ({ gone, streak, width, height }) => (
  <g stroke={CREAM} strokeLinecap="round">
    {STARS.map((s, i) => {
      const y = ((s.y + gone * s.z) % 1) * (height + 200) - 100;
      const x = (((s.x - gone * s.z * 0.35) % 1) + 1) % 1 * (width + 200) - 100;
      const l = streak * s.z;
      return <line key={i} x1={x} y1={y} x2={x + l * 0.35 + 0.01} y2={y - l} strokeWidth={1.2 + 2.6 * s.z} opacity={s.o * (0.35 + 0.65 * s.z)} />;
    })}
  </g>
);

/** Far galaxies, scattered over the sky. */
export const FIELD = Array.from({ length: 230 }, (_, i) => ({ x: random(`fx${i}`), y: random(`fy${i}`), r: 2 + 4 * random(`fr${i}`), t: 180 * random(`ft${i}`), e: 0.35 + 0.6 * random(`fe${i}`) }));

/** Text on a dark plate, like the captions', for labels that sit among dots or stars. */
export const Plate: typeof Text = (props) => {
  const { x, y, size, shown = 1, children } = props;
  const w = String(children).length * size * 0.56 + size * 1.1; // shortcut: width guessed from the letter count, measure it if a label ever outgrows its plate
  return (
    <g>
      <rect x={x - w / 2} y={y - size * 1.12} width={w} height={size * 1.6} rx={size * 0.3} fill={INK} opacity={0.9 * shown} />
      <Text {...props} />
    </g>
  );
};
