import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, Night, tint, useProgress } from "../../kit";
import { orbitBend, ramp } from "../../sky";
import { ease, line, mix, out, Text, useStage, type View } from "./parts";

/**
 * Our orbit, closer and closer. 0: the camera goes in until the curve looks straight. 1: a year of it, end to end.
 * 2: a true straight line beside it, and a lens over the far end. 3: in the lens, the gap.
 */
export const Curve: View = ({ scene }) => {
  const { frame, width, height, total, support, area, cx, at } = useStage(scene, 12);
  const s = scene.stage;
  const p = useProgress();
  const [top, bottom] = [area.y + 60, area.y + area.h - 20];
  const mid = (top + bottom) / 2;
  if (s === 0) {
    const z = ease(ramp(frame, 0, total - 14));
    const R = 330 * (90_000 / 330) ** z;
    const x0 = mix(cx + 330, cx, z);
    const pts = Array.from({ length: 241 }, (_, i) => {
      const a = -Math.PI + (2 * Math.PI * i) / 240;
      return [x0 - R + R * Math.cos(a), mid + R * Math.sin(a)];
    });
    const near = Array.from({ length: 121 }, (_, i) => {
      const y = -height + (2 * height * i) / 120;
      return [x0 - R + Math.sqrt(Math.max(0, R * R - y * y)), mid + y];
    });
    return (
      <AbsoluteFill>
        <Night />
        <svg width={width} height={height} style={{ position: "absolute" }}>
          <circle cx={x0 - R} cy={mid} r={9} fill={CREAM} opacity={1 - ramp(z, 0.1, 0.3)} />
          <path d={line(R < 1400 ? pts : near)} fill="none" stroke={AMBER} strokeWidth={5} />
          <circle cx={x0} cy={mid} r={15} fill={AMBER} />
        </svg>
      </AbsoluteFill>
    );
  }
  const camera = 1 + 0.027 * (s - 1 + p);
  const drawn = s === 1 ? ease(ramp(frame, 4, total - 12)) : 1;
  const lens = s === 3 ? 1 : s === 2 ? ease(ramp(frame, at, at + 28)) : 0;
  const open = s === 3 ? out(ramp(frame, 4, 34)) : 0;
  const r = mix(0, area.w * 0.44, lens);
  const [lx, ly] = [cx, mix(top, mid - 60, lens)];
  const gap = area.w * 0.4 * open;
  // Inside the lens: a straight line, and our path leaving it as the square of the time, as it really does.
  const bent = Array.from({ length: 61 }, (_, i) => [lx + gap / 2 - gap * orbitBend(i / 60), ly + r - (2 * r * i) / 60]);
  const show = ramp(frame, at, at + 10);
  const tipX = lx + gap / 2 - gap * orbitBend(0.88) + 10; // on our path, where the arrow is drawn
  return (
    <AbsoluteFill>
      <Night />
      <svg width={width} height={height} style={{ position: "absolute", scale: `${camera}`, transformOrigin: `${cx}px ${mid}px` }}>
        <defs><clipPath id="lens"><circle cx={lx} cy={ly} r={Math.max(0.1, r)} /></clipPath></defs>
        {s > 1 ? <line x1={cx + 5} x2={cx + 5} y1={bottom} y2={top - 60} stroke={CREAM} strokeWidth={2.5} strokeDasharray="12 12" opacity={s === 2 ? ramp(frame, 2, 16) : 1} /> : null}
        <line x1={cx} x2={cx} y1={bottom} y2={mix(bottom, top, drawn)} stroke={AMBER} strokeWidth={5} strokeLinecap="round" />
        <path d={`M${cx - 22} ${bottom} H${cx + 22}`} stroke={CREAM} strokeWidth={3} />
        <circle cx={cx} cy={mix(bottom, top, drawn)} r={14} fill={AMBER} opacity={1 - lens} />
        {s === 1 ? <Text x={cx + 50} y={bottom - 6} size={support * 0.8} anchor="start" colour={tint(CREAM, 0.8)}>today</Text> : null}
        {s === 1 ? <Text x={cx + 50} y={top + 16} size={support * 0.8} anchor="start" shown={ramp(drawn, 0.9, 1)} colour={tint(CREAM, 0.8)}>one year on</Text> : null}
        {s === 1 && scene.note ? <Text x={cx + 50} y={mid} size={support * 1.15} anchor="start" shown={show} colour={AMBER}>{scene.note}</Text> : null}
        {lens > 0 ? (
          <g>
            <circle cx={lx} cy={ly} r={r} fill="#060a14" stroke={CREAM} strokeWidth={5} />
            <g clipPath="url(#lens)">
              <line x1={lx + gap / 2 + 4 * (1 - open)} x2={lx + gap / 2 + 4 * (1 - open)} y1={ly + r} y2={ly - r} stroke={CREAM} strokeWidth={4} strokeDasharray="16 14" />
              <path d={line(bent)} fill="none" stroke={AMBER} strokeWidth={8} />
            </g>
            {open > 0.6 ? (
              <g opacity={ramp(open, 0.6, 1)}>
                <path d={`M${tipX} ${ly - r * 0.76} H${lx + gap / 2 - 10}`} stroke={CREAM} strokeWidth={3} />
                <path d={`M${tipX + 14} ${ly - r * 0.76 - 10} l-14 10 l14 10 M${lx + gap / 2 - 24} ${ly - r * 0.76 - 10} l14 10 l-14 10`} fill="none" stroke={CREAM} strokeWidth={3} />
              </g>
            ) : null}
          </g>
        ) : null}
        {s === 3 && scene.note ? <Text x={lx - r * 0.3} y={ly + r * 0.36} size={support * 2.1} shown={show} colour={AMBER} weight={780}>{scene.note}</Text> : null}
        {s === 3 ? <Text x={lx - r * 0.3} y={ly + r * 0.36 + 56} size={support * 0.7} shown={show} colour={tint(CREAM, 0.8)}>gap enlarged</Text> : null}
      </svg>
    </AbsoluteFill>
  );
};
