import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, Night, useProgress } from "../../kit";
import { arc, ramp } from "../../sky";
import { ease, line, mix, Text, useStage, type View } from "./parts";

/** The Sun's life in laps, twenty small orbits. 0: they fill one after another. 1: the last one closes. */
export const Laps: View = ({ scene }) => {
  const { frame, width, height, total, support, area, portrait, at } = useStage(scene, 6);
  const s = scene.stage;
  const p = useProgress();
  const cols = portrait ? 4 : 10;
  const rows = 20 / cols;
  const step = Math.min(area.w / cols, (area.h - 240) / rows);
  const r = step * 0.36;
  const done = s ? mix(19, 20, ease(ramp(frame, 0, 26))) : 19 * ease(ramp(frame, 2, total - 6));
  const left = area.x + (area.w - step * cols) / 2;
  return (
    <AbsoluteFill>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute", scale: `${0.97 + 0.025 * (s + p)}`, transformOrigin: "50% 42%" }}>
        {Array.from({ length: 20 }, (_, i) => {
          const c: [number, number] = [left + step * ((i % cols) + 0.5), area.y + 150 + step * (Math.floor(i / cols) + 0.5)];
          const turn = Math.min(1, Math.max(0, done - i));
          const now = arc(c, r, -Math.PI / 2, Math.max(0.0001, turn), 1).at(-1)!;
          return (
            <g key={i}>
              <circle cx={c[0]} cy={c[1]} r={r} fill="none" stroke={CREAM} strokeOpacity={0.18} strokeWidth={3} />
              {turn > 0 ? <path d={line(arc(c, r, -Math.PI / 2, turn, 60))} fill="none" stroke={AMBER} strokeWidth={6} strokeLinecap="round" /> : null}
              {turn > 0 && turn < 1 ? <circle cx={now[0]} cy={now[1]} r={10} fill={AMBER} /> : null}
              <circle cx={c[0]} cy={c[1]} r={4} fill={CREAM} opacity={0.5} />
            </g>
          );
        })}
        <Text x={width / 2} y={area.y + 90} size={support * 2.1} colour={AMBER} weight={780}>{`${s && done > 19.999 ? "About " : ""}${Math.floor(done + 0.001)} ${Math.floor(done + 0.001) === 1 ? "lap" : "laps"}`}</Text>
        {scene.note ? <Text x={width / 2} y={area.y + 150 + step * rows + 34} size={support * 0.95} shown={ramp(frame, at, at + 10)}>{scene.note}</Text> : null}
      </svg>
    </AbsoluteFill>
  );
};
