import { AbsoluteFill, Img, staticFile } from "remotion";
import { AMBER } from "../../kit";
import { go, Label, LAND, mix, Slate, Source, Svg, useShot, type View } from "./parts";

const PAGE = [1280, 1904];
// Where the page of 1859 names him and his subject, in its own pixels: x, y of the line's middle, width.
const MARKS = [[852, 1014, 184], [386, 1142, 644], [86, 1184, 556]];

/** Real papers, named as real. 0: his portrait. 1: the printed page of 1859, turned to chalk, with his line about the primes lit. */
export const Archive: View = ({ scene }) => {
  const { f, w, h, p, at } = useShot(scene, 6);
  if (scene.stage === 0) {
    const come = go(f, 0, 12, LAND);
    return (
      <AbsoluteFill>
        <Slate />
        <div style={{ position: "absolute", left: w / 2 - 385, top: h * 0.145, width: 770, height: 850, overflow: "hidden", borderRadius: 10, opacity: come, transform: `translateY(${(1 - come) * 50}px) rotate(${mix(-2.4, -1.2, p)}deg) scale(${mix(1, 1.04, p)})`, boxShadow: "0 30px 90px rgba(0,0,0,.8)" }}>
          <Img src={staticFile(scene.asset!)} style={{ width: "100%", filter: "sepia(.28) contrast(1.05) brightness(.94)", transform: `scale(${mix(1.02, 1.12, p)})`, transformOrigin: "50% 30%" }} />
        </div>
        <Svg w={w} h={h}><Label x={w / 2} y={h * 0.665} size={72} weight={760} shown={go(f, at, at + 9, LAND)}>Bernhard Riemann</Label></Svg>
      </AbsoluteFill>
    );
  }
  const near = go(f, 0, 26);
  const size = mix(0.8, 1.07, near) * (1 + p * 0.03);
  const [x, y] = [mix(640, 562, near), mix(860, 1040, near)];
  return (
    <AbsoluteFill>
      <Slate />
      <div style={{ position: "absolute", left: 0, top: 0, width: PAGE[0], height: PAGE[1], transformOrigin: "0 0", transform: `translate(${w / 2 - x * size}px, ${h * 0.38 - y * size}px) scale(${size})` }}>
        <Img src={staticFile(scene.asset!)} style={{ position: "absolute", inset: 0, width: "100%", filter: "invert(1) sepia(.35) brightness(.86)", mixBlendMode: "screen", opacity: 0.85 }} />
        <svg width={PAGE[0]} height={PAGE[1]} style={{ position: "absolute", inset: 0, mixBlendMode: "screen" }}>
          {MARKS.map(([left, middle, long], i) => <rect key={middle} x={left - 8} y={middle - 21} width={(long + 16) * go(f, at + i * 6, at + i * 6 + 10)} height={42} rx={6} fill={AMBER} opacity={0.62} />)}
        </svg>
      </div>
      <AbsoluteFill style={{ background: "linear-gradient(rgba(10,10,13,1) 15%, transparent 21%, transparent 58%, rgba(10,10,13,.97) 70%)" }} />
      <Source text="asli panna, November 1859" shown={go(f, 4, 14, LAND)} />
    </AbsoluteFill>
  );
};
