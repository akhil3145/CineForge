import { Composition, type CalculateMetadataFunction } from "remotion";
import { Film } from "./Film";
import { FORMATS, FPS, totalFrames, type Storyboard } from "./storyboard";

const EMPTY: Storyboard = {
  title: "Open a project with: npm run studio -- preview <project>",
  music: "none.wav",
  voice: { name: "af_heart", speed: 1, pacing: "natural" },
  assets: [],
  scenes: [
    {
      id: "empty",
      type: "parallax",
      purpose: "Placeholder until a project is opened",
      headline: "No project open",
      durationInFrames: 90,
      light: [0, 1],
      sun: [0.26, 0.1],
    },
  ],
};

const metadata: CalculateMetadataFunction<Storyboard> = ({ props }) => ({
  durationInFrames: totalFrames(props.scenes),
});

export const RemotionRoot: React.FC = () => (
  <>
    {Object.entries(FORMATS).map(([id, size]) => (
      <Composition key={id} id={`film-${id}`} component={Film} fps={FPS} durationInFrames={90} {...size} defaultProps={EMPTY} calculateMetadata={metadata} />
    ))}
  </>
);
