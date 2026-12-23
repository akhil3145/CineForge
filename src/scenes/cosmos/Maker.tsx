import { AbsoluteFill } from "remotion";
import { CREAM, EMBER, FONT } from "../../kit";
import { Chalk, Code, go, Label, LAND, mix, Person, Slate, Svg, useShot, type View } from "./parts";

const BOARD = ["ζ(s) = Σ n⁻ˢ", "Re(s) = ½", "π(x) ~ li(x)"];

/** Who did it. 0: the mathematician at a board, by name. 1: the machine's lines join. 2: how long the proof is, counted. */
export const Maker: View = ({ scene }) => {
  const { f, w, h, p, total, at } = useShot(scene, 10);
  const { stage } = scene;
  if (stage === 2) {
    const n = Math.round(mix(0, 174, go(f, 0, total - 14))) * 100000;
    return (
      <AbsoluteFill>
        <Slate />
        <AbsoluteFill style={{ transform: `translateY(${-f * 9}px)`, opacity: 0.5 }}><Svg w={w} h={h + 1200}><Chalk /><Code x={50} y={20} w={w - 100} rows={62} gap={48} /></Svg></AbsoluteFill>
        <AbsoluteFill style={{ background: "radial-gradient(ellipse 75% 24% at 50% 40%, rgba(10,10,13,.96) 55%, transparent), linear-gradient(transparent 60%, rgba(10,10,13,.95) 70%)" }} />
        <Svg w={w} h={h}>
          <Label x={w / 2} y={h * 0.41} size={158} weight={820} spacing={-7} colour={EMBER}>{n.toLocaleString("en-IN")}</Label>
          <Label x={w / 2} y={h * 0.455} size={64} weight={620} shown={go(f, 4, 14, LAND)}>lagbhag itni lines ka proof</Label>
        </Svg>
      </AbsoluteFill>
    );
  }
  const join = stage === 1 ? go(f, 0, total - 4) : 0;
  return (
    <AbsoluteFill>
      <Slate light={[50, 44]} />
      <AbsoluteFill style={{ transform: `scale(${stage ? mix(1.05, 1.09, p) : mix(1, 1.05, p)})`, transformOrigin: "50% 55%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          <rect x={w * 0.08} y={h * 0.27} width={w * 0.84} height={h * 0.3} rx={10} fill="#121217" stroke={CREAM} strokeWidth={8} filter="url(#chalk)" />
          {BOARD.map((text, i) => <text key={text} x={w * 0.13} y={h * 0.335 + i * 112} fontFamily={FONT} fontWeight={560} fontStyle="italic" fontSize={78} fill={CREAM} opacity={0.75 * (stage ? mix(1, 0.4, join) : go(f, i * 5 - 4, i * 5 + 8))} filter="url(#chalk)">{text}</text>)}
          {stage ? <><ellipse cx={w * 0.68} cy={h * 0.42} rx={270} ry={200} fill={EMBER} opacity={0.22 * join} filter="url(#soft)" /><Code x={w * 0.5} y={h * 0.292} w={w * 0.38} rows={13} gap={39} shown={join * 1.1} /></> : null}
          <Person x={w * (stage ? 0.3 : 0.62)} y={h * 0.665} h={430} />
          {stage ? null : <><Label x={w / 2} y={h * 0.18} size={122} weight={800} spacing={-4} shown={go(f, at - 3, at + 8, LAND)}>Levent Alpöge</Label><Label x={w / 2} y={h * 0.225} size={54} weight={560} shown={go(f, 4, 15, LAND)}>mathematician, Anthropic</Label></>}
          {stage ? <Label x={w / 2} y={h * 0.2} size={132} weight={800} spacing={-4} colour={EMBER} shown={go(f, at - 3, at + 7, LAND)}>Claude AI</Label> : null}
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
