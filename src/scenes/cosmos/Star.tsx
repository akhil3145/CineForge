import { AbsoluteFill, random } from "remotion";
import { AMBER } from "../../kit";
import { clamp, go, Label, mix, Shader, Svg, useShot, type View } from "./parts";

// A swollen red star and its end. `blast` counts seconds since the explosion.
const SKY = `vec3 c=vec3(.004,.005,.012)+dust(q,.05,2.,.0012)+dust(q+3.,.11,8.,.0018);`;
const STAR = `uniform float radius,time,blast,flash,cool; uniform vec2 centre;
void main(){ vec2 q=(gl_FragCoord.xy-.5*res)/res.x; vec2 p=q-centre; float r=length(p); vec2 u=p/(r+1e-4); ${SKY}
  if(radius>0.){ float R=radius*(1.+.02*(fbm(vec3(u*2.,time*.6))-.5)); float o=max(r-R,0.);
    float wisps=fbm(vec3(u*3.4,o*7.-time*.5)); vec3 air=vec3(1.4,.42,.12)*exp(-o*mix(26.,9.,wisps))*(.35+1.1*wisps)*(1.-.5*cool)+vec3(.5,.13,.05)*exp(-o*5.)*.32;
    vec3 skin=vec3(0.); if(r<R){ float z=sqrt(1.-r*r/(R*R)); vec3 n=vec3(p/R,z); n.xz*=rot(time*.12); float a=fbm(n*3.2+vec3(0.,time*.22,0.)); float b=fbm(n*8.+a*2.5+time*.3);
      float heat=.28+.75*a*a+.5*pow(b,2.)-.25*smoothstep(.55,.75,fbm(n*2.1+9.)); vec3 hot=mix(vec3(.75,.1,.02),vec3(1.7,.72,.22),clamp(heat*1.15,0.,1.)); hot=mix(hot,vec3(.5,.62,.9)*heat*1.6,cool*.35);
      skin=hot*heat*2.*mix(.5,1.,pow(z,.6)); }
    c+=mix(air,skin,smoothstep(R,R*.965,r)); }
  if(blast>0.){ float R=.62*(1.-exp(-blast*1.7))+.05*blast; vec2 k=p/R; float d=length(k); float n=fbm(vec3(k*2.6,1.5+blast*.15));
      float thread=pow(1.-abs(2.*fbm(vec3(k*5.5+n*2.4,4.))-1.),6.); float fine=pow(1.-abs(2.*fbm(vec3(k*12.+n*3.,8.))-1.),5.);
      float shell=exp(-pow((d-.86-.5*(n-.5))*4.6,2.)); float rays=pow(fbm(vec3(u*9.,2.)),3.)*exp(-pow((d-1.05)*2.4,2.)); float fade=exp(-blast*.55);
      c+=fade*(vec3(1.7,.62,.2)*shell*(.12+1.7*thread+.9*fine)+vec3(1.4,.8,.45)*rays*1.1);
      c+=fade*vec3(.35,.6,1.5)*exp(-d*d*2.2)*(.1+1.1*thread+.35*n)*.9; c+=glint(p,3.2*exp(-blast*1.1),vec3(1.,.78,.5)); }
  gl_FragColor=vec4(grade(c+flash*vec3(1.,.93,.82),q),1.); }`;

// The cloud it leaves, seen through its depth. On its own because it takes long to prepare.
const CLOUD = `uniform float time,cloud,flash; uniform vec2 centre;
void main(){ vec2 q=(gl_FragCoord.xy-.5*res)/res.x; vec2 p=q-centre; ${SKY}
  vec3 s=vec3(0.); for(int i=0;i<26;i++){ float z=(float(i)/25.-.5)*2.*cloud; vec3 x=vec3(p,z); float d=length(x)/cloud; if(d>1.25) continue; vec3 k=x/cloud; k.xz*=rot(time*.1);
    float n=fbm(k*3.1+2.); float ridge=1.-abs(2.*fbm(k*5.5+n*1.8)-1.); float shell=exp(-pow((d-.78-.35*(n-.5))*6.5,2.))+.22*exp(-pow((d-.35)*4.,2.)); float rho=shell*pow(ridge,7.);
    s+=rho*mix(vec3(.25,.6,1.3),mix(vec3(1.5,.5,.16),vec3(1.3,.2,.3),n),smoothstep(.45,.9,d+.4*(n-.5))); }
  gl_FragColor=vec4(grade(c+s*.34+glint(p,.5,vec3(.6,.8,1.))+flash*vec3(1.,.93,.82),q),1.); }`;

const none = { radius: 0, time: 0, blast: 0, flash: 0, cool: 0, centre: [0, 0.12] };

export const Star: View = ({ scene }) => {
  const { f, fps, w, h, p, at } = useShot(scene);
  const since = (f - at) / fps;
  if (scene.stage === 1) {
    // The date never settles: day, month and year keep changing until the shot ends.
    const spin = (i: number, from: number, to: number) => String(from + Math.floor(random(`d${i}-${Math.floor((f + i * 2) / 3)}`) * (to - from + 1))).padStart(2, "0");
    const shown = go(f, at - 4, at + 12);
    return (
      <AbsoluteFill>
        <Shader code={STAR} uniforms={{ ...none, radius: mix(0.27, 0.31, p), time: 4 + f / fps, cool: 0.4, centre: [0, 0.2] }} />
        <Svg w={w} h={h}>
          <Label x={w / 2} y={h * 0.615} size={104} weight={300} spacing={6} shown={shown} colour={AMBER}>{`${spin(0, 1, 28)} / ${spin(1, 1, 12)} / ${spin(2, 2000, 9999)}`}</Label>
          <Label x={w / 2} y={h * 0.655} size={38} shown={go(f, at + 4, at + 20)} spacing={3}>{scene.note}</Label>
        </Svg>
      </AbsoluteFill>
    );
  }
  if (scene.stage === 2) return <AbsoluteFill><Shader code={CLOUD} detail={0.6} uniforms={{ centre: none.centre, time: f / fps + 2, cloud: mix(0.4, 0.62, go(f, 0, at + 60)), flash: 0.55 * Math.exp(-f / 5) }} /></AbsoluteFill>;
  if (scene.stage === 3) return <AbsoluteFill><Shader code={STAR} uniforms={{ ...none, time: f / fps, radius: since < 0 ? mix(0.12, 0.17, clamp(f / at)) : 0, blast: Math.max(0, since + 0.001), flash: since >= 0 ? 0.9 * Math.exp(-since * 9) : 0 }} /></AbsoluteFill>;
  // Swells and trembles, sinks for a moment, then goes.
  const sink = go(f, at - 9, at);
  const tremble = 0.004 * Math.sin(f * 1.9) * go(f, at - 40, at - 9);
  return <AbsoluteFill><Shader code={STAR} uniforms={{ ...none, time: f / fps, radius: since < 0 ? mix(0.3, 0.4, p) * (1 - 0.72 * sink) + tremble : 0, blast: Math.max(0, since + 0.001), flash: since >= 0 ? 1.5 * Math.exp(-since * 6) : 0 }} /></AbsoluteFill>;
};
