import React from "react";
import {
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COLORS, FONTS } from "./tokens";

export const ArchiveGridBackground: React.FC = () => (
  <div
    style={{
      position: "absolute",
      inset: 0,
      backgroundColor: COLORS.bg,
      backgroundImage:
        "radial-gradient(rgba(185, 255, 75, 0.08) 1px, transparent 1px)",
      backgroundSize: "36px 36px",
    }}
  />
);

export const VerifiedBadgeSvg: React.FC<{ size?: number }> = ({
  size = 24,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    style={{ flexShrink: 0 }}
  >
    <circle cx="12" cy="12" r="10.5" fill={COLORS.accent} />
    <path
      d="M7.5 12.2L10.6 15.3L16.8 9.1"
      stroke={COLORS.bg}
      strokeWidth="2.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const TopArchiveHeader: React.FC<{
  entityTypeLabel: string;
  cityLabel?: string | null;
  verified?: boolean;
  sceneNumber: number;
  totalScenes: number;
}> = ({ entityTypeLabel, cityLabel, verified, sceneNumber, totalScenes }) => {
  return (
    <div
      style={{
        position: "absolute",
        top: 64,
        left: 56,
        right: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        zIndex: 20,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <div
          style={{
            backgroundColor: COLORS.accent,
            color: COLORS.bg,
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: 22,
            letterSpacing: "0.08em",
            padding: "8px 16px",
            borderRadius: 6,
            textTransform: "uppercase",
          }}
        >
          STREETDB
        </div>
        <div
          style={{
            backgroundColor: "rgba(10, 10, 10, 0.72)",
            border: `1px solid ${COLORS.border}`,
            color: COLORS.ink,
            fontFamily: FONTS.mono,
            fontSize: 18,
            letterSpacing: "0.08em",
            padding: "8px 16px",
            borderRadius: 6,
            textTransform: "uppercase",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span>{entityTypeLabel}</span>
          {cityLabel ? (
            <span style={{ color: COLORS.accent }}>· {cityLabel}</span>
          ) : null}
          {verified ? <VerifiedBadgeSvg size={20} /> : null}
        </div>
      </div>

      {/* Scene progress ticks */}
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {Array.from({ length: totalScenes }).map((_, idx) => {
          const active = idx + 1 === sceneNumber;
          const past = idx + 1 < sceneNumber;
          return (
            <div
              key={idx}
              style={{
                width: active ? 32 : 12,
                height: 6,
                borderRadius: 3,
                backgroundColor: active
                  ? COLORS.accent
                  : past
                    ? "rgba(185, 255, 75, 0.45)"
                    : "rgba(255, 255, 255, 0.22)",
              }}
            />
          );
        })}
      </div>
    </div>
  );
};

export const KenBurnsPhoto: React.FC<{
  src?: string | null;
  motion: "zoom-in" | "zoom-out" | "pan-left" | "pan-right";
  durationInFrames: number;
  style?: React.CSSProperties;
}> = ({ src, motion, durationInFrames, style }) => {
  const frame = useCurrentFrame();
  const progress = interpolate(frame, [0, durationInFrames], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  let scale = 1.06;
  let tx = 0;
  if (motion === "zoom-in") {
    scale = interpolate(progress, [0, 1], [1.0, 1.12]);
  } else if (motion === "zoom-out") {
    scale = interpolate(progress, [0, 1], [1.14, 1.02]);
  } else if (motion === "pan-left") {
    scale = 1.12;
    tx = interpolate(progress, [0, 1], [28, -28]);
  } else if (motion === "pan-right") {
    scale = 1.12;
    tx = interpolate(progress, [0, 1], [-28, 28]);
  }

  if (!src) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          background:
            "linear-gradient(145deg, #141414 0%, #0a0a0a 60%, #16200b 100%)",
          ...style,
        }}
      />
    );
  }

  const resolvedSrc = /^https?:\/\//i.test(src) ? src : staticFile(src);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        overflow: "hidden",
        position: "relative",
        ...style,
      }}
    >
      <Img
        src={resolvedSrc}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${scale}) translate3d(${tx}px, 0, 0)`,
        }}
      />
    </div>
  );
};

export const SubtitleBar: React.FC<{
  subtitle: string;
  publicUrlDisplay: string;
}> = ({ subtitle, publicUrlDisplay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 140 },
  });
  const translateY = interpolate(enter, [0, 1], [24, 0]);
  const opacity = interpolate(enter, [0, 1], [0, 1]);

  if (!subtitle.trim()) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 52,
        right: 52,
        bottom: 112,
        zIndex: 25,
        opacity,
        transform: `translateY(${translateY}px)`,
      }}
    >
      <div
        style={{
          backgroundColor: "rgba(10, 10, 10, 0.86)",
          border: `1px solid ${COLORS.border}`,
          borderLeft: `6px solid ${COLORS.accent}`,
          borderRadius: 14,
          padding: "22px 28px",
          backdropFilter: "blur(8px)",
        }}
      >
        <div
          style={{
            fontFamily: FONTS.sans,
            fontSize: 33,
            lineHeight: 1.38,
            fontWeight: 600,
            color: COLORS.ink,
            letterSpacing: "-0.01em",
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            marginTop: 14,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: FONTS.mono,
            fontSize: 18,
            color: COLORS.muted,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
          }}
        >
          <span>VIETNAM STREET CULTURE ARCHIVE</span>
          <span style={{ color: COLORS.accent }}>{publicUrlDisplay}</span>
        </div>
      </div>
    </div>
  );
};
