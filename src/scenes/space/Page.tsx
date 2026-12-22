import { AbsoluteFill, Easing } from "remotion";
import { FONT, useProgress } from "../../kit";
import { ramp } from "../../sky";
import { ease, mix, Stars, useStage, type View } from "./parts";

/** 0: the school diagram is inked in. 1: it is a sheet, bolted down. 2: the bolts hold it to nothing; stars stream past. */
export const Page: View = ({ scene }) => {
  const { frame, width, height, total, cx, cy, at, fps } = useStage(scene, 20);
  const PAPER = "#ece3cc";
  const PEN = "#2b2a33";
  const s = scene.stage;
  const [w, h] = [860, 1240];
  const p = useProgress();
  const fill = Math.max(width / w, height / h) * 1.42;
  const small = Math.min(1, (height * 0.6) / h) * 0.86;
  const scale = s === 0 ? mix(fill, fill * 0.95, p) : s === 1 ? mix(fill * 0.95, small, ease(ramp(frame, 8, Math.min(70, total - 20)))) : small * (1 - 0.03 * p);
  const go = s === 2 ? Easing.in(Easing.quad)(ramp(frame, at - 10, at + 30)) : 0;
  const moved = s === 2 ? Math.max(0, frame - at + 10) ** 1.35 / 260 : 0;
  const R = 228;
  const turning = s === 0 ? 0 : s === 1 ? 130 * p : 130 + frame; // carries on from one shot to the next
  return (
    <AbsoluteFill style={{ background: "#03050b" }}>
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <g opacity={s === 2 ? 1 : 0.55 * ramp(scale, fill * 0.7, small)}>
          <Stars gone={moved} streak={go * 150} width={width} height={height} />
        </g>
        <g transform={`translate(${cx + (s === 2 ? 7 * go * Math.sin(frame / 3.1) * 0.5 : 0)} ${cy}) rotate(${s === 0 ? -1.2 : -1.2 - 1.6 * (s === 1 ? p : 1)}) scale(${scale})`}>
          <rect x={-w / 2 + 14} y={-h / 2 + 20} width={w} height={h} fill="#000" opacity={0.5} />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} fill={PAPER} />
          {Array.from({ length: 24 }, (_, i) => <line key={i} x1={-w / 2} x2={w / 2} y1={-h / 2 + 52 * (i + 0.5)} y2={-h / 2 + 52 * (i + 0.5)} stroke="#7fa0b8" strokeOpacity={0.16} strokeWidth={1.5} />)}
          <text x={0} y={-R - 38} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={36} fill={PEN} opacity={s ? 1 : ramp(frame, 6, 20)}>The Solar System</text>
          {Array.from({ length: 6 }, (_, k) => {
            const r = R * (0.27 + (0.73 * k) / 5);
            const drawn = s ? 1 : ease(ramp(frame, 14 + 11 * k, 44 + 11 * k));
            const a = 1.1 + 2.2 * k - ((s ? turning : 0) / fps) * (1.5 / (k + 1) ** 1.2);
            return (
              <g key={k}>
                <circle r={r} fill="none" stroke={PEN} strokeWidth={2.6} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - drawn} transform={`rotate(${k * 50})`} />
                <circle cx={r * Math.cos(a)} cy={r * Math.sin(a)} r={[8, 12, 13, 10, 24, 20][k]} fill={k === 2 ? "#3f7fae" : PAPER} stroke={PEN} strokeWidth={2.6} opacity={s ? 1 : ramp(frame, 36 + 11 * k, 44 + 11 * k)} />
              </g>
            );
          })}
          <circle r={40} fill="#e8a53a" stroke={PEN} strokeWidth={2.6} opacity={s ? 1 : ramp(frame, 2, 12)} />
          <text y={9} textAnchor="middle" fontFamily={FONT} fontWeight={700} fontSize={26} fill={PEN} opacity={s ? 1 : ramp(frame, 6, 16)}>Sun</text>
          {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => (
            <g key={`${x}${y}`} transform={`translate(${x * (w / 2 - 52)} ${y * (h / 2 - 52)})`}>
              <circle cx={3} cy={5} r={27} fill="#000" opacity={0.3} />
              <circle r={26} fill="#8d929c" stroke="#4a4e57" strokeWidth={3} />
              <path d="M-15 0 L-7.5 -13 H7.5 L15 0 L7.5 13 H-7.5 Z" fill="#b9bec8" stroke="#4a4e57" strokeWidth={2.5} />
            </g>
          ))}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
