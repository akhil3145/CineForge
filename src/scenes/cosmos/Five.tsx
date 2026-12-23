import { AbsoluteFill } from "remotion";
import { AMBER } from "../../kit";
import { Deep, Glint, go, Label, LAND, mix, Shader, Svg, useShot, type View } from "./parts";

// One explosion seen five times. Each `seen` is a place and the seconds since that sighting began; below 0 it is not there yet.
const CODE = `uniform vec3 seen[5]; uniform float zoom;
void main(){ vec2 q=(gl_FragCoord.xy-.5*res)/res.x; vec3 c=vec3(.004,.005,.012)+dust(q*zoom,.05,2.,.0012)+dust(q*zoom+3.,.11,8.,.0018);
  for(int i=0;i<5;i++){ float t=seen[i].z; if(t<0.) continue; vec2 p=q*zoom-seen[i].xy; float R=.27*(1.-exp(-t*2.6))+.02*t+.001; float d=length(p)/R; float fade=exp(-t*.5);
    c+=glint(p,.75+2.6*exp(-t*3.2),vec3(1.,.72,.42)); if(d>1.7) continue;
    vec2 k=p/R; float n=fbm(vec3(k*2.4,2.)); float thread=pow(1.-abs(2.*fbm(vec3(k*5.+n*2.4,4.))-1.),6.);
    c+=fade*(vec3(1.7,.62,.2)*exp(-pow((d-.86-.5*(n-.5))*4.4,2.))*(.14+1.8*thread)+vec3(.35,.6,1.5)*exp(-d*d*2.4)*(.08+thread)*.8); }
  gl_FragColor=vec4(grade(c,q),1.); }`;
const PLACES = [[-0.25, 0.52], [0.24, 0.4], [-0.2, 0.13], [0.27, -0.02], [-0.02, -0.27]];

/** The hook: the same star dies five times, counted. Stage 1 asks how one star can stand in four places. */
export const Five: View = ({ scene }) => {
  const { f, fps, w, h, p, then, total } = useShot(scene, 2, 20);
  if (scene.stage === 1) {
    const [cx, cy] = [w / 2, h * 0.4];
    const out = go(f, then - 4, then + 12, LAND);
    return (
      <AbsoluteFill>
        <Deep drift={p} tint={[0.5, 0.26, 0.1]} glow={0.8} />
        <Svg w={w} h={h}>
          {[0, 1, 2, 3].map((i) => {
            const a = Math.PI * (i / 2 + 0.25) + 0.12 * p;
            const [x, y] = [cx + w * 0.3 * out * Math.cos(a), cy + w * 0.36 * out * Math.sin(a)];
            return out > 0 ? <g key={i}><line x1={cx} y1={cy} x2={x} y2={y} stroke={AMBER} strokeWidth={3} strokeDasharray="2 16" strokeLinecap="round" opacity={0.5 * out} /><Glint x={x} y={y} r={17 + 2 * Math.sin(f / 5 + i * 2)} shown={out} /></g> : null;
          })}
          <Glint x={cx} y={cy} r={mix(30, 22, out)} shown={go(f, 0, 8) * mix(1, 0.3, out)} rays={1.1} />
          <Label x={cx} y={cy + 52} size={150} weight={300} shown={go(f, then + 8, then + 20)}>?</Label>
        </Svg>
      </AbsoluteFill>
    );
  }
  // The first is already there at the cut, so the picture is never black; the last lands while the line is still being said.
  const step = Math.min(13, Math.max(8, (total - 24) / 4));
  const times = PLACES.map((_, i) => f + 1 - i * step);
  const count = times.filter((t) => t >= 0).length;
  const hit = Math.exp(-Math.max(0, times[Math.max(0, count - 1)]) / 5);
  return (
    <AbsoluteFill>
      <Shader code={CODE} uniforms={{ seen: PLACES.flatMap(([x, y], i) => [x, y, times[i] < 0 ? -1 : times[i] / fps + 0.02]), zoom: mix(1.06, 0.96, p) }} detail={0.75} />
      <Svg w={w} h={h}>
        {count ? <g transform={`translate(${w / 2} ${h * 0.44}) scale(${1 + 0.16 * hit})`}><Label x={0} y={110} size={330} weight={800}>{String(count)}</Label></g> : null}
      </Svg>
    </AbsoluteFill>
  );
};
