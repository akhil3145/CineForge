import { useMemo } from "react";
import { AbsoluteFill, interpolate, interpolateColors, random } from "remotion";
import { Headline, useLayout, useProgress } from "../kit";
import type { SceneOf } from "../storyboard";

const MOODS = [0, 1, 2];
const SKY = [
  ["#2a63c4", "#221546", "#090a1f"],
  ["#5f9be6", "#8a2f5e", "#1b1440"],
  ["#cfe4f7", "#ff8a4a", "#5a2a55"],
];
// Far to near. Depth is the distance from the camera: nearer layers move more.
const RIDGES = [
  { depth: 12, y: 0.0, amp: 0.05, seed: 1.3, colours: ["#7fa6cf", "#b5486a", "#2c1d4c"] },
  { depth: 7, y: 0.05, amp: 0.07, seed: 4.1, colours: ["#4f7dab", "#7c2f60", "#1f1640"] },
  { depth: 4, y: 0.12, amp: 0.08, seed: 7.7, colours: ["#2f5a7d", "#4a1f4f", "#140f2e"] },
  { depth: 2.2, y: 0.22, amp: 0.06, seed: 9.2, colours: ["#173448", "#1d1030", "#080716"], pines: true },
];

const wave = (x: number, seed: number) =>
  0.55 * Math.sin(x * 5.1 + seed) + 0.3 * Math.sin(x * 11.7 + seed * 2.3) + 0.15 * Math.sin(x * 27 + seed * 5);

export const Parallax: React.FC<{ scene: SceneOf<"parallax"> }> = ({ scene }) => {
  const { width, height, portrait } = useLayout();
  const p = useProgress();
  const horizon = height * (portrait ? 0.6 : 0.64);
  const light = interpolate(p, [0, 1], scene.light);
  const sunY = horizon - interpolate(p, [0, 1], scene.sun) * height;
  const mix = (c: string[]) => interpolateColors(light, MOODS, c);
  const cam = { z: 0.55 * p, x: 90 * p };
  const layer = (depth: number): React.CSSProperties => ({
    transformOrigin: `${width / 2}px ${horizon}px`,
    transform: `translateX(${(-cam.x * 2) / depth}px) scale(${depth / (depth - cam.z)})`,
  });

  const paths = useMemo(
    () =>
      RIDGES.map(({ y, amp, seed, pines }) => {
        const at = (x: number) => horizon + height * (y - amp * wave(x / width, seed));
        const pts: string[] = [];
        for (let x = -width * 0.2; x <= width * 1.2; x += 12) pts.push(`${x} ${at(x).toFixed(1)}`);
        let d = `M${pts.join("L")}V${height * 1.3}H${-width * 0.2}Z`;
        for (let i = 0; pines && i < 70; i++) {
          const x = (random(`x${i}`) * 1.4 - 0.2) * width;
          const h = height * (0.03 + 0.05 * random(`h${i}`));
          // The base sits well below the slope so neither corner shows on steep ground.
          const top = at(x) - h;
          d += `M${x} ${top}L${x + h * 0.27} ${top + h * 1.6}H${x - h * 0.27}Z`;
        }
        return d;
      }),
    [width, height, horizon],
  );

  const sunSize = Math.min(width, height) * 0.13;
  const sunColour = mix(["#fff6d8", "#ff5a2e", "#ff3b1f"]);
  const fade = (percent: number) => `color-mix(in srgb, ${sunColour} ${percent}%, transparent)`;
  return (
    <AbsoluteFill style={{ background: `linear-gradient(${SKY.map((c) => mix(c)).join(",")} ${(horizon / height) * 100}%)` }}>
      <AbsoluteFill style={{ opacity: interpolate(light, [1.1, 1.8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) }}>
        {Array.from({ length: 60 }, (_, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${random(`sx${i}`) * 100}%`,
              top: `${random(`sy${i}`) * 45}%`,
              width: 2 + random(`ss${i}`) * 3,
              aspectRatio: 1,
              borderRadius: "50%",
              background: "#fff1dc",
            }}
          />
        ))}
      </AbsoluteFill>
      <AbsoluteFill style={layer(30)}>
        <div
          style={{
            position: "absolute",
            left: width * (portrait ? 0.62 : 0.7) - sunSize * 5,
            top: sunY - sunSize * 5,
            width: sunSize * 10,
            aspectRatio: 1,
            background: `radial-gradient(circle, ${sunColour} 0 9.8%, ${fade(55)} 10.3%, ${fade(20)} 22%, transparent 50%)`,
          }}
        />
      </AbsoluteFill>
      {RIDGES.map((r, i) => (
        <AbsoluteFill key={r.seed} style={layer(r.depth)}>
          <svg width={width} height={height} style={{ overflow: "visible" }}>
            <path d={paths[i]} fill={mix(r.colours)} />
          </svg>
        </AbsoluteFill>
      ))}
      <Headline text={scene.headline} />
    </AbsoluteFill>
  );
};
