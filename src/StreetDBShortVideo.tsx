import React from "react";
import {
  AbsoluteFill,
  Audio,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { fade } from "@remotion/transitions/fade";
import {
  ArchiveGridBackground,
  KenBurnsPhoto,
  SubtitleBar,
  TopArchiveHeader,
  VerifiedBadgeSvg,
} from "./components";
import { COLORS, FONTS, TRANSITION_FRAMES } from "./tokens";
import type { RenderScene, StreetDBShortVideoProps } from "./types";

const SceneContent: React.FC<{
  scene: RenderScene;
  totalScenes: number;
  props: StreetDBShortVideoProps;
}> = ({ scene, totalScenes, props }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const reveal = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 120 },
  });
  const slideUp = interpolate(reveal, [0, 1], [34, 0]);
  const fadeIn = interpolate(reveal, [0, 1], [0, 1]);

  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {/* Per-scene voiceover */}
      {scene.audioSrc ? (
        <Audio
          src={
            /^https?:\/\//i.test(scene.audioSrc)
              ? scene.audioSrc
              : staticFile(scene.audioSrc)
          }
          volume={1.0}
        />
      ) : null}

      {scene.layout === "hook" && (
        <AbsoluteFill>
          <KenBurnsPhoto
            src={scene.imageSrc}
            motion={scene.motion}
            durationInFrames={scene.durationInFrames}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(180deg, ${COLORS.scrimTop} 0%, ${COLORS.scrimMid} 36%, rgba(10,10,10,0.86) 72%, ${COLORS.scrimBottom} 100%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 56,
              right: 56,
              bottom: 390,
              opacity: fadeIn,
              transform: `translateY(${slideUp}px)`,
            }}
          >
            <div
              style={{
                display: "inline-block",
                fontFamily: FONTS.mono,
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: COLORS.accent,
                textTransform: "uppercase",
                marginBottom: 18,
              }}
            >
              {scene.kicker}
            </div>
            <div
              style={{
                borderLeft: `8px solid ${COLORS.accent}`,
                paddingLeft: 28,
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 76,
                  lineHeight: 1.04,
                  fontWeight: 700,
                  color: COLORS.ink,
                  letterSpacing: "-0.03em",
                }}
              >
                {scene.headline}
              </div>
              {scene.body ? (
                <div
                  style={{
                    marginTop: 22,
                    fontFamily: FONTS.sans,
                    fontSize: 32,
                    lineHeight: 1.4,
                    color: COLORS.muted,
                    fontWeight: 500,
                  }}
                >
                  {scene.body}
                </div>
              ) : null}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {scene.layout === "fact" && (
        <AbsoluteFill>
          <ArchiveGridBackground />
          {/* Top media frame */}
          <div
            style={{
              position: "absolute",
              top: 164,
              left: 56,
              right: 56,
              height: 820,
              borderRadius: 20,
              overflow: "hidden",
              border: `1px solid ${COLORS.border}`,
            }}
          >
            <KenBurnsPhoto
              src={scene.imageSrc}
              motion={scene.motion}
              durationInFrames={scene.durationInFrames}
            />
            {scene.highlightBadge ? (
              <div
                style={{
                  position: "absolute",
                  bottom: 24,
                  left: 24,
                  backgroundColor: COLORS.accent,
                  color: COLORS.bg,
                  fontFamily: FONTS.mono,
                  fontWeight: 700,
                  fontSize: 22,
                  padding: "10px 20px",
                  borderRadius: 8,
                  letterSpacing: "0.06em",
                  textTransform: "uppercase",
                }}
              >
                {scene.highlightBadge}
              </div>
            ) : null}
          </div>

          {/* Bottom verified fact card */}
          <div
            style={{
              position: "absolute",
              top: 1020,
              left: 56,
              right: 56,
              opacity: fadeIn,
              transform: `translateY(${slideUp}px)`,
              backgroundColor: COLORS.surface,
              border: `1px solid ${COLORS.accentBorder}`,
              borderRadius: 20,
              padding: "34px 36px",
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 20,
                fontWeight: 700,
                color: COLORS.accent,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: 14,
              }}
            >
              {scene.kicker}
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 52,
                lineHeight: 1.12,
                fontWeight: 700,
                color: COLORS.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {scene.headline}
            </div>
            {scene.body ? (
              <div
                style={{
                  marginTop: 16,
                  fontFamily: FONTS.sans,
                  fontSize: 28,
                  lineHeight: 1.42,
                  color: COLORS.muted,
                }}
              >
                {scene.body}
              </div>
            ) : null}
          </div>
        </AbsoluteFill>
      )}

      {scene.layout === "profile" && (
        <AbsoluteFill>
          <KenBurnsPhoto
            src={scene.imageSrc}
            motion={scene.motion}
            durationInFrames={scene.durationInFrames}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background: `linear-gradient(180deg, rgba(10,10,10,0.82) 0%, rgba(10,10,10,0.22) 32%, rgba(10,10,10,0.88) 70%, ${COLORS.scrimBottom} 100%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 56,
              right: 56,
              bottom: 390,
              opacity: fadeIn,
              transform: `translateY(${slideUp}px)`,
            }}
          >
            {scene.highlightBadge ? (
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 10,
                  backgroundColor: COLORS.accentDim,
                  border: `1px solid ${COLORS.accentBorder}`,
                  color: COLORS.accent,
                  fontFamily: FONTS.mono,
                  fontSize: 21,
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  padding: "10px 18px",
                  borderRadius: 8,
                  marginBottom: 18,
                }}
              >
                <span>{scene.highlightBadge}</span>
              </div>
            ) : null}
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 20,
                color: COLORS.muted,
                letterSpacing: "0.14em",
                textTransform: "uppercase",
                marginBottom: 10,
              }}
            >
              {scene.kicker}
            </div>
            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 58,
                lineHeight: 1.1,
                fontWeight: 700,
                color: COLORS.ink,
                letterSpacing: "-0.02em",
              }}
            >
              {scene.headline}
            </div>
            {scene.body ? (
              <div
                style={{
                  marginTop: 18,
                  fontFamily: FONTS.sans,
                  fontSize: 30,
                  lineHeight: 1.42,
                  color: COLORS.muted,
                }}
              >
                {scene.body}
              </div>
            ) : null}
          </div>
        </AbsoluteFill>
      )}

      {scene.layout === "split" && (
        <AbsoluteFill>
          <ArchiveGridBackground />
          <div
            style={{
              position: "absolute",
              top: 164,
              left: 56,
              right: 56,
              display: "flex",
              flexDirection: "column",
              gap: 24,
            }}
          >
            <div
              style={{
                height: 520,
                borderRadius: 18,
                overflow: "hidden",
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <KenBurnsPhoto
                src={scene.imageSrc}
                motion="zoom-in"
                durationInFrames={scene.durationInFrames}
              />
            </div>

            <div
              style={{
                backgroundColor: COLORS.surface,
                border: `1px solid ${COLORS.accentBorder}`,
                borderRadius: 16,
                padding: "24px 30px",
                opacity: fadeIn,
                transform: `translateY(${slideUp}px)`,
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 19,
                  color: COLORS.accent,
                  letterSpacing: "0.12em",
                  textTransform: "uppercase",
                  marginBottom: 8,
                }}
              >
                {scene.kicker}
              </div>
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 44,
                  lineHeight: 1.14,
                  fontWeight: 700,
                  color: COLORS.ink,
                }}
              >
                {scene.headline}
              </div>
            </div>

            <div
              style={{
                height: 520,
                borderRadius: 18,
                overflow: "hidden",
                border: `1px solid ${COLORS.border}`,
              }}
            >
              <KenBurnsPhoto
                src={scene.secondaryImageSrc || scene.imageSrc}
                motion="pan-right"
                durationInFrames={scene.durationInFrames}
              />
            </div>
          </div>
        </AbsoluteFill>
      )}

      {scene.layout === "outro" && (
        <AbsoluteFill>
          <KenBurnsPhoto
            src={scene.imageSrc}
            motion="zoom-out"
            durationInFrames={scene.durationInFrames}
            style={{ opacity: 0.25 }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 50% 35%, rgba(185, 255, 75, 0.14) 0%, rgba(10, 10, 10, 0.96) 65%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 72px 240px",
              textAlign: "center",
              opacity: fadeIn,
              transform: `translateY(${slideUp}px)`,
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 14,
                backgroundColor: COLORS.accent,
                color: COLORS.bg,
                fontFamily: FONTS.display,
                fontWeight: 700,
                fontSize: 34,
                letterSpacing: "0.1em",
                padding: "16px 32px",
                borderRadius: 10,
                marginBottom: 42,
              }}
            >
              <span>STREETDB VIETNAM</span>
              {props.verified ? <VerifiedBadgeSvg size={28} /> : null}
            </div>

            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 68,
                lineHeight: 1.08,
                fontWeight: 700,
                color: COLORS.ink,
                letterSpacing: "-0.03em",
              }}
            >
              {scene.headline}
            </div>

            <div
              style={{
                marginTop: 28,
                fontFamily: FONTS.sans,
                fontSize: 32,
                lineHeight: 1.45,
                color: COLORS.muted,
                maxWidth: 820,
              }}
            >
              {scene.body}
            </div>

            <div
              style={{
                marginTop: 48,
                border: `2px solid ${COLORS.accent}`,
                backgroundColor: COLORS.accentDim,
                color: COLORS.accent,
                fontFamily: FONTS.mono,
                fontSize: 28,
                fontWeight: 700,
                letterSpacing: "0.06em",
                padding: "18px 36px",
                borderRadius: 12,
              }}
            >
              {props.publicUrlDisplay}
            </div>
          </div>
        </AbsoluteFill>
      )}

      <TopArchiveHeader
        entityTypeLabel={props.entityTypeLabel}
        cityLabel={props.cityLabel}
        verified={props.verified}
        sceneNumber={scene.sceneNumber}
        totalScenes={totalScenes}
      />

      <SubtitleBar
        subtitle={scene.subtitle}
        publicUrlDisplay={props.publicUrlDisplay}
      />
    </AbsoluteFill>
  );
};

export const StreetDBShortVideo: React.FC<StreetDBShortVideoProps> = (
  props,
) => {
  return (
    <AbsoluteFill style={{ backgroundColor: COLORS.bg }}>
      {/* Soft copyright-clean ambient hip-hop archive bed */}
      {props.ambientAudioSrc ? (
        <Audio
          src={
            /^https?:\/\//i.test(props.ambientAudioSrc)
              ? props.ambientAudioSrc
              : staticFile(props.ambientAudioSrc)
          }
          volume={0.14}
          loop
        />
      ) : null}

      <TransitionSeries>
        {props.scenes.map((scene, idx) => (
          <React.Fragment key={scene.id || idx}>
            <TransitionSeries.Sequence
              durationInFrames={scene.durationInFrames}
            >
              <SceneContent
                scene={scene}
                totalScenes={props.scenes.length}
                props={props}
              />
            </TransitionSeries.Sequence>
            {idx < props.scenes.length - 1 ? (
              <TransitionSeries.Transition
                presentation={fade()}
                timing={linearTiming({ durationInFrames: TRANSITION_FRAMES })}
              />
            ) : null}
          </React.Fragment>
        ))}
      </TransitionSeries>
    </AbsoluteFill>
  );
};
