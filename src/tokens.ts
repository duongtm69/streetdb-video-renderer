import { loadFont as loadSpaceGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadJetBrainsMono } from "@remotion/google-fonts/JetBrainsMono";

const spaceGrotesk = loadSpaceGrotesk("normal", {
  weights: ["500", "600", "700"],
  subsets: ["latin", "latin-ext"],
});

const inter = loadInter("normal", {
  weights: ["400", "500", "600", "700", "800"],
  subsets: ["latin", "vietnamese"],
});

const mono = loadJetBrainsMono("normal", {
  weights: ["500", "700"],
  subsets: ["latin", "vietnamese"],
});

export const FONTS = {
  display: `${spaceGrotesk.fontFamily}, ${inter.fontFamily}, sans-serif`,
  sans: inter.fontFamily,
  mono: mono.fontFamily,
} as const;

export const COLORS = {
  bg: "#0a0a0a",
  surface: "#141414",
  surfaceElevated: "#1c1c1c",
  accent: "#b9ff4b",
  accentHover: "#d4ff7a",
  accentDim: "rgba(185, 255, 75, 0.14)",
  accentBorder: "rgba(185, 255, 75, 0.36)",
  ink: "#f4f1ea",
  muted: "#a1a1aa",
  subtle: "#71717a",
  border: "rgba(255, 255, 255, 0.14)",
  scrimTop: "rgba(10, 10, 10, 0.88)",
  scrimMid: "rgba(10, 10, 10, 0.35)",
  scrimBottom: "rgba(10, 10, 10, 0.96)",
} as const;

export const VIDEO_WIDTH = 1080;
export const VIDEO_HEIGHT = 1920;
export const FPS = 30;
export const TRANSITION_FRAMES = 12;
