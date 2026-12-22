import { AbsoluteFill } from "remotion";
import { Backdrop, Headline, INK, Tag, tint, useLayout } from "../kit";
import type { SceneOf } from "../storyboard";

export const Footage: React.FC<{ scene: SceneOf<"footage"> }> = ({ scene }) => {
  const { safe } = useLayout();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      <Backdrop asset={scene.asset} focus={scene.focus} zoom={scene.zoom} />
      {scene.headline ? <AbsoluteFill style={{ background: `linear-gradient(${tint(INK, 0.9)}, ${tint(INK, 0.7)} 34%, transparent 66%)` }} /> : null}
      {scene.headline ? <Headline text={scene.headline} /> : null}
      {scene.label ? <Tag text={scene.label} from={10} bottom={safe.bottom + 28} /> : null}
    </AbsoluteFill>
  );
};
