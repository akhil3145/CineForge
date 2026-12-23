import { useMemo } from "react";
import { AbsoluteFill, random } from "remotion";
import { AMBER, CREAM, EMBER } from "../../kit";
import { clamp, Deep, go, Label, LAND, mix, Svg, useShot, type View } from "./parts";

const HINDI = '"Tiro Devanagari Hindi"';
const SIZE = 470;

/** Points spread over the shape of a word, measured by drawing it. */
const spell = (word: string, n: number) => {
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [900, 700];
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.font = `${SIZE}px ${HINDI}`;
  c.textAlign = "center";
  c.fillText(word, 450, 470);
  const { data } = c.getImageData(0, 0, 900, 700);
  const on: [number, number][] = [];
  for (let y = 0; y < 700; y += 3) for (let x = 0; x < 900; x += 3) if (data[(y * 900 + x) * 4 + 3] > 128) on.push([x - 450, y - 470]);
  if (on.length < 500) throw new Error("the Hindi font did not load");
  return Array.from({ length: n }, (_, i) => on[Math.floor(random(`k${i}`) * on.length)]);
};

/** कल means both yesterday and tomorrow. It points back, then ahead, then turns into stars. */
export const Kal: View = ({ scene }) => {
  const { f, w, h, p, total, at, then } = useShot(scene);
  const [cx, cy] = [w / 2, h * 0.43];
  const dots = useMemo(() => (scene.stage === 2 ? spell("कल", 1500) : []), [scene.stage]);
  if (scene.stage === 2) {
    const loose = go(f, then - 12, total + 22, (t) => t * t * (3 - 2 * t));
    const solid = 1 - go(f, at, at + 14);
    return (
      <AbsoluteFill>
        <Deep drift={2 + p} glow={mix(0.8, 1.5, loose)} />
        <Svg w={w} h={h}>
          <text x={cx} y={cy + 20} fontSize={SIZE} fontFamily={HINDI} fill={CREAM} textAnchor="middle" opacity={solid}>कल</text>
          {dots.map(([x, y], i) => {
            const [a, b, c] = [random(`s${i}`), random(`t${i}`), random(`u${i}`)];
            const t = clamp(loose * 1.7 - 0.7 * c);
            const twinkle = 0.65 + 0.35 * Math.sin(f / 4 + a * 40);
            return <circle key={i} cx={mix(cx + x, a * w * 1.1 - 0.05 * w, t) + 2 * Math.sin(f / 9 + b * 20)} cy={mix(cy + 20 + y, b * h * 0.86, t)} r={mix(3.4, 1.6 + 4 * c ** 6, t)} fill={i % 5 ? CREAM : i % 2 ? AMBER : EMBER} opacity={(1 - solid) * twinkle * mix(0.95, 0.75, t)} />;
          })}
        </Svg>
      </AbsoluteFill>
    );
  }
  // First the word's outline; it points back on "beete" and fills on "kal". The next shot carries on and points ahead.
  const ahead = scene.stage === 1;
  const fill = ahead ? 1 : go(f, at - 5, at + 9, LAND);
  const back = ahead ? 1 : go(f, then - 5, then + 18);
  const next = ahead ? go(f, at - 6, at + 16) : 0;
  const dim = mix(1, 0.35, next);
  const lean = mix(-46 * back, 46, next);
  const run = (f % 36) / 36;
  const arrow = (side: number, t: number, colour: string, text: string, opacity: number) => {
    const [from, to] = [cx + side * 40, mix(cx + side * 40, cx + side * w * 0.38, t)];
    return (
      <g opacity={opacity} stroke={colour} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d={`M${from} ${cy + 160}H${to}M${to - side * 30} ${cy + 134}L${to} ${cy + 160}L${to - side * 30} ${cy + 186}`} />
        <circle cx={mix(from, to, run)} cy={cy + 160} r={13} fill={colour} stroke="none" opacity={1 - run} />
        <g stroke="none"><Label x={cx + side * w * 0.39} y={cy + 252} size={48} weight={620} anchor={side < 0 ? "start" : "end"} colour={colour} shown={t}>{text}</Label></g>
      </g>
    );
  };
  return (
    <AbsoluteFill>
      <Deep drift={(ahead ? 1 : 0) + p} tint={[0.3, 0.22, 0.5]} glow={0.9} />
      <Svg w={w} h={h}>
        <g transform={`translate(${cx} ${cy}) scale(${ahead ? mix(1.06, 1.1, p) : mix(0.96, 1.06, p)}) translate(${-cx} ${-cy})`}>
          <text x={cx + lean} y={cy + 20} fontSize={SIZE} fontFamily={HINDI} fill={CREAM} fillOpacity={fill} stroke={CREAM} strokeWidth={3} strokeOpacity={0.75 * (1 - fill)} textAnchor="middle" opacity={ahead ? 1 : go(f, 0, 12)}>कल</text>
          {back > 0 ? arrow(-1, back, EMBER, "beeta hua din", dim) : null}
          {next > 0 ? arrow(1, next, AMBER, "aane wala din", 1) : null}
        </g>
      </Svg>
    </AbsoluteFill>
  );
};
