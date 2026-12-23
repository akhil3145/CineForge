import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER } from "../../kit";
import { along, clamp, Deep, Glint, go, Label, LAND, line, mix, seeded, Svg, useShot, type View } from "./parts";

const CLUSTER = seeded("paths", 34);
// How far each way round swings out, and in which direction. The last is the longest.
const WAYS = [[0.3, 0.3], [0.36, 2.0], [0.33, 3.5], [0.4, 5.0], [0.5, 0.1]];

/** One star far above, us below, a crowd of galaxies between: light sets out once and comes by five roads. */
export const Paths: View = ({ scene }) => {
  const { f, w, h, p, total, at, then } = useShot(scene);
  const last = scene.stage === 1;
  const turn = (last ? 0.62 : 0) + 0.6 * p;
  const [top, bottom] = [h * 0.15, h * 0.64];
  const see = (x: number, y: number, z: number) => {
    const [a, b] = [x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)];
    const k = 1 / (1 + b * 0.35);
    return [w / 2 + a * w * 0.78 * k, mix(top, bottom, y) + b * 46 * k, k];
  };
  const ways = WAYS.map(([r, a]) => Array.from({ length: 70 }, (_, i) => { const u = i / 69; const out = r * Math.sin(Math.PI * u) ** 0.85 * (1 - 0.12 * Math.cos(2 * Math.PI * u)); return see(out * Math.cos(a), u, out * Math.sin(a)); }));
  const open = (i: number) => (last ? 1 : i === 0 ? go(f, at - 6, at + 20) : go(f, then - 6 + i * 4, then + 18 + i * 4));
  // On the way: the first four land early in the second shot's past; the fifth is still coming when it ends.
  const fifth = mix(0.5, 0.86, go(f, 0, total + 20, (t) => t));
  return (
    <AbsoluteFill>
      <Deep drift={(last ? 1 : 0) + p} glow={0.9} />
      <Svg w={w} h={h}>
        {ways.map((way, i) => {
          const live = !last || i === 4;
          return (
            <g key={i} opacity={live ? 1 : 0.3}>
              <path d={line(way.slice(0, Math.max(2, Math.ceil(open(i) * 70))))} fill="none" stroke={i === 4 ? AMBER : EMBER} strokeWidth={live && last ? 5 : 3.5} strokeDasharray={last && i === 4 ? "2 15" : undefined} strokeLinecap="round" opacity={open(i) > 0 ? 0.75 : 0} />
              {last && i === 4 ? <path d={line(way.slice(0, Math.floor(fifth * 70)))} fill="none" stroke={AMBER} strokeWidth={7} strokeLinecap="round" /> : null}
            </g>
          );
        })}
        {CLUSTER.map(([a, b, c, d], i) => {
          const r = 0.2 * Math.sqrt(a);
          const [x, y, k] = see(r * Math.cos(6.28 * b), 0.5 + 0.2 * (c - 0.5), r * Math.sin(6.28 * b));
          return <Glint key={i} x={x} y={y} r={(4 + 9 * d * d) * k} shown={last ? 0.8 : go(f, i * 0.5, 14 + i * 0.5)} colour="#ffcf94" rays={0} />;
        })}
        {last ? null : ways.map((way, i) => { const u = clamp((f - at + (i ? 8 : 0)) / (52 + i * 5) - i * 0.03) * open(i); const [x, y] = along(way, u); return <Glint key={i} x={x} y={y} r={11} shown={u > 0.01 && u < 0.995 ? 1 : 0} rays={0.6} />; })}
        {last ? [0, 1, 2, 3].map((i) => <circle key={i} cx={w / 2 - 78 + i * 52} cy={bottom + 118} r={12} fill={EMBER} opacity={go(f, 2 + i * 3, 12 + i * 3)} />) : null}
        {last ? <circle cx={w / 2 + 130} cy={bottom + 118} r={12 + 2 * Math.sin(f / 4)} fill="none" stroke={AMBER} strokeWidth={4} opacity={go(f, 16, 26)} /> : null}
        {last ? (() => { const [x, y] = along(ways[4], fifth); return <><circle cx={x} cy={y} r={30 + ((f * 2.2) % 60)} fill="none" stroke={AMBER} strokeWidth={3} opacity={0.6 * (1 - ((f * 2.2) % 60) / 60)} /><Glint x={x} y={y} r={mix(13, 20, go(f, then - 4, then + 10, LAND))} /></>; })() : null}
        <Glint x={w / 2} y={top} r={24 + 2 * Math.sin(f / 6)} rays={0.9} />
        <circle cx={w / 2} cy={bottom} r={40} fill="#17396e" /><path d={`M${w / 2 - 40} ${bottom}a40 40 0 0 1 80 0a40 22 0 0 0 -80 0`} fill="#5fa2f5" opacity={0.9} /><circle cx={w / 2} cy={bottom} r={47} fill="none" stroke={EMBER} strokeWidth={4} opacity={0.45} />
        <Label x={w / 2 + 74} y={top + 12} size={36} anchor="start" shown={go(f, 4, 20)}>taara</Label>
        <Label x={w / 2 + 74} y={bottom + 12} size={36} anchor="start" shown={go(f, 8, 24)} colour={CREAM}>hum</Label>
      </Svg>
    </AbsoluteFill>
  );
};
