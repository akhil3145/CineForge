import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, EMBER, FONT, INK } from "../../kit";
import { Chalk, clamp, go, LAND, mix, Person, Slate, Svg, useShot, type View } from "./parts";

const TRIES = ["ζ(s) = 0", "Re(s) = ½", "π(x) − li(x)", "Σ μ(n) / nˢ"]; // real pieces of the problem, not anyone's actual attempt

/** The question as a closed door, with us in front of it. 0: shut, the prize hanging on it. 1: the years pass. 2: it opens.
 * 3: attempts on it, struck out. 4: dark, then a green cursor. 5: the prize is hung. 6: open, the prize still there. */
export const Door: View = ({ scene }) => {
  const { f, w, h, p, at, then, total } = useShot(scene, 4);
  const is = (...stages: number[]) => stages.includes(scene.stage);
  const [cx, floor, half, top] = [w / 2, h * 0.632, 282, h * 0.125];
  const open = is(2) ? go(f, at, at + 26) : is(6) ? 1 : 0;
  const arch = (r: number, up = 0) => `M${cx - r} ${floor}V${top + 230 - up}Q${cx - r} ${top - up} ${cx} ${top - up}Q${cx + r} ${top - up} ${cx + r} ${top + 230 - up}V${floor}Z`;
  const hung = f - at + 8;
  const swing = is(5) ? 13 * Math.exp(-Math.max(0, hung) / 13) * Math.cos(hung / 4.2) : 2.2 * Math.sin(f / 19 + 1);
  const dark = is(4) ? 1 - go(f, 0, 9) * 0.86 : 1;
  const year = Math.round(mix(1859, 2026, go(f, 2, total - 6)));
  // The prize was only put up in 2000, so it is not there while the earlier years run.
  const drop = is(5) ? go(f, at - 14, at - 4, LAND) : is(1) ? clamp((year - 1994) / 6) : 1;
  const age = Math.min(5, Math.floor((f / total) * 6));
  const typed = is(4) ? go(f, then - 3, then + 5, LAND) : 0;

  return (
    <AbsoluteFill>
      <Slate light={[50, 45]} />
      <AbsoluteFill style={{ transform: `scale(${is(5) ? mix(1.3, 1.36, p) : is(3) ? mix(1.1, 1.18, p) : is(6) ? mix(1.12, 1.2, p) : mix(1, 1.06, p)})`, transformOrigin: is(5, 6) ? "50% 24%" : is(3) ? "50% 42%" : "50% 58%", opacity: dark }}>
        <Svg w={w} h={h}>
          <Chalk />
          <defs>
            <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#2c2a33" /><stop offset="1" stopColor="#16151b" /></linearGradient>
            <linearGradient id="spill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={AMBER} stopOpacity=".8" /><stop offset="1" stopColor={AMBER} stopOpacity="0" /></linearGradient>
            <radialGradient id="beyond" cx=".5" cy=".62" r=".75"><stop offset="0" stopColor="#fff6df" /><stop offset=".3" stopColor={AMBER} /><stop offset="1" stopColor={AMBER} stopOpacity=".25" /></radialGradient>
            <clipPath id="way"><path d={arch(half)} /></clipPath>
          </defs>
          {/* Light on the ground: a crack while it is shut, a road once it opens. */}
          <path d={`M${cx - half} ${floor}H${cx + half}L${cx + half + mix(30, 420, open)} ${floor + mix(70, 620, open)}H${cx - half - mix(30, 420, open)}Z`} fill="url(#spill)" opacity={mix(0.35, 0.75, open)} />
          <path d={arch(half + 46, 46)} fill="#17171d" stroke={CREAM} strokeWidth={6} filter="url(#chalk)" />
          <g clipPath="url(#way)">
            <rect x={cx - half} y={top} width={half * 2} height={floor - top} fill="#000" />
            <g opacity={open}><rect x={cx - half} y={top} width={half * 2} height={floor - top} fill="url(#beyond)" /></g>
            {[-1, 1].map((side) => {
              // Each leaf swings away from us: its free edge moves to the hinge and gets shorter.
              const edge = cx + side * mix(3, half - 74, open);
              const [hinge, less] = [cx + side * half, 70 * open];
              return (
                <g key={side}>
                  <path d={`M${hinge} ${top - 10}L${edge} ${top - 10 + less}V${floor - less}L${hinge} ${floor}Z`} fill="url(#wood)" stroke={CREAM} strokeOpacity={0.55} strokeWidth={4} filter="url(#chalk)" />
                  {[0.3, 0.62].map((y) => <path key={y} d={`M${mix(hinge, edge, 0.17)} ${mix(top, floor, y)}H${mix(hinge, edge, 0.83)}V${mix(top, floor, y + 0.27)}H${mix(hinge, edge, 0.17)}Z`} fill="none" stroke={CREAM} strokeOpacity={0.42} strokeWidth={4} filter="url(#chalk)" />)}
                </g>
              );
            })}
          </g>
          {open > 0.02 ? <g opacity={open * 0.55} style={{ mixBlendMode: "screen" }}><path d={arch(half * 0.8, -20)} fill={AMBER} filter="url(#soft)" /></g> : (
            <g><path d={`M${cx} ${top + 8}V${floor}`} stroke={AMBER} strokeWidth={5} /><path d={`M${cx} ${top + 40}V${floor}`} stroke={AMBER} strokeWidth={16} opacity={0.6 + 0.12 * Math.sin(f / 11)} filter="url(#soft)" /></g>
          )}
          {/* The prize hangs from the arch, so it is still there when the door is open. */}
          {is(3, 4) ? null : <g transform={`translate(0 ${(1 - drop) * -640}) rotate(${swing} ${cx} ${top - 20})`}>
            <path d={`M${cx} ${top - 20}L${cx - 60} ${top + 128}M${cx} ${top - 20}L${cx + 60} ${top + 128}`} stroke={CREAM} strokeWidth={4} />
            <rect x={cx - 236} y={top + 122} width={472} height={124} rx={12} fill={CREAM} />
            <text x={cx} y={top + 207} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={76} letterSpacing={-2} fill={INK}>$1,000,000</text>
          </g>}
          {is(1) ? <text x={cx} y={mix(top, floor, 0.56)} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={176} letterSpacing={-7} fill={CREAM} filter="url(#chalk)" style={{ fontVariantNumeric: "tabular-nums" }}>{year}</text> : null}
          {is(3) ? TRIES.map((text, i) => {
            const y = top + 130 + i * 138;
            const [written, struck] = [go(f, i * 6 - 6, i * 6 + 5), go(f, i * 6 + 8, i * 6 + 13)];
            return <g key={text}><text x={cx} y={y} textAnchor="middle" fontFamily={FONT} fontWeight={600} fontStyle="italic" fontSize={76} fill={CREAM} stroke="#16151b" strokeWidth={14} paintOrder="stroke" opacity={written * mix(1, 0.6, struck)} filter="url(#chalk)">{text}</text><path d={`M${cx - 225} ${y + 12}L${mix(cx - 225, cx + 225, struck)} ${mix(y + 12, y - 58, struck)}`} stroke={CREAM} strokeWidth={13} strokeLinecap="round" opacity={struck} filter="url(#chalk)" /></g>;
          }) : null}
          {is(5, 6) ? null : <><ellipse cx={cx - 6} cy={floor + 92} rx={open > 0.5 ? 40 : 62} ry={10} fill="#000" opacity={0.7} />
          {open > 0.02 ? <path d={`M${cx - 26} ${floor + 90}L${cx - 90} ${floor + 420}H${cx + 80}L${cx + 14} ${floor + 90}Z`} fill="#000" opacity={0.5 * open} filter="url(#chalk)" /> : null}
          <Person x={cx - 6 + (is(1) ? [0, 26, -30, 14, -18, 0][age] : 0)} y={floor + 90} h={is(1) ? [218, 196, 228, 206, 222, 218][age] : 218} colour={open > 0.5 ? "#15120c" : CREAM} /></>}
        </Svg>
      </AbsoluteFill>
      {is(4) ? <Svg w={w} h={h}><Chalk /><g opacity={go(f, at - 2, at + 2)}>
        <radialGradient id="screen"><stop offset="0" stopColor={EMBER} stopOpacity={0.42} /><stop offset="1" stopColor={EMBER} stopOpacity={0} /></radialGradient><ellipse cx={cx} cy={h * 0.4} rx={520} ry={430} fill="url(#screen)" opacity={0.6 + 0.4 * typed} />
        <text x={cx} y={h * 0.4 + 100} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={280} letterSpacing={-10} fill={EMBER} opacity={typed}>AI</text>
        {/* Once the letters stand, the cursor lies flat, or it would read as a third letter. */}
        <rect x={mix(cx - 34, cx + 190, typed)} y={mix(h * 0.4 - 104, h * 0.4 + 76, typed)} width={mix(68, 110, typed)} height={mix(208, 26, typed)} rx={6} fill={EMBER} opacity={f < then && Math.floor((f - at) / 7) % 2 ? 0.25 : 1} />
      </g></Svg> : null}
      {/* Only the cover picture has these. */}
      {scene.headline ? <div style={{ position: "absolute", left: 60, right: 60, top: h * 0.71, fontFamily: FONT, color: CREAM, textAlign: "center", textWrap: "balance" }}>
        <div style={{ fontSize: 62, fontWeight: 460 }}>{scene.note}</div>
        <div style={{ fontSize: 132, fontWeight: 800, lineHeight: 1, letterSpacing: "-0.035em", color: AMBER, marginTop: 20 }}>{scene.headline}</div>
      </div> : null}
    </AbsoluteFill>
  );
};
