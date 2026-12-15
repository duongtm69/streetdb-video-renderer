import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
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

/**
 * Shared locked lower editorial card (y: 1052..1520) — mathematically isolated
 * BELOW the photo zone (y: 168..1028) and ABOVE the subtitle bar (y: 1592..1808).
 * Guarantees zero overlap and zero text cutting across images on every frame.
 */
const LowerArchiveCard: React.FC<{
  kicker: string;
  headline: string;
  body?: string;
  badge?: string | null;
  fadeIn: number;
  slideUp: number;
}> = ({ kicker, headline, body, badge, fadeIn, slideUp }) => (
  <div
    style={{
      position: "absolute",
      top: 1052,
      left: 52,
      right: 52,
      height: 468,
      overflow: "hidden",
      boxSizing: "border-box",
      opacity: fadeIn,
      transform: `translateY(${slideUp}px)`,
      backgroundColor: COLORS.surface,
      border: `1px solid ${COLORS.accentBorder}`,
      borderLeft: `8px solid ${COLORS.accent}`,
      borderRadius: 20,
      padding: "32px 36px",
      display: "flex",
      flexDirection: "column",
      justifyContent: "center",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 16,
        marginBottom: 14,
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
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {kicker}
      </div>
      {badge ? (
        <div
          style={{
            backgroundColor: COLORS.accentDim,
            border: `1px solid ${COLORS.accentBorder}`,
            color: COLORS.accent,
            fontFamily: FONTS.mono,
            fontSize: 17,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            padding: "6px 14px",
            borderRadius: 8,
            whiteSpace: "nowrap",
            flexShrink: 0,
          }}
        >
          {badge}
        </div>
      ) : null}
    </div>

    <div
      style={{
        fontFamily: FONTS.display,
        fontSize: 48,
        lineHeight: 1.12,
        fontWeight: 700,
        color: COLORS.ink,
        letterSpacing: "-0.02em",
        display: "-webkit-box",
        WebkitLineClamp: 2,
        WebkitBoxOrient: "vertical",
        overflow: "hidden",
      }}
    >
      {headline}
    </div>

    {body ? (
      <div
        style={{
          marginTop: 18,
          fontFamily: FONTS.sans,
          fontSize: 27,
          lineHeight: 1.4,
          color: COLORS.muted,
          display: "-webkit-box",
          WebkitLineClamp: 4,
          WebkitBoxOrient: "vertical",
          overflow: "hidden",
        }}
      >
        {body}
      </div>
    ) : null}
  </div>
);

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
  const slideUp = interpolate(reveal, [0, 1], [28, 0]);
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

      {/* HOOK: Full-bleed portrait opener with text strictly locked in lower safe band (y: 1180..1536) */}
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
              background:
                "linear-gradient(180deg, rgba(10,10,10,0.72) 0%, rgba(10,10,10,0.08) 20%, rgba(10,10,10,0.08) 54%, rgba(10,10,10,0.92) 74%, rgba(10,10,10,0.98) 100%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: 52,
              right: 52,
              top: 1180,
              height: 356,
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              opacity: fadeIn,
              transform: `translateY(${slideUp}px)`,
            }}
          >
            <div
              style={{
                fontFamily: FONTS.mono,
                fontSize: 21,
                fontWeight: 700,
                letterSpacing: "0.14em",
                color: COLORS.accent,
                textTransform: "uppercase",
                marginBottom: 14,
              }}
            >
              {scene.kicker}
            </div>
            <div
              style={{
                borderLeft: `8px solid ${COLORS.accent}`,
                paddingLeft: 26,
              }}
            >
              <div
                style={{
                  fontFamily: FONTS.display,
                  fontSize: 72,
                  lineHeight: 1.05,
                  fontWeight: 700,
                  color: COLORS.ink,
                  letterSpacing: "-0.03em",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                }}
              >
                {scene.headline}
              </div>
              {scene.body ? (
                <div
                  style={{
                    marginTop: 16,
                    fontFamily: FONTS.sans,
                    fontSize: 30,
                    lineHeight: 1.36,
                    color: COLORS.muted,
                    fontWeight: 500,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}
                >
                  {scene.body}
                </div>
              ) : null}
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* FACT & PROFILE: Unobstructed top photo frame (y: 168..1028) + locked lower card (y: 1052..1520) */}
      {(scene.layout === "fact" || scene.layout === "profile") && (
        <AbsoluteFill>
          <ArchiveGridBackground />
          <div
            style={{
              position: "absolute",
              top: 168,
              left: 52,
              right: 52,
              height: 860,
              borderRadius: 20,
              overflow: "hidden",
              border: `1px solid ${COLORS.border}`,
              backgroundColor: COLORS.surface,
            }}
          >
            <KenBurnsPhoto
              src={scene.imageSrc}
              motion={scene.motion}
              durationInFrames={scene.durationInFrames}
            />
          </div>

          <LowerArchiveCard
            kicker={scene.kicker}
            headline={scene.headline}
            body={scene.body}
            badge={scene.highlightBadge}
            fadeIn={fadeIn}
            slideUp={slideUp}
          />
        </AbsoluteFill>
      )}

      {/* SPLIT: Side-by-side 2-column photo gallery (y: 168..1028) + locked lower card (y: 1052..1520) — ZERO text cutting across photos */}
      {scene.layout === "split" && (
        <AbsoluteFill>
          <ArchiveGridBackground />
          <div
            style={{
              position: "absolute",
              top: 168,
              left: 52,
              right: 52,
              height: 860,
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 18,
            }}
          >
            <div
              style={{
                height: "100%",
                borderRadius: 20,
                overflow: "hidden",
                border: `1px solid ${COLORS.border}`,
                backgroundColor: COLORS.surface,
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
                height: "100%",
                borderRadius: 20,
                overflow: "hidden",
                border: `1px solid ${COLORS.border}`,
                backgroundColor: COLORS.surface,
              }}
            >
              <KenBurnsPhoto
                src={scene.secondaryImageSrc || scene.imageSrc}
                motion="zoom-out"
                durationInFrames={scene.durationInFrames}
              />
            </div>
          </div>

          <LowerArchiveCard
            kicker={scene.kicker}
            headline={scene.headline}
            body={scene.body}
            badge={scene.highlightBadge}
            fadeIn={fadeIn}
            slideUp={slideUp}
          />
        </AbsoluteFill>
      )}

      {/* OUTRO: Centered Official StreetDB Logo + Exact Canonical Profile URL */}
      {scene.layout === "outro" && (
        <AbsoluteFill>
          <KenBurnsPhoto
            src={scene.imageSrc}
            motion="zoom-out"
            durationInFrames={scene.durationInFrames}
            style={{ opacity: 0.16 }}
          />
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at 50% 38%, rgba(185, 255, 75, 0.14) 0%, rgba(10, 10, 10, 0.96) 65%)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: 260,
              bottom: 360,
              left: 64,
              right: 64,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              textAlign: "center",
              opacity: fadeIn,
              transform: `translateY(${slideUp}px)`,
            }}
          >
            <div
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 18,
                backgroundColor: "rgba(10, 10, 10, 0.88)",
                border: `1.5px solid ${COLORS.accentBorder}`,
                padding: "22px 42px",
                borderRadius: 16,
                marginBottom: 42,
              }}
            >
              <Img
                src={staticFile("logo.png")}
                style={{
                  height: 76,
                  width: "auto",
                  objectFit: "contain",
                }}
              />
              {props.verified ? <VerifiedBadgeSvg size={32} /> : null}
            </div>

            <div
              style={{
                fontFamily: FONTS.display,
                fontSize: 64,
                lineHeight: 1.08,
                fontWeight: 700,
                color: COLORS.ink,
                letterSpacing: "-0.03em",
                display: "-webkit-box",
                WebkitLineClamp: 2,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {scene.headline}
            </div>

            <div
              style={{
                marginTop: 24,
                fontFamily: FONTS.sans,
                fontSize: 30,
                lineHeight: 1.42,
                color: COLORS.muted,
                maxWidth: 820,
              }}
            >
              {scene.body}
            </div>

            <div
              style={{
                marginTop: 42,
                border: `2px solid ${COLORS.accent}`,
                backgroundColor: COLORS.accentDim,
                color: COLORS.accent,
                fontFamily: FONTS.mono,
                fontSize: 27,
                fontWeight: 700,
                letterSpacing: "0.04em",
                padding: "18px 34px",
                borderRadius: 12,
                maxWidth: "100%",
                wordBreak: "break-word",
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
