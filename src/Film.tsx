import { Audio } from "@remotion/media";
import { linearTiming, TransitionSeries, type TransitionPresentation } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import { slide } from "@remotion/transitions/slide";
import { wipe } from "@remotion/transitions/wipe";
import { AbsoluteFill, getRemotionEnvironment, Sequence, staticFile } from "remotion";
import { Captions } from "./Captions";
import { Counter } from "./Counter";
import { Chart } from "./scenes/Chart";
import { Brand } from "./scenes/Brand";
import { Cosmos } from "./scenes/Cosmos";
import { Compare } from "./scenes/Compare";
import { Footage } from "./scenes/Footage";
import { Galaxy } from "./scenes/Galaxy";
import { Orbit } from "./scenes/Orbit";
import { Parallax } from "./scenes/Parallax";
import { Quote } from "./scenes/Quote";
import { Screen } from "./scenes/Screen";
import { Stat } from "./scenes/Stat";
import { Space } from "./scenes/Space";
import { SunPath } from "./scenes/SunPath";
import { Timeline } from "./scenes/Timeline";
import { WorldMap } from "./scenes/WorldMap";
import { FPS, hidesCaptions, THEME, timeline, totalFrames, type Scene, type Storyboard } from "./storyboard";

const SceneView: React.FC<{ scene: Scene; prev?: Scene["type"] }> = ({ scene, prev }) => {
  switch (scene.type) {
    case "parallax":
      return <Parallax scene={scene} />;
    case "sunpath":
      return <SunPath scene={scene} />;
    case "chart":
      return <Chart scene={scene} />;
    case "footage":
      return <Footage scene={scene} />;
    case "map":
      return <WorldMap scene={scene} />;
    case "timeline":
      return <Timeline scene={scene} />;
    case "stat":
      return <Stat scene={scene} />;
    case "quote":
      return <Quote scene={scene} />;
    case "compare":
      return <Compare scene={scene} />;
    case "screen":
      return <Screen scene={scene} continues={prev === "screen"} />;
    case "brand":
      return <Brand scene={scene} />;
    case "orbit":
      return <Orbit scene={scene} />;
    case "galaxy":
      return <Galaxy scene={scene} />;
    case "space":
      return <Space scene={scene} />;
    case "cosmos":
      return <Cosmos scene={scene} />;
  }
};

const presentations = {
  fade: () => fade(),
  slide: () => slide({ direction: "from-right" }),
  wipe: () => wipe({ direction: "from-left" }),
} as Record<string, () => TransitionPresentation<Record<string, unknown>>>;

const variables = ({ background, glow, text, accent, second, font }: NonNullable<Storyboard["theme"]>) =>
  ({ "--ink": background, "--glow": glow, "--cream": text, "--amber": accent, "--ember": second, "--font": `"${font}", sans-serif`, "--digit": font === "Inter" ? 0.6 : 0.52 }) as React.CSSProperties;

export const Film: React.FC<Storyboard> = ({ scenes, theme = THEME, counter }) => (
  <AbsoluteFill style={{ background: "#000", ...variables(theme) }}>
    <TransitionSeries>
      {scenes.flatMap((scene, i) => [
        scene.transition ? (
          <TransitionSeries.Transition
            key={`${scene.id}-in`}
            presentation={presentations[scene.transition.type]()}
            timing={linearTiming({ durationInFrames: scene.transition.frames })}
          />
        ) : null,
        <TransitionSeries.Sequence key={scene.id} name={scene.id} durationInFrames={scene.durationInFrames}>
          {/* Camera moves reach past the frame, which would show beside it during a slide. */}
          <AbsoluteFill style={{ overflow: "hidden" }}>
            <SceneView scene={scene} prev={scenes[i - 1]?.type} />
          </AbsoluteFill>
        </TransitionSeries.Sequence>,
      ])}
    </TransitionSeries>
    {counter ? <Counter counter={counter} firstEnd={timeline(scenes)[0].end} total={totalFrames(scenes)} shots={counter.during && timeline(scenes).filter((t) => counter.during!.includes(t.scene.id))} /> : null}
    {/* Above the transitions, so captions never slide or fade with the picture. */}
    {timeline(scenes).map(({ scene, start }) =>
      scene.words && !hidesCaptions(scene) ? (
        <Sequence key={scene.id} from={start} durationInFrames={scene.durationInFrames} name={`${scene.id} captions`}>
          <Captions words={scene.words} sceneMs={(scene.durationInFrames / FPS) * 1000} />
        </Sequence>
      ) : null,
    )}
    {/* Preview only: the pipeline adds the same mastered track when it joins the segments. */}
    {getRemotionEnvironment().isRendering ? null : <Audio src={staticFile("_master.wav")} />}
  </AbsoluteFill>
);
