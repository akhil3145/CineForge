import { AbsoluteFill, Img, staticFile } from "remotion";
import { AMBER, EMBER, FONT } from "../../kit";
import { go, LAND, mix, Source, Svg, useShot, type View } from "./parts";

/** Part of a real picture, as [left, top, width] in its own pixels, filling the frame. */
const Crop: React.FC<{ asset: string; size: [number, number]; from: [number, number, number]; w: number; h: number; opacity?: number; tone?: string }> = ({ asset, size, from: [x, y, width], w, opacity = 1, tone }) => {
  const k = w / width;
  return <Img src={staticFile(asset)} style={{ position: "absolute", left: -x * k, top: -y * k, width: size[0] * k, height: size[1] * k, maxWidth: "none", opacity, filter: tone }} />;
};
const Ring: React.FC<{ x: number; y: number; r: number; shown: number; colour?: string }> = ({ x, y, r, shown, colour = AMBER }) => (
  <g opacity={Math.min(1, shown * 1.6)} stroke={colour} fill="none" strokeLinecap="round">
    <circle cx={x} cy={y} r={r * mix(2.4, 1, shown)} strokeWidth={5} strokeDasharray={`${r * 1.1} ${r * 0.47}`} transform={`rotate(${45 + 60 * (1 - shown)} ${x} ${y})`} />
  </g>
);
const YEAR15: [number, number] = [1182, 678];
const YEAR14: [number, number] = [1176, 1169];

export const Photo: View = ({ scene }) => {
  const { f, w, h, total, at, then } = useShot(scene);
  const asset = scene.asset!;
  const note = scene.note ? <Source text={scene.note} shown={go(f, 4, 20, LAND)} /> : null;
  if (scene.stage === 0) {
    // The colour picture is 670 pixels square; the ring in it (at 234, 360) is the place they had worked out.
    const t = go(f, 0, total);
    const width = mix(372, 96, t);
    const [cx, cy] = [mix(330, 234, go(f, 0, total * 0.7)), mix(338, 360, go(f, 0, total * 0.7))];
    const left = Math.min(Math.max(cx - width / 2, 6), 674 - width);
    const top = Math.min(Math.max(cy - width * 0.86, 6), 672 - (width * h) / w);
    const k = w / width;
    return <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}><Crop asset={asset} size={YEAR15} from={[left, top, width]} w={w} h={h} /><Svg w={w} h={h}><Ring x={(234.5 - left) * k} y={(359.5 - top) * k} r={27 * k + 26} shown={go(f, at - 6, at + 14, LAND)} /></Svg>{note}</AbsoluteFill>;
  }
  if (scene.stage === 1) {
    // Starts on the whole cluster, dives to the galaxy, then the enlarged inset of the same place takes over.
    const dive = go(f, 0, at + 6);
    const width = mix(560, 78, dive);
    const [cx, cy] = [mix(500, 565, dive), mix(640, 670, dive)];
    const inset = go(f, at - 4, at + 10);
    const wide = mix(262, 214, go(f, at - 4, total));
    const [left, top] = [905 - wide / 2, 418];
    const edge = ((774 - top) * w) / wide; // where the enlarged picture ends; it fades out before that
    const k = w / wide;
    const points = [[919, 523], [811, 558], [992, 579], [902, 660]];
    return (
      <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>
        <Crop asset={asset} size={YEAR14} from={[cx - width / 2, cy - width * 0.8, width]} w={w} h={h} opacity={1 - inset} />
        <AbsoluteFill style={{ opacity: inset, maskImage: `linear-gradient(#000 ${edge - 420}px, transparent ${edge - 6}px)`, clipPath: `inset(${Math.max(0, (418 - top) * k)}px ${Math.max(0, w - (1091 - left) * k)}px ${Math.max(0, h - (774 - top) * k)}px ${Math.max(0, (735 - left) * k)}px)` }}><Crop asset={asset} size={YEAR14} from={[left, top, wide]} w={w} h={h} /></AbsoluteFill>
        <Svg w={w} h={h}>{points.map(([x, y], i) => <Ring key={x} x={(x - left) * k} y={(y - top) * k} r={46} shown={go(f, then + i * 5, then + i * 5 + 14, LAND)} />)}</Svg>
        {note}
      </AbsoluteFill>
    );
  }
  // The same patch six weeks apart, filling the frame. October first; on the word it becomes December, and October stays as a small round picture to compare.
  const t = go(f, 0, total);
  const width = mix(184, 128, t);
  const patch = (cy: number): [number, number, number] => [797 - width * 0.5, cy - ((width * h) / w) * mix(0.385, 0.42, t), width];
  const k = w / width;
  const found = f >= at;
  const cy = found ? 467.5 : 131.5;
  const from = patch(cy);
  const [rx, ry] = [(797 - from[0]) * k, (cy - from[1]) * k];
  const small = go(f, at + 6, at + 20, LAND);
  const hue = (colour: string) => <AbsoluteFill style={{ background: colour, mixBlendMode: "multiply" }} />;
  return (
    <AbsoluteFill style={{ background: "#05060d", overflow: "hidden" }}>
      <Crop asset={asset} size={YEAR15} from={from} w={w} h={h} tone="grayscale(1) contrast(1.15)" />
      {hue(found ? "#ffd9ae" : "#a9c6f5")}
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${rx}px ${ry}px, transparent 26%, rgba(5,6,13,.9) 62%, #05060d 74%)` }} />
      <Svg w={w} h={h}>
        {found ? [0, 1, 2].map((i) => <circle key={i} cx={rx} cy={ry} r={29 * k + go(f, at + i * 6, at + 30 + i * 6, LAND) * 380} fill="none" stroke={AMBER} strokeWidth={6} opacity={0.6 * (1 - go(f, at + i * 6, at + 30 + i * 6))} />) : null}
        <Ring x={rx} y={ry} r={29 * k + 16} shown={found ? 1 : go(f, 2, 14, LAND)} colour={found ? AMBER : EMBER} />
        {found ? [0, 90, 180, 270].map((turn) => <line key={turn} x1={rx + mix(150, 44, small)} x2={rx + mix(240, 104, small)} y1={ry} y2={ry} transform={`rotate(${turn + 45} ${rx} ${ry})`} stroke={AMBER} strokeWidth={6} strokeLinecap="round" opacity={small} />) : null}
      </Svg>
      <div style={{ position: "absolute", right: 84, top: 236, opacity: small, scale: String(mix(1.5, 1, small)), transformOrigin: "100% 0", textAlign: "center", fontFamily: FONT, fontSize: 30, fontWeight: 560, color: EMBER }}>
        <div style={{ position: "relative", width: 250, height: 250, borderRadius: 125, overflow: "hidden", border: `4px solid ${EMBER}` }}><Crop asset={asset} size={YEAR15} from={[797 - 36, 131.5 - 36, 72]} w={250} h={250} tone="grayscale(1) contrast(1.15)" />{hue("#a9c6f5")}</div>
        <div style={{ marginTop: 12, background: "rgba(5,6,13,.8)", padding: "4px 14px 6px" }}>30 October</div>
      </div>
      <AbsoluteFill style={{ background: "#fff3df", opacity: found ? 0.95 * Math.exp(-(f - at) / 5) : 0 }} />
      <Source text={found ? scene.note! : "30 October 2015"} shown={found ? 1 : go(f, 0, 8)} />
    </AbsoluteFill>
  );
};
