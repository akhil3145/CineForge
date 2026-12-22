import type { SceneOf } from "../storyboard";
import { Adrift } from "./space/Adrift";
import { Clock } from "./space/Clock";
import { Curve } from "./space/Curve";
import { Dots } from "./space/Dots";
import { Garden } from "./space/Garden";
import { Gaia } from "./space/Gaia";
import { Laps } from "./space/Laps";
import { Page } from "./space/Page";
import { Return } from "./space/Return";
import { Shift } from "./space/Shift";
import { Siblings } from "./space/Siblings";
import { Sun } from "./space/Sun";
import type { View } from "./space/parts";

// One file per drawing, so a change to one renders only its own shots again.
const VIEWS: Record<SceneOf<"space">["view"], View> = { garden: Garden, page: Page, sun: Sun, dots: Dots, curve: Curve, gaia: Gaia, shift: Shift, laps: Laps, clock: Clock, return: Return, siblings: Siblings, adrift: Adrift };

export const Space: View = ({ scene }) => {
  const Drawing = VIEWS[scene.view];
  return <Drawing scene={scene} />;
};
