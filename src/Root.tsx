import React from "react";
import { Composition } from "remotion";
import { StreetDBShortVideo } from "./StreetDBShortVideo";
import {
  FPS,
  StreetDBShortVideoPropsSchema,
  calculateTotalFrames,
  type StreetDBShortVideoProps,
} from "./types";

const DEFAULT_PROPS: StreetDBShortVideoProps = {
  jobId: "preview-default",
  locale: "vi",
  entityTypeLabel: "STREET ARCHIVE",
  entityName: "StreetDB Vietnam",
  cityLabel: "Việt Nam",
  verified: true,
  publicUrlDisplay: "streetdb.vn",
  ambientAudioSrc: null,
  scenes: [
    {
      id: "scene-1",
      sceneNumber: 1,
      layout: "hook",
      kicker: "VIETNAM STREET CULTURE ARCHIVE",
      headline: "StreetDB Vietnam",
      body: "Cơ sở dữ liệu lưu trữ văn hoá đường phố Việt Nam.",
      voiceover:
        "Khám phá hồ sơ nghệ sĩ, crew, sự kiện và tác phẩm văn hoá đường phố Việt Nam trên StreetDB.",
      subtitle:
        "Khám phá hồ sơ văn hoá đường phố Việt Nam đã xác thực trên StreetDB.",
      highlightBadge: "VERIFIED ARCHIVE",
      imageSrc: null,
      secondaryImageSrc: null,
      audioSrc: null,
      durationInFrames: 150,
      motion: "zoom-in",
    },
    {
      id: "scene-2",
      sceneNumber: 2,
      layout: "outro",
      kicker: "STREETDB.VN",
      headline: "Khám Phá Hồ Sơ Đầy Đủ",
      body: "Xem lịch sử hoạt động, giải thưởng và đóng góp dữ liệu cộng đồng tại streetdb.vn.",
      voiceover: "Truy cập streetdb.vn để xem hồ sơ đầy đủ ngay hôm nay.",
      subtitle: "Truy cập streetdb.vn để khám phá hồ sơ đầy đủ.",
      highlightBadge: null,
      imageSrc: null,
      secondaryImageSrc: null,
      audioSrc: null,
      durationInFrames: 150,
      motion: "zoom-out",
    },
  ],
};

export const RemotionRoot: React.FC = () => {
  return (
    <Composition
      id="StreetDBShortVideo"
      component={StreetDBShortVideo}
      schema={StreetDBShortVideoPropsSchema}
      defaultProps={DEFAULT_PROPS}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={calculateTotalFrames(DEFAULT_PROPS.scenes)}
      calculateMetadata={({ props }) => ({
        durationInFrames: calculateTotalFrames(props.scenes),
        fps: FPS,
        width: 1080,
        height: 1920,
      })}
    />
  );
};
