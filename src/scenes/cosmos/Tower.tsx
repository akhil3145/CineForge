import { AbsoluteFill } from "remotion";
import { AMBER, CREAM, FONT, INK } from "../../kit";
import { Chalk, go, LAND, mix, Person, seeded, Slate, Svg, useShot, type View } from "./parts";

const JITTER = seeded("tower", 80);
// Results resting on one another: how many blocks in each layer, and how wide the layer is, from the bottom up.
const LAYERS = [[1, 540], [2, 660], [1, 380], [2, 600], [3, 780], [2, 520], [1, 430], [2, 700], [1, 400], [2, 560], [2, 640], [1, 420], [2, 580], [1, 360], [2, 500]];

const CRACK = "M-34 -174L-8 -128L-46 -92L4 -58L-26 -22L-2 0M-8 -128L52 -104L78 -70M4 -58L64 -34";

/**
 * Many results on one block, "if Riemann is right". 0: they stack up. 1: the camera drops to the block. 2: it cracks. 3: all of it is
 * in doubt. 4: the block is whole and the "if" is gone. 5: the unfinished results turn solid, from the bottom up.
 */
export const Tower: View = ({ scene }) => {
  const { f, w, h, p, at, then } = useShot(scene, 6, 30);
  const { stage } = scene;
  const [cx, floor, tall, base] = [w * 0.46, h * 0.655, 112, 176];
  const fall = stage === 0 ? 0 : stage === 1 ? go(f, 1, 19) : 1;
  const crack = stage === 2 ? go(f, at - 2, at + 9) : stage === 3 ? 1 : stage === 4 ? 1 - go(f, 3, 18) : 0;
  const proven = stage === 4 ? go(f, 8, 20) : stage === 5 ? 1 : 0;
  const shake = stage === 2 ? 0.5 * crack : stage === 3 ? 1 : 0;
  let n = 0;
  return (
    <AbsoluteFill>
      <Slate light={[50, 62]} />
      <AbsoluteFill style={{ transform: `translateY(${mix(860, 0, fall)}px) scale(${stage === 2 || stage === 4 ? mix(1.3, 1.42, p) : stage === 5 ? mix(1.12, 1, p) : mix(1, 1.04, p)})`, transformOrigin: "50% 66%" }}>
        <Svg w={w} h={h}>
          <Chalk />
          <ellipse cx={cx} cy={floor + 6} rx={360} ry={34} fill={AMBER} opacity={0.4 * (1 - crack * 0.85)} filter="url(#soft)" />
          <path d={`M60 ${floor + 4}H${w - 60}`} stroke={CREAM} strokeWidth={5} opacity={0.5} filter="url(#chalk)" />
          {LAYERS.flatMap(([many, wide], row) => {
            const y = floor - base - (row + 1) * tall;
            const lean = 34 * Math.sin(row * 2.1) + row * (0.35 + 3.2 * shake) * Math.sin(f / (24 - 17 * shake));
            const doubt = stage === 3 ? go(f, at - 6 + row * 3, at + 4 + row * 3) : stage === 4 ? 1 : 0;
            const solid = stage === 5 ? go(f, mix(at, then, row / 6) - 4, mix(at, then, row / 6) + 6) : 1;
            const landed = stage === 0 ? go(f, row * 2 - 14, row * 2 - 5, LAND) : 1;
            const shares = Array.from({ length: many }, (_, i) => 0.7 + JITTER[(row * 5 + i) % 80][0] * 0.6);
            const sum = shares.reduce((a, b) => a + b);
            let x = cx - wide / 2 + lean;
            return shares.map((share) => {
              const [left, long, [, a, b]] = [x, (share / sum) * wide, JITTER[n++]];
              x += long;
              return (
                <g key={n} opacity={landed * mix(1, 0.4, row / LAYERS.length)} transform={`translate(0 ${(landed - 1) * 420}) rotate(${(a - 0.5) * 2.6} ${left + long / 2} ${y + tall})`}>
                  <rect x={left + 4} y={y + 4} width={long - 8} height={tall - 8} rx={5} fill={stage === 5 && solid > 0.5 ? "#3a2d12" : "#1b1b22"} stroke={stage === 5 && solid > 0.5 ? AMBER : CREAM} strokeWidth={stage === 5 && solid > 0.5 ? 8 : 5} strokeDasharray={(stage === 5 && solid < 0.5) || stage === 4 ? "16 15" : undefined} filter="url(#chalk)" />
                  {doubt > 0 && stage === 3 ? <text x={left + long / 2} y={y + tall * 0.76} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={84} fill={CREAM} opacity={doubt} filter="url(#chalk)">?</text> : null}
                  {/* A few written lines on each: these are proofs, not bricks. */}
                  {[0.32, 0.52, 0.72].map((s, i) => <path key={s} d={`M${left + 24} ${y + tall * s}h${(long - 48) * (i === 2 ? 0.3 + a * 0.4 : 0.7 + b * 0.3)}`} stroke={CREAM} strokeWidth={5} opacity={0.34 * (1 - doubt)} strokeLinecap="round" filter="url(#chalk)" />)}
                </g>
              );
            });
          })}
          <rect x={cx - 210} y={floor - base} width={420} height={base} rx={8} fill={AMBER} opacity={0.6 * (1 - crack)} filter="url(#soft)" />
          <rect x={cx - 200} y={floor - base + 2} width={400} height={base - 2} rx={8} fill={`color-mix(in srgb, #8b8577 ${Math.round(crack * 100)}%, ${AMBER})`} filter="url(#chalk)" />
          {crack > 0 ? <path d={CRACK} transform={`translate(${cx} ${floor})`} fill="none" stroke={INK} strokeWidth={8} strokeLinejoin="round" pathLength={1} strokeDasharray={`${crack} 2`} /> : null}
          <text textAnchor="middle" fontFamily={FONT} fill={INK} fontWeight={780} fontSize={52} letterSpacing={-1.5}><tspan x={cx} y={floor - base + 78}>{proven > 0.5 ? "Riemann" : "agar Riemann"}</tspan><tspan x={cx} y={floor - base + 138}>sahi hai</tspan></text>
          {stage === 2 || stage === 4 ? null : <Person x={w * 0.88} y={floor} h={172} />}
        </Svg>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
