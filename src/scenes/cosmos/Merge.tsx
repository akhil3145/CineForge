import { AbsoluteFill } from "remotion";
import { AMBER } from "../../kit";
import { Deep, Glint, go, mix, Svg, useShot, type View } from "./parts";

/** Four lights spiral into each other and are one. */
export const Merge: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene);
  const [cx, cy] = [w / 2, h * 0.41];
  const near = go(f, at - 16, at + 3);
  const flash = f >= at + 2 ? Math.exp(-(f - at - 2) / 12) : 0;
  return (
    <AbsoluteFill>
      <Deep drift={p * 0.8} tint={[0.5, 0.26, 0.1]} glow={0.7 + near} />
      <Svg w={w} h={h}>
        {[0, 1, 2, 3].map((i) => {
          const a = Math.PI * (i / 2 + 0.2) + 0.35 * p + near * 2.6;
          const r = w * mix(0.29, 0, near) * (1 + 0.03 * Math.sin(f / 9 + i));
          const trail = near > 0 && near < 1 ? Array.from({ length: 9 }, (_, k) => { const n = Math.max(0, near - k * 0.03); const b = Math.PI * (i / 2 + 0.2) + 0.35 * p + n * 2.6; return [cx + w * mix(0.29, 0, n) * Math.cos(b), cy + w * mix(0.29, 0, n) * Math.sin(b)]; }) : [];
          return <g key={i}>{trail.map(([x, y], k) => <circle key={k} cx={x} cy={y} r={12 - k} fill={AMBER} opacity={0.4 - k * 0.04} />)}<Glint x={cx + r * Math.cos(a)} y={cy + r * Math.sin(a)} r={mix(15, 20, near)} shown={go(f, i * 3, i * 3 + 8) * (1 - go(f, at + 3, at + 6))} /></g>;
        })}
        {[0, 1].map((i) => <circle key={i} cx={cx} cy={cy} r={go(f, at + 2 + i * 5, at + 40 + i * 5) * w * 0.52} fill="none" stroke={AMBER} strokeWidth={4} opacity={0.55 * (1 - go(f, at + 2 + i * 5, at + 40 + i * 5))} />)}
        <Glint x={cx} y={cy} r={34 + 40 * flash + 2 * Math.sin(f / 5)} shown={go(f, at, at + 4)} rays={1.1} />
      </Svg>
    </AbsoluteFill>
  );
};
