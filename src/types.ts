import { z } from "zod";
import { FPS, TRANSITION_FRAMES } from "./tokens";

export { FPS, TRANSITION_FRAMES };

export const RenderSceneSchema = z.object({
  id: z.string(),
  sceneNumber: z.number().int().min(1),
  layout: z.enum(["hook", "fact", "profile", "split", "outro"]),
  kicker: z.string(),
  headline: z.string(),
  body: z.string(),
  voiceover: z.string(),
  subtitle: z.string(),
  highlightBadge: z.string().nullable().optional(),
  imageSrc: z.string().nullable().optional(),
  secondaryImageSrc: z.string().nullable().optional(),
  audioSrc: z.string().nullable().optional(),
  durationInFrames: z.number().int().min(60).max(600),
  motion: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right"]),
});

export type RenderScene = z.infer<typeof RenderSceneSchema>;

export const StreetDBShortVideoPropsSchema = z.object({
  jobId: z.string(),
  locale: z.enum(["vi", "en"]),
  entityTypeLabel: z.string(),
  entityName: z.string(),
  cityLabel: z.string().nullable().optional(),
  verified: z.boolean(),
  publicUrlDisplay: z.string(),
  ambientAudioSrc: z.string().nullable().optional(),
  scenes: z.array(RenderSceneSchema).min(1),
});

export type StreetDBShortVideoProps = z.infer<
  typeof StreetDBShortVideoPropsSchema
>;

export function calculateTotalFrames(scenes: RenderScene[]): number {
  if (!scenes.length) return FPS * 10;
  const raw = scenes.reduce((acc, s) => acc + s.durationInFrames, 0);
  const overlap = Math.max(0, scenes.length - 1) * TRANSITION_FRAMES;
  return Math.max(FPS * 5, raw - overlap);
}
