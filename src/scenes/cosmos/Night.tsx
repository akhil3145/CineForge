import { AbsoluteFill } from "remotion";
import { AMBER } from "../../kit";
import { along, clamp, Glint, go, line, mix, Shader, Svg, useShot, type View } from "./parts";

const SKY = `uniform float drift,tilt,light; uniform vec2 at;
void main(){ vec2 q=(gl_FragCoord.xy-.5*res)/res.x; vec2 p=(q-vec2(0.,-.4))*rot(drift*.09+tilt); p.y+=.4;
  float band=exp(-pow((p.x*.8+p.y*.55-.1)*3.1,2.)); float n=fbm(vec3(p*3.4,1.)); float lanes=fbm(vec3(p*7.+n*2.,4.));
  vec3 c=mix(vec3(.004,.007,.02),vec3(.02,.035,.085),smoothstep(.5,-.7,q.y)); c+=band*(vec3(.3,.34,.62)*pow(n,1.6)+vec3(.55,.32,.2)*pow(n,3.)*1.1)*(1.-.85*smoothstep(.45,.7,lanes));
  c+=dust(p,.03,1.,.0011)*(1.+band)+dust(p+3.,.06,5.,.0016)*1.2+dust(p*1.1+7.,.014,9.,.0007)*(.4+1.2*band);
  c+=vec3(.55,.26,.1)*exp(-(q.y+.62)*7.)*.12*smoothstep(-.9,-.5,q.y); c+=light*vec3(1.,.72,.42)*(.02/(dot(q-at,q-at)+.02));
  gl_FragColor=vec4(grade(c,q),1.); }`;

/** Someone on a hill, looking up. First at a replay; then, last of all, at light that is not here yet. */
export const Night: View = ({ scene }) => {
  const { f, w, h, p, total, at } = useShot(scene);
  const end = scene.stage === 1;
  const [sx, sy] = [w * 0.6, h * 0.26];
  // Replayed: the flash dies, runs backward into itself, and goes again.
  const t = f - at;
  const beat = end ? 0 : t < 0 ? 0 : t < 26 ? Math.exp(-t / 9) : t < 40 ? go(t, 26, 40) : Math.exp(-(t - 40) / 16);
  const rise = end ? mix(0, 250, go(f, 0, total, (x) => x * x * (3 - 2 * x))) : mix(60, 0, p);
  const hill = (k: number, base: number) => `M-20 ${h}L-20 ${base}${Array.from({ length: 28 }, (_, i) => `L${(i / 26) * (w + 60) - 20} ${(base - 70 * k * Math.sin(i / 26 * Math.PI) - 12 * Math.sin(i * 1.7 + k * 5)).toFixed(1)}`).join("")}L${w + 40} ${h}Z`;
  // Lights at different distances, all falling toward the same pair of eyes. None has arrived when the film ends.
  const ways = [[-0.08, 0.02, 0.1], [0.18, -0.12, 0.34], [0.42, -0.06, 0.02], [0.63, -0.16, 0.24], [0.86, -0.04, 0.14], [1.1, 0.06, 0.3], [1.06, 0.3, 0.05]].map(([x, y, ahead], i) => ({ ahead, way: Array.from({ length: 60 }, (_, k) => { const u = k / 59; return [mix(x * w, w * 0.504, u) + Math.sin(Math.PI * u) * (x - 0.5) * w * 0.12, mix(y * h, h * 0.655 + rise * 0.9, u), i]; }) }));
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <Shader code={SKY} uniforms={{ drift: p + (end ? 0.6 : 0), tilt: end ? 0.35 : 0, light: 1.1 * beat, at: [sx / w - 0.5, (h / 2 - sy) / w] }} />
      <Svg w={w} h={h}>
        {end ? ways.map(({ way, ahead }, i) => {
          const u = 0.12 + ahead + 0.34 * (f / total);
          const [x, y] = along(way, u);
          const shown = go(f, i * 3, 14 + i * 3);
          return <g key={i}>{[0.3, 0.2, 0.12, 0.06].map((long) => <path key={long} d={line([0, 0.25, 0.5, 0.75, 1].map((q) => along(way, Math.max(0, u - long * (1 - q)))))} fill="none" stroke={AMBER} strokeWidth={5 - long * 9} strokeLinecap="round" opacity={0.2 * shown} />)}<path d={line(way)} fill="none" stroke={AMBER} strokeWidth={2.5} strokeDasharray="1 16" strokeLinecap="round" opacity={0.28 * go(f, at - 6, at + 20)} /><Glint x={x} y={y} r={7 + 8 * u + Math.sin(f / 5 + i)} shown={shown} rays={0.6} /></g>;
        }) : <><Glint x={sx} y={sy} r={8 + 34 * beat} shown={0.35 + beat} rays={1} />{[0, 40].map((s) => <circle key={s} cx={sx} cy={sy} r={clamp((t - s) / 30) * 330} fill="none" stroke={AMBER} strokeWidth={4} opacity={t > s ? 0.5 * (1 - clamp((t - s) / 30)) : 0} />)}</>}
        <g transform={`translate(0 ${rise})`}>
          <path d={hill(1.6, h * 0.76)} fill="#0b1022" />
          <path d={hill(1, h * 0.725)} fill="#04050b" />
          <g transform={`translate(${w * 0.5} ${h * 0.695}) scale(1.25)`} fill="#04050b" stroke={AMBER} strokeOpacity={0.12 + 0.7 * beat} strokeWidth={1.5}>
            <path d="M-17 42L-14 -14Q-15 -46 2 -48Q19 -46 18 -14L17 42L6 42L2 4L-5 42Z" /><path d="M-13 -36Q-26 -14 -20 6L-14 4Q-16 -12 -8 -26Z" /><circle cx={4} cy={-63} r={14.5} />
          </g>
        </g>
      </Svg>
    </AbsoluteFill>
  );
};
