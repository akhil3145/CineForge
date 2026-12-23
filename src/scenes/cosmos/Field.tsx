import { AbsoluteFill } from "remotion";
import { lensImages } from "../../sky";
import { go, mix, Shader, useShot, type View } from "./parts";

// Far galaxies, and in front of them a lens: every pixel looks up where its light really set out from.
const CODE = `uniform float fly,mass,core,oval,near,zoom,wash,gain; uniform vec3 star[5];
vec3 galaxies(vec2 p,float cell,float seed){ vec3 c=vec3(0.); vec2 g=p/cell,id=floor(g);
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 k=id+vec2(float(i),float(j)); if(h1(k+seed)<.5) continue;
    vec2 d=(g-k-vec2(h1(k*1.7+seed+3.),h1(k*2.3+seed+7.)))*cell; d*=rot(6.283*h1(k+seed+11.)); d.y/=mix(.28,1.,h1(k+seed+13.));
    float s=cell*mix(.03,.12,pow(h1(k+seed+17.),2.5)),L=length(d); if(L>s*9.) continue;
    float arm=.55+.45*cos(2.*atan(d.y,d.x)-5.*log(L/s+.06));
    vec3 young=mix(vec3(.3,.55,1.),vec3(1.,.66,.38),h1(k+seed+19.));
    c+=(exp(-L/(s*.3))*vec3(1.,.84,.62)*1.5+exp(-L/s)*arm*young*.75)*smoothstep(9.,5.,L/s); }
  return c; }
void main(){ vec2 q=(gl_FragCoord.xy-.5*res)/res.x; vec3 c=vec3(.004,.006,.014); vec2 p=q/zoom;
  if(fly>=0.){ for(int l=0;l<6;l++){ float z=fract(float(l)/6.-fly); float s=mix(.35,5.,z*z); float fade=smoothstep(0.,.22,z)*smoothstep(1.,.75,z);
      c+=fade*(galaxies((p+vec2(.013*float(l),.02))*s+float(l)*3.7,.36,float(l)*31.)+dust(p*s+float(l)*2.1,.07,float(l)*7.,.0016*s)); } }
  else { vec2 e=vec2(1.-oval,1.+oval); vec2 b=p-mass*p*e/sqrt(core*core+dot(p*p,e));
    c+=galaxies(b+5.3,.17,3.)*1.05+galaxies(b*1.1+9.1,.09,17.)*.8+galaxies(b+2.2,.05,29.)*.55+dust(p,.05,3.,.0012);
    if(near>0.){ float r=length(p*rot(.6)*vec2(1.,1.35)); c+=near*vec3(1.,.72,.42)*(.016/(r*r+.011)*.42+.7*exp(-r*34.));
      for(int i=0;i<22;i++){ float f=float(i); vec2 o=vec2(h1(vec2(f,1.))-.5,h1(vec2(f,2.))-.5); o=o*rot(f)*(.15+1.05*h1(vec2(f,5.))); vec2 d=(p-o)*rot(f*1.3); d.y*=1.+.7*h1(vec2(f,3.));
        float s=.004+.013*pow(h1(vec2(f,4.)),2.); c+=near*vec3(1.,.76,.48)*(exp(-length(d)/s)*1.7+exp(-length(d)/(s*3.2))*.3); } }
    for(int i=0;i<5;i++) c+=glint(p-star[i].xy,star[i].z,vec3(1.,.66,.3)); }
  gl_FragColor=vec4(grade(c*gain+wash*vec3(1.,.85,.65),q),1.); }`;

const LENS = { mass: 0.235, core: 0.02, oval: 0.2 };
const IMAGES = lensImages(LENS, [0.012, -0.021]);

export const Field: View = ({ scene }) => {
  const { f, p, at, total } = useShot(scene);
  const none = Array(15).fill(0) as number[];
  if (scene.stage === 0) return <AbsoluteFill><Shader code={CODE} uniforms={{ fly: 0.05 + 0.5 * p + 0.15 * p * p, gain: 2.1, zoom: 1, mass: 0, core: 1, oval: 0, near: 0, wash: go(f, 0, 7) < 1 ? 0.5 * (1 - go(f, 0, 9)) : 0, star: none }} /></AbsoluteFill>;
  if (scene.stage === 2) {
    const arrives = go(f, at - 8, at + 34);
    return <AbsoluteFill><Shader code={CODE} uniforms={{ fly: -1, gain: mix(2.6, 1.1, arrives), zoom: mix(0.92, 1.12, p), ...LENS, mass: 0.3 * arrives, near: arrives, wash: 0, star: none }} /></AbsoluteFill>;
  }
  // The four bright images flash in the order their light really arrives.
  const star = IMAGES.flatMap(({ x, y, size }, i) => {
    const since = f - (at + 1 + i * 7.5);
    return [x, y, size > 0.3 && since >= 0 ? 1.15 + 3 * Math.exp(-since / 4) : 0];
  });
  return <AbsoluteFill><Shader code={CODE} uniforms={{ fly: -1, gain: 1.15, zoom: mix(1.35, 1.62, go(f, 0, total)), ...LENS, near: 0.4, wash: 0, star: [...star, ...none].slice(0, 15) }} /></AbsoluteFill>;
};
