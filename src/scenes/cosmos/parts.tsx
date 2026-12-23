import { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, Easing, interpolate, random, useCurrentFrame, useVideoConfig } from "remotion";
import { AMBER, CREAM, cue, EMBER, FONT, INK, tint } from "../../kit";
import type { SceneOf } from "../../storyboard";

export type View = React.FC<{ scene: SceneOf<"cosmos"> }>;
export const SMOOTH = Easing.inOut(Easing.cubic);
export const LAND = Easing.out(Easing.cubic);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 before `from`, 1 after `to`, eased between. */
export const go = (f: number, from: number, to: number, easing = SMOOTH) => interpolate(f, [from, to], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing });

/** The frame, the picture's size, how far the shot has come, and when its two moments are spoken. */
export const useShot = (scene: SceneOf<"cosmos">, first = 8, second = 40) => {
  const f = useCurrentFrame();
  const { fps, width: w, height: h, durationInFrames: total } = useVideoConfig();
  return { f, fps, w, h, total, p: f / Math.max(1, total - 1), at: cue(scene.words, scene.at, fps, first), then: cue(scene.words, scene.then, fps, second) };
};

const COMMON = `precision highp float;
uniform vec2 res; uniform float frame;
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h3(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*n3(p); p=p*2.03+7.1; a*=.5; } return s; }
mat2 rot(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
vec3 dust(vec2 p,float cell,float seed,float size){ vec2 g=p/cell,id=floor(g); float k=h1(id+seed); if(k<.6) return vec3(0.);
  vec2 d=(g-id-vec2(.15+.7*h1(id+seed+1.),.15+.7*h1(id+seed+2.)))*cell; float b=pow(h1(id+seed+3.),5.);
  return mix(vec3(.65,.78,1.),vec3(1.,.82,.62),h1(id+seed+4.))*(.25+1.6*b)*exp(-dot(d,d)/(size*size*(.5+b))); }
vec3 glint(vec2 d,float i,vec3 tint){ float r=length(d)+1e-4; float s=exp(-abs(d.x)*260.)*exp(-abs(d.y)*9.)+exp(-abs(d.y)*260.)*exp(-abs(d.x)*9.);
  return i*(vec3(1.)*exp(-r*r*9000.)*2.5+tint*(.0011/(r*r+.0006)*.35+s*.55)); }
vec3 grade(vec3 c,vec2 q){ c=1.-exp(-max(c,0.)*1.25); c*=1.-.38*pow(length(q*vec2(1.,.58)),2.4)*2.2; return c+(h1(gl_FragCoord.xy+fract(frame*.137)*91.)-.5)*.035; }
`;

/**
 * A picture computed for every pixel on the graphics chip. `code` holds main(); q runs from -0.5 to 0.5 across the width.
 * `detail` below 1 computes fewer pixels, for soft pictures that cost a lot.
 */
export const Shader: React.FC<{ code: string; uniforms?: Record<string, number | number[]>; detail?: number }> = ({ code, uniforms = {}, detail = 1 }) => {
  const { width, height } = useVideoConfig();
  const frame = useCurrentFrame();
  const canvas = useRef<HTMLCanvasElement>(null);
  const made = useRef<{ gl: WebGLRenderingContext; program: WebGLProgram } | null>(null);
  const [w, h] = [Math.round(width * detail), Math.round(height * detail)];
  useLayoutEffect(() => {
    if (!made.current) {
      const gl = canvas.current!.getContext("webgl", { preserveDrawingBuffer: true, antialias: false, alpha: false });
      if (!gl) throw new Error("this browser has no WebGL");
      const program = gl.createProgram()!;
      for (const [kind, text] of [[gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }"], [gl.FRAGMENT_SHADER, COMMON + code]] as const) {
        const shader = gl.createShader(kind)!;
        gl.shaderSource(shader, text);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`);
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const corner = gl.getAttribLocation(program, "a");
      gl.enableVertexAttribArray(corner);
      gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
      made.current = { gl, program };
    }
    const { gl, program } = made.current;
    gl.viewport(0, 0, w, h);
    for (const [name, v] of Object.entries({ ...uniforms, res: [w, h], frame })) {
      const at = gl.getUniformLocation(program, name);
      if (typeof v === "number") gl.uniform1f(at, v);
      else if (v.length === 2) gl.uniform2fv(at, v);
      else gl.uniform3fv(at, v); // three numbers, or a list of threes
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.finish();
  });
  return <canvas ref={canvas} width={w} height={h} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />;
};

const DEEP = `uniform float drift; uniform vec3 tint; uniform float glow;
void main(){ vec2 q=(gl_FragCoord.xy-.5*res)/res.x; vec2 p=q+vec2(drift*.05,drift*.12);
  float n=fbm(vec3(p*2.2,3.+drift*.3)); vec3 c=vec3(.006,.008,.018)+tint*glow*pow(n,2.6)*1.5;
  c+=dust(p,.045,1.,.0011)+dust(p*1.03+4.,.09,9.,.0017)*1.3+dust(p*.97+8.,.02,5.,.0007)*.6;
  gl_FragColor=vec4(grade(c,q),1.); }`;
/** The ground behind drawings: near-black space with a little coloured gas and slowly passing stars. */
export const Deep: React.FC<{ drift?: number; tint?: [number, number, number]; glow?: number }> = ({ drift = 0, tint = [0.16, 0.24, 0.6], glow = 1 }) => <Shader code={DEEP} uniforms={{ drift, tint, glow }} />;

/** A point of light with its glow and four rays, for drawings. */
export const Glint: React.FC<{ x: number; y: number; r: number; shown?: number; colour?: string; rays?: number }> = ({ x, y, r, shown = 1, colour = AMBER, rays = 1 }) => {
  if (shown <= 0.003) return null;
  const id = `glow${colour.replace(/\W/g, "")}`;
  return (
    <g transform={`translate(${x} ${y})`} opacity={Math.min(1, shown)} style={{ mixBlendMode: "screen" }}>
      <defs><radialGradient id={id}><stop offset="0" stopColor={colour} /><stop offset=".16" stopColor={colour} stopOpacity=".75" /><stop offset=".4" stopColor={colour} stopOpacity=".2" /><stop offset="1" stopColor={colour} stopOpacity="0" /></radialGradient></defs>
      <circle r={r * 5.5} fill={`url(#${id})`} />
      <circle r={r * 0.75} fill="#fff" />
      {rays ? <path d={`M0 ${-r * 7 * rays}Q${r * 0.16} 0 0 ${r * 7 * rays}Q${-r * 0.16} 0 0 ${-r * 7 * rays}M${-r * 7 * rays} 0Q0 ${r * 0.16} ${r * 7 * rays} 0Q0 ${-r * 0.16} ${-r * 7 * rays} 0`} fill="#fff" opacity={0.85} /> : null}
    </g>
  );
};

export const Label: React.FC<{ x: number; y: number; size?: number; shown?: number; colour?: string; weight?: number; anchor?: "start" | "middle" | "end"; spacing?: number; children: React.ReactNode }> = ({ x, y, size = 40, shown = 1, colour = CREAM, weight = 520, anchor = "middle", spacing = 0, children }) => (
  <text x={x} y={y + (1 - shown) * 16} fontSize={size} fontWeight={weight} letterSpacing={spacing} fill={colour} opacity={shown} textAnchor={anchor} fontFamily={FONT} stroke={INK} strokeWidth={size * 0.2} strokeLinejoin="round" paintOrder="stroke" style={{ fontVariantNumeric: "tabular-nums" }}>{children}</text>
);

/** Small print in the upper corner: where a real picture comes from. */
export const Source: React.FC<{ text: string; shown: number }> = ({ text, shown }) => (
  <div style={{ position: "absolute", left: 84, top: 214, opacity: shown, fontFamily: FONT, fontSize: 38, fontWeight: 560, color: CREAM, background: "rgba(5,6,13,.72)", borderLeft: `5px solid ${AMBER}`, padding: "10px 22px 12px 18px", translate: `${(1 - shown) * -24}px 0` }}>{text}</div>
);

export const Svg: React.FC<{ w: number; h: number; children: React.ReactNode }> = ({ w, h, children }) => <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} style={{ position: "absolute", inset: 0, overflow: "visible" }}>{children}</svg>;
export const line = (points: number[][]) => points.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
/** The place on a list of points after the share t of them. */
export const along = (points: number[][], t: number) => {
  const i = clamp(t) * (points.length - 1);
  const [a, b] = [points[Math.floor(i)], points[Math.min(points.length - 1, Math.floor(i) + 1)]];
  return a.map((v, k) => mix(v, b[k], i % 1));
};
export const seeded = (name: string, n: number) => Array.from({ length: n }, (_, i) => [random(`${name}a${i}`), random(`${name}b${i}`), random(`${name}c${i}`), random(`${name}d${i}`)]);

// Films about mathematics: chalk on black slate.

/** Chalk edges for whatever carries filter="url(#chalk)", and the soft light behind "url(#soft)". */
export const Chalk: React.FC = () => (
  <defs>
    <filter id="chalk" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency=".05" numOctaves="2" seed="4" result="shake" /><feDisplacementMap in="SourceGraphic" in2="shake" scale="5" result="line" /><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="2" seed="9" /><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 -3.2 2.45" result="grit" /><feComposite in="line" in2="grit" operator="in" /></filter>
    <filter id="soft" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="22" /></filter>
  </defs>
);

const SMEARS = seeded("slate", 16);
/** The board behind it: black slate, old wiped chalk, darker corners. */
export const Slate: React.FC<{ light?: [number, number] }> = ({ light = [50, 42] }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse 80% 55% at ${light[0]}% ${light[1]}%, ${tint(CREAM, 0.1)}, transparent 75%), ${INK}` }}>
    <svg width="100%" height="100%" viewBox="0 0 100 178" preserveAspectRatio="none"><filter id="wiped"><feGaussianBlur stdDeviation="2.4 .5" /></filter><g filter="url(#wiped)" stroke={CREAM} strokeLinecap="round">{SMEARS.map(([a, b, c, d], i) => <path key={i} d={`M${a * 100} ${b * 178}q${10 + c * 16} ${-3 - d * 5} ${22 + c * 30} ${d * 6 - 3}`} fill="none" strokeWidth={1 + d * 4} opacity={0.018 + c * 0.025} />)}</g></svg>
    <AbsoluteFill style={{ background: "radial-gradient(ellipse 78% 62% at 50% 45%, transparent 40%, rgba(0,0,0,.72))" }} />
  </AbsoluteFill>
);

/** Us: a small chalk figure seen from behind, feet at (x, y). `step` swings the legs; `torch` is where its light points, in degrees from straight up, and `reach` how far it shines. */
export const Person: React.FC<{ x: number; y: number; h: number; step?: number; torch?: number; reach?: number; colour?: string }> = ({ x, y, h, step = 0, torch, reach = 330, colour = CREAM }) => {
  const s = Math.sin(step) * 17;
  return (
    <g transform={`translate(${x} ${y}) scale(${h / 200})`}>
      {torch === undefined ? null : (
        <g transform={`translate(38 -104) rotate(${torch})`} style={{ mixBlendMode: "screen" }}>
          <defs><linearGradient id="beam" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor={AMBER} stopOpacity=".75" /><stop offset="1" stopColor={AMBER} stopOpacity="0" /></linearGradient></defs>
          <path d={`M-5 0L${-reach * 0.42} ${-reach}Q0 ${-reach * 1.12} ${reach * 0.42} ${-reach}L5 0Z`} fill="url(#beam)" />
        </g>
      )}
      <g fill="none" stroke={colour} strokeLinecap="round" strokeLinejoin="round">
        <path d={`M-9 -84L${-11 - s} 0M9 -84L${11 + s} 0`} strokeWidth={15} />
        <path d="M-15 -142Q0 -152 15 -142L18 -74H-18Z" fill={colour} strokeWidth={12} />
        <path d={`M-21 -138Q-34 -112 ${-29 + s * 0.5} -84`} strokeWidth={11} />
        <path d={torch === undefined ? `M21 -138Q34 -112 ${29 - s * 0.5} -84` : "M21 -138Q32 -122 37 -104"} strokeWidth={11} />
      </g>
      <circle cy={-176} r={20} fill={colour} />
      {torch === undefined ? null : <circle cx={38} cy={-106} r={8} fill="#fff" />}
    </g>
  );
};

/** A padlock, centred on its body. `shut` 0 to 1 brings the shackle down. */
export const Padlock: React.FC<{ x: number; y: number; size: number; shut?: number; lit?: string; children?: React.ReactNode }> = ({ x, y, size, shut = 1, lit = AMBER, children }) => (
  <g transform={`translate(${x} ${y}) scale(${size / 200})`}>
    <path d="M-58 -70V-122A58 58 0 0 1 58 -122V-70" fill="none" stroke={CREAM} strokeWidth={24} strokeLinecap="round" transform={`translate(0 ${mix(-46, 0, shut)}) rotate(${mix(-14, 0, shut)} -58 -70)`} filter="url(#chalk)" />
    <rect x={-100} y={-74} width={200} height={158} rx={22} fill="#1d1d25" stroke={CREAM} strokeWidth={10} filter="url(#chalk)" />
    {children ?? <><circle cy={-8} r={34} fill={lit} opacity={0.35} filter="url(#soft)" /><path d="M0 -26A18 18 0 0 1 10 7L16 42H-16L-10 7A18 18 0 0 1 0 -26Z" fill={lit} /></>}
  </g>
);

const DASHES = seeded("lines", 1200);
/** Rows of a machine's proof in a box, too small to read. `gold` 0 to 1 is how far down they have been checked. */
export const Code: React.FC<{ x: number; y: number; w: number; rows: number; gap?: number; from?: number; shown?: number; gold?: number }> = ({ x, y, w, rows, gap = 34, from = 0, shown = 1, gold = 0 }) => (
  <g>
    {Array.from({ length: rows }, (_, r) => {
      if (r / rows > shown) return null;
      let at = x + 26 * Math.floor(DASHES[(r + from) % 400][3] * 3);
      return Array.from({ length: 6 }, (_, i) => {
        const [a, b] = DASHES[((r + from) % 200) * 6 + i];
        const [left, long] = [at, w * (0.06 + a * 0.16)];
        at += long + 14;
        const end = Math.min(x + w, left + long);
        return end - left < 8 ? null : <rect key={`${r}${i}`} x={left} y={y + r * gap} width={end - left} height={gap * 0.36} rx={gap * 0.18} fill={r / rows < gold ? AMBER : EMBER} opacity={0.45 + b * 0.5} />;
      });
    })}
  </g>
);

/** A block of light that stands for a prime. */
export const Prime: React.FC<{ x: number; y: number; size: number; shown?: number; children: React.ReactNode }> = ({ x, y, size, shown = 1, children }) => (
  <g transform={`translate(${x} ${y}) scale(${0.6 + 0.4 * shown})`} opacity={shown}>
    <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={size * 0.1} fill={AMBER} opacity={0.5} filter="url(#soft)" />
    <rect x={-size / 2} y={-size / 2} width={size} height={size} rx={size * 0.1} fill={AMBER} filter="url(#chalk)" />
    <text y={size * 0.2} textAnchor="middle" fontFamily={FONT} fontWeight={800} fontSize={size * 0.56} letterSpacing={-2} fill={INK}>{children}</text>
  </g>
);
