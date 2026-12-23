import type { SceneOf } from "../storyboard";
import { Ages } from "./cosmos/Ages";
import { Archive } from "./cosmos/Archive";
import { Bend } from "./cosmos/Bend";
import { Blocks } from "./cosmos/Blocks";
import { Calendar } from "./cosmos/Calendar";
import { Cover } from "./cosmos/Cover";
import { Delay } from "./cosmos/Delay";
import { Door } from "./cosmos/Door";
import { Field } from "./cosmos/Field";
import { Five } from "./cosmos/Five";
import { Friends } from "./cosmos/Friends";
import { Grow } from "./cosmos/Grow";
import { Inside } from "./cosmos/Inside";
import { Journal } from "./cosmos/Journal";
import { Kal } from "./cosmos/Kal";
import { Lock } from "./cosmos/Lock";
import { Maker } from "./cosmos/Maker";
import { Merge } from "./cosmos/Merge";
import { Night } from "./cosmos/Night";
import { Outro } from "./cosmos/Outro";
import { Paths } from "./cosmos/Paths";
import { Photo } from "./cosmos/Photo";
import { Primes } from "./cosmos/Primes";
import { Road } from "./cosmos/Road";
import { Seven } from "./cosmos/Seven";
import { Split } from "./cosmos/Split";
import { Stairs } from "./cosmos/Stairs";
import { Star } from "./cosmos/Star";
import { Title } from "./cosmos/Title";
import { Tower } from "./cosmos/Tower";
import type { View } from "./cosmos/parts";

// One file per drawing, as with Space: a change to one renders only its own shots again.
const VIEWS: Record<SceneOf<"cosmos">["view"], View> = { ages: Ages, archive: Archive, bend: Bend, blocks: Blocks, calendar: Calendar, cover: Cover, delay: Delay, door: Door, field: Field, five: Five, friends: Friends, grow: Grow, inside: Inside, journal: Journal, kal: Kal, lock: Lock, maker: Maker, merge: Merge, night: Night, outro: Outro, paths: Paths, photo: Photo, primes: Primes, road: Road, seven: Seven, split: Split, stairs: Stairs, star: Star, title: Title, tower: Tower };

export const Cosmos: View = ({ scene }) => {
  const Drawing = VIEWS[scene.view];
  return <Drawing scene={scene} />;
};
