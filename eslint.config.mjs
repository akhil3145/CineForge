import { config } from "@remotion/eslint-config-flat";

export default [
  ...config,
  // These files hold no components; "transition" is a storyboard field here, not a CSS animation.
  { files: ["pipeline/**", "src/storyboard.ts"], rules: { "@remotion/non-pure-animation": "off" } },
];
