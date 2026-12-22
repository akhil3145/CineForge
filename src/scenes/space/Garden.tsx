import { AbsoluteFill, Img, random, staticFile } from "remotion";
import { useProgress } from "../../kit";
import { ramp } from "../../sky";
import { useStage, type View } from "./parts";

/** Someone standing in a garden at night. The ground never moves; with more nights, the sky does. */
export const Garden: View = ({ scene }) => {
  const { frame, width, height, total } = useStage(scene);
  const p = useProgress();
  const each = total / scene.nights;
  const night = Math.min(scene.nights - 1, Math.floor(frame / each));
  const change = night ? ramp(frame - night * each, 0, 7) : 1;
  const k = Math.min(1, height / 1920) * (width > height ? 1.35 : 1);
  const ground = height * (width > height ? 0.76 : 0.655); // feet stay clear of the captions
  // The same sky, turned as it is some weeks apart, and drifting the way the real one does.
  const sky = (n: number, opacity: number) => (
    <Img key={n} src={staticFile(scene.asset!)} style={{ position: "absolute", left: "-60%", top: "-45%", width: "220%", height: "160%", objectFit: "cover", opacity, rotate: `${n * 47 + 2 * p}deg`, transformOrigin: "50% 60%", filter: "brightness(0.92) saturate(0.85)" }} />
  );
  const breath = 1 + 0.012 * Math.sin((frame / 30) * 1.3);
  const dark = "#04060b";
  return (
    <AbsoluteFill style={{ background: "#02040a", overflow: "hidden" }}>
      {night ? sky(night - 1, 1) : null}
      {sky(night, change)}
      <AbsoluteFill style={{ background: "linear-gradient(transparent 34%, rgba(20,34,66,0.5) 60%, rgba(62,72,102,0.6) 67%)" }} />
      <svg width={width} height={height} style={{ position: "absolute" }}>
        <defs>
          <radialGradient id="lamp"><stop offset="0" stopColor="#ffbf6b" stopOpacity={0.5} /><stop offset="1" stopColor="#ffbf6b" stopOpacity={0} /></radialGradient>
          <linearGradient id="spill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#ffbf6b" stopOpacity={0.3} /><stop offset="1" stopColor="#ffbf6b" stopOpacity={0} /></linearGradient>
          <filter id="blur" x="-30%" width="160%"><feGaussianBlur stdDeviation={12} /></filter>
          <linearGradient id="lawn" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#0c1424" /><stop offset="1" stopColor="#05080f" /></linearGradient>
        </defs>
        {/* Far trees, then the house, the garden and the person. */}
        <path d={`M0 ${ground} ${Array.from({ length: 61 }, (_, i) => `L${(width * i) / 60} ${ground - 26 - 34 * random(`t${i}`) - 18 * Math.sin(i / 5)}`).join(" ")} L${width} ${ground} V${height} H0 Z`} fill="#0a101d" />
        <g transform={`translate(${width * 0.1} ${ground + 24}) scale(${k})`}>
          <path d="M-190 40 V-150 L-20 -262 L150 -150 V40 Z M70 -205 V-272 H108 V-180 Z" fill={dark} />
          <circle cx={82} cy={-72} r={190} fill="url(#lamp)" />
          <path d="M50 -110 H112 V-36 H50 Z" fill="#ffc36f" />
          <path d="M81 -110 V-36 M50 -74 H112" stroke={dark} strokeWidth={5} />
        </g>
        <g transform={`translate(${width * 0.9} ${ground + 30}) scale(${k})`} fill={dark}>
          <circle cx={-6} cy={-300} r={98} />
          <path d="M-13 30 C-8 -90 -18 -160 -6 -250 L8 -250 C12 -160 8 -80 18 30 Z" />
          {Array.from({ length: 26 }, (_, i) => <circle key={i} cx={-6 + 260 * (random(`cx${i}`) - 0.5)} cy={-300 + 210 * (random(`cy${i}`) - 0.5)} r={34 + 34 * random(`cr${i}`)} />)}
        </g>
        <path d={`M0 ${ground + 26} C${width * 0.3} ${ground + 2} ${width * 0.6} ${ground + 30} ${width} ${ground + 10} V${height} H0 Z`} fill="url(#lawn)" />
        {/* The window's light on the grass. */}
        <path d={`M${width * 0.1 + 40 * k} ${ground + 30} H${width * 0.1 + 122 * k} L${width * 0.1 + 330 * k} ${ground + 210 * k} H${width * 0.1 + 20 * k} Z`} fill="url(#spill)" filter="url(#blur)" />
        {Array.from({ length: 170 }, (_, i) => {
          const [x, d] = [width * random(`lx${i}`), random(`ly${i}`)];
          return <path key={i} d={`M${x} ${ground + 50 + d * (height - ground)} q4 ${-12 - 14 * d} ${12 * (random(`lz${i}`) - 0.5)} ${-20 - 26 * d}`} stroke="#1a2740" strokeWidth={2 + 2 * d} fill="none" opacity={0.7} />;
        })}
        {scene.figure ? (
          <g transform={`translate(${width * 0.55} ${ground + 26}) scale(${k * 1.02} ${k * 1.02 * breath})`} fill={dark}>
            {/* From behind, hands in coat pockets, head tipped back to the sky. */}
            <path d="M-24 4 L-20 -96 H20 L24 4 H5 L1 -74 L-5 4 Z" />
            <path d="M-31 -84 C-34 -130 -38 -168 -30 -188 C-24 -200 -10 -204 0 -204 C10 -204 24 -200 30 -188 C38 -168 34 -130 31 -84 Z" />
            <path d="M-29 -186 C-44 -172 -48 -134 -39 -112 L-27 -108 L-29 -124 C-32 -140 -30 -154 -26 -166 Z M29 -186 C44 -172 48 -134 39 -112 L27 -108 L29 -124 C32 -140 30 -154 26 -166 Z" />
            <path d="M-8 -200 V-214 H8 V-200 Z" />
            <ellipse cx={0} cy={-228} rx={17} ry={19} />
          </g>
        ) : null}
        {Array.from({ length: 90 }, (_, i) => {
          const x = width * random(`g${i}`);
          return <path key={i} d={`M${x} ${ground + 34} q${3 + 6 * random(`gb${i}`)} -14 ${10 * (random(`gc${i}`) - 0.5)} ${-22 - 20 * random(`gd${i}`)}`} stroke={dark} strokeWidth={3} fill="none" />;
        })}
      </svg>
    </AbsoluteFill>
  );
};
