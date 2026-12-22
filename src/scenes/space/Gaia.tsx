import { AbsoluteFill } from "remotion";
import { useProgress } from "../../kit";
import { ramp } from "../../sky";
import { Stars, Text, useStage, type View } from "./parts";

/** The Gaia spacecraft: a flat round sunshield ten metres across, with the telescope's drum on it. It turns slowly as it scans. */
export const Gaia: View = ({ scene }) => {
  const { frame, width, height, support, area, cx, cy } = useStage(scene);
  const p = useProgress();
  const turn = frame / 42;
  const [a, b] = [330, 104]; // the shield's two half-widths, seen from a little above
  const rim = (t: number, k = 1) => [a * k * Math.cos(t), b * k * Math.sin(t)];
  return (
    <AbsoluteFill style={{ background: "#03050b" }}>
      <svg width={width} height={height}>
        <defs>
          <linearGradient id="foil" x1="0" x2="1"><stop offset="0" stopColor="#5b616e" /><stop offset="0.45" stopColor="#e6e2d6" /><stop offset="1" stopColor="#3b404c" /></linearGradient>
          <linearGradient id="shield" x1="0" x2="1" y2="0.4"><stop offset="0" stopColor="#c08a3c" /><stop offset="0.5" stopColor="#f0c477" /><stop offset="1" stopColor="#6d4a1e" /></linearGradient>
        </defs>
        <Stars gone={0.2 + 0.035 * p} streak={0} width={width} height={height} />
        <g transform={`translate(${cx} ${cy + 30 - 14 * p}) rotate(-13) scale(${0.98 + 0.1 * p})`}>
          <ellipse cx={0} cy={15} rx={a} ry={b} fill="#1c212e" />
          <ellipse cx={0} cy={0} rx={a} ry={b} fill="url(#shield)" />
          {Array.from({ length: 12 }, (_, i) => {
            const [x, y] = rim(turn + (i * Math.PI) / 6);
            return <line key={i} x1={0} y1={0} x2={x} y2={y} stroke="#3a2a12" strokeOpacity={0.55} strokeWidth={2.5} />;
          })}
          <path d="M-128 -4 V-176 A128 40 0 0 1 128 -176 V-4 A128 40 0 0 1 -128 -4 Z" fill="url(#foil)" />
          <ellipse cx={0} cy={-176} rx={128} ry={40} fill="#d9d4c6" stroke="#6b6f7a" strokeWidth={2} />
          {/* Its two telescopes look out through openings in the drum. */}
          {[0, 1.86].map((o) => {
            const t = turn + o;
            const front = Math.sin(t);
            return front > -0.1 ? <rect key={o} x={128 * Math.cos(t) - 34 * Math.abs(front)} y={-130 + 40 * front} width={68 * Math.abs(front)} height={56} rx={5} fill="#0a0e18" stroke="#8d8a80" strokeWidth={2.5} /> : null;
          })}
        </g>
        {scene.note ? <Text x={cx} y={area.y + area.h - 40} size={support} shown={ramp(frame, 8, 18)}>{scene.note}</Text> : null}
      </svg>
    </AbsoluteFill>
  );
};
