import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, Night, useProgress } from "../../kit";
import { ramp, sunflower } from "../../sky";
import { ease, mix, out, Plate, Text, useStage, type View } from "./parts";

const CROWD = 25_000;
const crowd = sunflower(CROWD).slice(1);
const crowdPath = (from: number, to: number) => crowd.slice(from, to).map(([x, y]) => `M${x.toFixed(4)} ${y.toFixed(4)}h0`).join("");
const NEAR = crowdPath(0, 900);
const ALL = crowdPath(0, CROWD);

/**
 * The central black hole beside everything that holds us, as equal dots: 1 against 25,000.
 * 0: the black hole shrinks to one dot. 1: it is named, and others begin to show. 2: the camera pulls back over all of them.
 */
export const Dots: View = ({ scene }) => {
  const { frame, width, height, total, support, area, cx, cy, at } = useStage(scene, 12);
  const s = scene.stage;
  const R = Math.min(area.w, area.h) / 2;
  const zoom = s === 0 ? 90 : s === 1 ? 90 * (16 / 90) ** ease(ramp(frame, 22, total)) : 16 * (1 / 16) ** ease(ramp(frame, 0, total - 26));
  const p = useProgress();
  // Never wider than 0.3 of the space between two dots, so they stay dots all the way out.
  const size = Math.min(1.6 * zoom, mix(1.5, 17, ramp(Math.log(zoom), 0, Math.log(90)))); // dots shrink more slowly than the distances, or nothing would be left of them
  const mark = ramp(frame, at, at + 10);
  const bright = s === 2 ? 1 : 0;
  return (
    <AbsoluteFill>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <g transform={`translate(${cx} ${cy}) scale(${R * zoom})`} stroke={CREAM} strokeLinecap="round" strokeWidth={(2 * size) / (R * zoom)} opacity={s === 0 ? 0 : s === 1 ? 0.6 * ramp(frame, 26, 60) : mix(0.6, 0.85, ramp(frame, 0, 30))}>
          <path d={s === 2 ? ALL : NEAR} />
        </g>
        <circle cx={cx} cy={cy} r={s === 0 ? 19.6 * (330 / 19.6) ** (1 - out(p)) : Math.max(size * 1.15, 3.4)} fill={AMBER} />
        <circle cx={cx} cy={cy} r={mix(60, 26, bright * ramp(frame, 0, total - 26))} fill="none" stroke={AMBER} strokeWidth={3} opacity={s === 0 ? 0 : 0.9} />
        {s === 1 && scene.note ? <Plate x={cx} y={cy + 130} size={support} shown={mark * (1 - ramp(frame, total - 10, total))} colour={AMBER}>{scene.note}</Plate> : null}
        {s === 2 && scene.note ? <Text x={cx} y={area.y + 14} size={support} shown={mark}>{scene.note}</Text> : null}
      </svg>
    </AbsoluteFill>
  );
};
