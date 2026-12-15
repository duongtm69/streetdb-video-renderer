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
            backgroundColor: "rgba(10, 10, 10, 0.84)",
            border: `1px solid ${COLORS.border}`,
            padding: "10px 18px",
            borderRadius: 10,
            display: "flex",
            alignItems: "center",
          }}
        >
          <Img
            src={staticFile("logo.png")}
            style={{
              height: 36,
              width: "auto",
              objectFit: "contain",
            }}
          />
        </div>
        <div
          style={{
            backgroundColor: "rgba(10, 10, 10, 0.78)",
            border: `1px solid ${COLORS.border}`,
            color: COLORS.ink,
            fontFamily: FONTS.mono,
            fontSize: 18,
            letterSpacing: "0.08em",
            padding: "10px 16px",
            borderRadius: 10,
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
          objectPosition: "center 20%",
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
        height: 216,
        zIndex: 25,
        opacity,
        transform: `translateY(${translateY}px)`,
        display: "flex",
        alignItems: "flex-end",
      }}
    >
      <div
        style={{
          width: "100%",
          maxHeight: 216,
          overflow: "hidden",
          backgroundColor: "rgba(10, 10, 10, 0.9)",
          border: `1px solid ${COLORS.border}`,
          borderLeft: `6px solid ${COLORS.accent}`,
          borderRadius: 14,
          padding: "20px 26px",
          backdropFilter: "blur(8px)",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            fontFamily: FONTS.sans,
            fontSize: 30,
            lineHeight: 1.35,
            fontWeight: 600,
            color: COLORS.ink,
            letterSpacing: "-0.01em",
            display: "-webkit-box",
            WebkitLineClamp: 3,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
        >
          {subtitle}
        </div>
        <div
          style={{
            marginTop: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontFamily: FONTS.mono,
            fontSize: 17,
            color: COLORS.muted,
            letterSpacing: "0.04em",
          }}
        >
          <span style={{ textTransform: "uppercase" }}>STREETDB.VN</span>
          <span style={{ color: COLORS.accent, fontWeight: 700 }}>
            {publicUrlDisplay}
          </span>
        </div>
      </div>
    </div>
  );
};
