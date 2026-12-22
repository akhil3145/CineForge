import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER, INK, Night, tint, useProgress } from "../../kit";
import { arc, clockAngle, DINOSAURS, ramp } from "../../sky";
import { ease, line, Text, useStage, type View } from "./parts";

/** The lap we are finishing, as a clock of 230 million years. 0: the dinosaurs' share. 1: what came after, and us. */
export const Clock: View = ({ scene }) => {
  const { frame, width, height, total, support, area, cx, cy, at, then } = useStage(scene, 10, 40);
  const s = scene.stage;
  const p = useProgress();
  const R = Math.min(area.w, area.h) * 0.4;
  const c: [number, number] = [cx, cy];
  const from = -Math.PI / 2;
  const [first, last] = [clockAngle(DINOSAURS.first), clockAngle(DINOSAURS.last)];
  const reign = s ? 1 : ease(ramp(frame, 4, Math.min(total - 24, 84)));
  const after = s ? ease(ramp(frame, 2, Math.max(30, then - 4))) : 0;
  const sweep = (a: number, b: number) => line(arc(c, R, from + a * 2 * Math.PI, b - a, 240));
  const us = ramp(frame, then, then + 8);
  const hand = first + (last - first) * reign + (1 - last) * after;
  const tip = arc(c, R, from, Math.max(0.0001, hand), 1).at(-1)!;
  return (
    <AbsoluteFill>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute", scale: `${0.98 + 0.02 * p}` }}>
        <circle cx={cx} cy={cy} r={R} fill="none" stroke={CREAM} strokeOpacity={0.15} strokeWidth={34} />
        <path d={sweep(first, first + (last - first) * reign)} fill="none" stroke={AMBER} strokeWidth={34} />
        {after > 0 ? <path d={sweep(last, last + (1 - last) * after)} fill="none" stroke={EMBER} strokeWidth={34} strokeOpacity={0.75} /> : null}
        <line x1={cx} y1={cy - R - 34} x2={cx} y2={cy - R + 34} stroke={CREAM} strokeWidth={3} opacity={0.7} />
        <circle cx={tip[0]} cy={tip[1]} r={24} fill={s ? EMBER : AMBER} stroke={INK} strokeWidth={5} opacity={1 - us} />
        <Text x={cx} y={cy - 14} size={support * 1.25} colour={s ? CREAM : AMBER} shown={s ? 1 : ramp(frame, at - 8, at + 4)}>{s ? "Everything since" : "Dinosaurs"}</Text>
        <Text x={cx} y={cy + 52} size={support * 0.78} colour={tint(CREAM, 0.85)}>{s ? "66 million years ago to now" : `${Math.round(DINOSAURS.first - (DINOSAURS.first - DINOSAURS.last) * reign)} million years ago`}</Text>
        {s ? (
          <g opacity={us}>
            {/* Our species: about 300,000 years, half a degree of the ring, drawn at its true width. */}
            <path d={sweep(clockAngle(0.3), 1)} fill="none" stroke="#fff" strokeWidth={60} />
            <path d={`M${cx - 3} ${cy - R - 40} C${cx - 10} ${cy - R - 84} ${cx + 10} ${cy - R - 92} ${cx + 46} ${cy - R - 96}`} fill="none" stroke={CREAM} strokeWidth={3} />
            <Text x={cx + 58} y={cy - R - 82} size={support} anchor="start">Us</Text>
          </g>
        ) : null}
      </svg>
    </AbsoluteFill>
  );
};
