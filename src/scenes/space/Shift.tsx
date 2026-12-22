import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER, Night, useProgress } from "../../kit";
import { dipole, ramp } from "../../sky";
import { ease, FIELD, mix, Plate, useStage, type View } from "./parts";

/** Far galaxies all over the sky, each nudged toward the point we fall toward. 0: the whole pattern. 1: closer, one nudge seen whole. */
export const Shift: View = ({ scene }) => {
  const { frame, width, height, total, support, area, at } = useStage(scene, 14);
  const s = scene.stage;
  const p = useProgress();
  const apex = [width * 0.5, height * 0.33];
  const zoom = s ? mix(1.9, 2.15, p) : mix(1.06, 1, p);
  const go = s ? 1 : ease(ramp(frame, at, at + 40));
  return (
    <AbsoluteFill>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <g transform={`translate(${width / 2} ${height * 0.42}) scale(${zoom}) translate(${-width * (s ? 0.3 : 0.5)} ${-height * (s ? 0.3 : 0.42)})`}>
          {FIELD.map((g, i) => {
            const from = [g.x * width, g.y * height];
            const [dx, dy] = dipole(from as [number, number], apex as [number, number], height * 0.75, 62);
            const back = s ? (0.5 + 0.5 * Math.sin((frame / total) * Math.PI - Math.PI / 2)) : go;
            const [x, y] = [from[0] + dx * back, from[1] + dy * back];
            return (
              <g key={i}>
                <line x1={from[0]} y1={from[1]} x2={x} y2={y} stroke={AMBER} strokeWidth={2.4} strokeOpacity={0.8} />
                <circle cx={from[0]} cy={from[1]} r={g.r + 1.5} fill="none" stroke={CREAM} strokeOpacity={0.35 * back} strokeWidth={1.2} />
                <ellipse cx={x} cy={y} rx={g.r * 1.7} ry={g.r * 1.7 * g.e} transform={`rotate(${g.t} ${x} ${y})`} fill={i % 3 ? CREAM : EMBER} opacity={0.92} />
              </g>
            );
          })}
        </g>
        {scene.note ? <Plate x={width / 2} y={area.y + area.h - 16} size={support * 0.9} shown={s ? 1 : go}>{scene.note}</Plate> : null}
      </svg>
    </AbsoluteFill>
  );
};
