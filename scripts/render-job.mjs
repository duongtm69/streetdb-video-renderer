#!/usr/bin/env node
/**
 * StreetDB Short Video 9:16 Production Render Runner
 *
 * End-to-end pipeline executed inside GitHub Actions (Public repo — zero VPS RAM):
 *   1. Fetch grounded entity bundle from GET /api/internal/social-video/source
 *   2. Generate strict-grounded 5-scene storyboard via Gemini 2.5 Flash (+ deterministic fallback)
 *   3. Synthesize Vietnamese / English voiceover (Gemini TTS -> Google Cloud TTS -> gTTS -> silent)
 *   4. Download real entity photos from R2 + generate copyright-clean dark lo-fi ambient WAV
 *   5. Render 1080x1920 H.264/AAC MP4 + JPEG cover via Remotion CLI
 *   6. Upload to Cloudflare R2 under `social-videos/...`
 *   7. Report callback to POST /api/webhooks/social-video/rendered
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { z } from "zod";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const RUNTIME_DIR = path.join(ROOT_DIR, "public", "runtime");
const OUT_DIR = path.join(ROOT_DIR, "out");

const FPS = 30;
const TRANSITION_FRAMES = 12;

const JOB_ID = (process.env.JOB_ID || "").trim();
const API_BASE_URL = (process.env.API_BASE_URL || "").trim().replace(/\/+$/, "");
const INTERNAL_RENDER_TOKEN = (process.env.INTERNAL_RENDER_TOKEN || "").trim();
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const GOOGLE_CLOUD_TTS_API_KEY = (
  process.env.GOOGLE_CLOUD_TTS_API_KEY || ""
).trim();
const SKIP_UPLOAD = process.env.SKIP_UPLOAD === "1";
const LOCAL_SOURCE_FILE = (process.env.LOCAL_SOURCE_FILE || "").trim();

const GITHUB_RUN_ID = (process.env.GITHUB_RUN_ID || "").trim() || null;
const GITHUB_RUN_URL =
  process.env.GITHUB_SERVER_URL &&
  process.env.GITHUB_REPOSITORY &&
  process.env.GITHUB_RUN_ID
    ? `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
    : null;

// ─── Text Cleaning (Zero raw emojis in video overlays) ───────────────────────

const EMOJI_REGEX =
  /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu;

function cleanOverlayText(value, maxLen = 220) {
  const cleaned = String(value || "")
    .replace(EMOJI_REGEX, "")
    .replace(/\s+/g, " ")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function cleanMultilineText(value, maxLen = 2000) {
  const cleaned = String(value || "")
    .replace(/\r\n?/g, "\n")
    .replace(EMOJI_REGEX, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (cleaned.length <= maxLen) return cleaned;
  return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

function splitSentences(text) {
  return String(text || "")
    .replace(/\r\n?/g, " ")
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 20);
}

// ─── Storyboard Zod Schema (Matches StreetDB API callback contract) ──────────

const SceneSchema = z.object({
  id: z.string().min(1).max(60),
  layout: z.enum(["hook", "fact", "profile", "split", "outro"]),
  kicker: z.string().max(120),
  headline: z.string().max(240),
  body: z.string().max(500),
  voiceover: z.string().max(800),
  subtitle: z.string().max(300),
  mediaIndex: z.number().int().min(0).max(20),
  durationSec: z.number().min(2).max(20),
  highlightBadge: z.string().max(100).nullable().optional(),
  motion: z.enum(["zoom-in", "zoom-out", "pan-left", "pan-right"]).optional(),
});

const CaptionsSchema = z.object({
  tiktok: z.string().max(2200),
  youtubeTitle: z.string().max(120),
  youtubeDescription: z.string().max(4000),
  instagramReel: z.string().max(2200),
  facebookReel: z.string().max(2200),
  storyText: z.string().max(200),
});

const StoryboardSchema = z.object({
  title: z.string().max(200),
  hook: z.string().max(300),
  cta: z.string().max(200),
  locale: z.enum(["vi", "en"]),
  musicMood: z.enum(["boombap-lofi", "dark-trap", "ambient-archive"]),
  scenes: z.array(SceneSchema).min(3).max(7),
  captions: CaptionsSchema,
});

// ─── Step 1: Fetch Grounded Source Bundle ────────────────────────────────────

async function fetchSourceBundle() {
  if (LOCAL_SOURCE_FILE) {
    const raw = fs.readFileSync(LOCAL_SOURCE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return parsed.data || parsed;
  }

  if (!JOB_ID || !API_BASE_URL || !INTERNAL_RENDER_TOKEN) {
    throw new Error(
      "Missing JOB_ID, API_BASE_URL, or INTERNAL_RENDER_TOKEN environment variables",
    );
  }

  const url = `${API_BASE_URL}/api/internal/social-video/source?jobId=${encodeURIComponent(JOB_ID)}`;
  const res = await fetch(url, {
    method: "GET",
    headers: {
      "X-Render-Token": INTERNAL_RENDER_TOKEN,
      Accept: "application/json",
      "User-Agent": "StreetDB-VideoRenderer/2.0",
    },
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `Failed fetching source bundle (HTTP ${res.status}): ${text.slice(0, 260)}`,
    );
  }
  const json = JSON.parse(text);
  if (!json?.ok || !json?.data) {
    throw new Error(json?.error || "Source API returned empty bundle");
  }
  return json.data;
}

// ─── Step 2: Grounded Storyboard (Gemini 2.5 Flash + Deterministic Fallback) ─

function buildDeterministicStoryboard(source) {
  const isEn = source.locale === "en";
  const displayName = cleanOverlayText(
    isEn ? source.nameEn || source.name : source.name,
    90,
  );
  const label = cleanOverlayText(
    isEn ? source.entityLabelEn : source.entityLabelVi,
    36,
  );
  const city = cleanOverlayText(source.city || "Việt Nam", 36);
  const shortDesc = cleanOverlayText(source.shortDescription || displayName, 200);
  const longSentences = splitSentences(
    cleanOverlayText(source.longDescription || "", 1500),
  );
  const facts = Array.isArray(source.verifiedFacts) ? source.verifiedFacts : [];
  const fact0 = facts[0];
  const fact1 = facts[1];
  const mediaCount = Math.max(1, (source.media || []).length);
  const pickIdx = (i) => i % mediaCount;

  const scenes = [
    {
      id: "scene-1",
      layout: "hook",
      kicker: `${label.toUpperCase()} · STREETDB ARCHIVE`,
      headline: displayName,
      body: cleanOverlayText(
        source.city ? `${label} · ${city}` : label,
        110,
      ),
      voiceover: cleanOverlayText(
        isEn
          ? `${displayName}, documented in the StreetDB Vietnam archive. ${shortDesc}`
          : `${displayName}, hồ sơ ${label.toLowerCase()} trên StreetDB Vietnam. ${shortDesc}`,
        220,
      ),
      subtitle: cleanOverlayText(
        isEn
          ? `${displayName} — ${shortDesc}`
          : `${displayName} — ${shortDesc}`,
        140,
      ),
      mediaIndex: pickIdx(0),
      durationSec: 6.5,
      highlightBadge: source.verified ? "VERIFIED" : label.toUpperCase(),
      motion: "zoom-in",
    },
    {
      id: "scene-2",
      layout: "fact",
      kicker: isEn ? "VERIFIED ARCHIVE FACT" : "DỮ LIỆU XÁC THỰC",
      headline: cleanOverlayText(
        fact0
          ? `${fact0.label}: ${fact0.value}`
          : isEn
            ? `Inside the story of ${displayName}`
            : `Dấu ấn của ${displayName}`,
        84,
      ),
      body: cleanOverlayText(longSentences[0] || shortDesc, 160),
      voiceover: cleanOverlayText(
        fact0
          ? isEn
            ? `${fact0.label}: ${fact0.value}. ${longSentences[0] || ""}`
            : `${fact0.label}: ${fact0.value}. ${longSentences[0] || ""}`
          : longSentences[0] || shortDesc,
        220,
      ),
      subtitle: cleanOverlayText(
        fact0 ? `${fact0.label}: ${fact0.value}` : longSentences[0] || shortDesc,
        140,
      ),
      mediaIndex: pickIdx(1),
      durationSec: 6.5,
      highlightBadge: cleanOverlayText(fact0?.value || city, 40),
      motion: "pan-left",
    },
    {
      id: "scene-3",
      layout: "profile",
      kicker: isEn ? "CULTURAL FOOTPRINT" : "HỒ SƠ VĂN HOÁ ĐƯỜNG PHỐ",
      headline: cleanOverlayText(
        fact1 ? fact1.value : displayName,
        84,
      ),
      body: cleanOverlayText(
        fact1
          ? fact1.label
          : longSentences[1] ||
              (isEn
                ? "Documented by the Vietnam street culture community."
                : "Được cộng đồng văn hoá đường phố Việt Nam lưu trữ và đối chiếu."),
        160,
      ),
      voiceover: cleanOverlayText(
        longSentences[1] ||
          (fact1
            ? `${fact1.label}: ${fact1.value}.`
            : isEn
              ? `Every milestone of ${displayName} is archived transparently on StreetDB Vietnam.`
              : `Mọi dấu mốc của ${displayName} được cộng đồng lưu trữ minh bạch trên StreetDB Vietnam.`),
        220,
      ),
      subtitle: cleanOverlayText(
        fact1
          ? `${fact1.label}: ${fact1.value}`
          : longSentences[1] || shortDesc,
        140,
      ),
      mediaIndex: pickIdx(2),
      durationSec: 6.0,
      highlightBadge: cleanOverlayText(
        source.verified ? "STREETDB VERIFIED" : city,
        40,
      ),
      motion: "zoom-out",
    },
    {
      id: "scene-4",
      layout: mediaCount >= 2 ? "split" : "profile",
      kicker: isEn ? "ARCHIVE GALLERY" : "TƯ LIỆU HÌNH ẢNH",
      headline: cleanOverlayText(
        isEn ? `Visual archive: ${displayName}` : `Tư liệu hình ảnh ${displayName}`,
        78,
      ),
      body: cleanOverlayText(longSentences[2] || shortDesc, 150),
      voiceover: cleanOverlayText(
        longSentences[2] ||
          (isEn
            ? `Explore full credits, timeline, and community records for ${displayName} on StreetDB.`
            : `Khám phá đầy đủ credits, dòng thời gian và tư liệu về ${displayName} tại StreetDB.`),
        220,
      ),
      subtitle: cleanOverlayText(
        isEn
          ? `Full credits, timeline & community records on StreetDB.`
          : `Xem đầy đủ credits, dòng thời gian và tư liệu tại StreetDB.`,
        140,
      ),
      mediaIndex: pickIdx(3),
      durationSec: 6.0,
      highlightBadge: cleanOverlayText(city, 40),
      motion: "pan-right",
    },
    {
      id: "scene-5",
      layout: "outro",
      kicker: "STREETDB VIETNAM",
      headline: displayName,
      body: isEn
        ? "Explore the full verified profile and contribute to Vietnam's street culture archive."
        : "Xem hồ sơ đầy đủ và cùng đóng góp tư liệu văn hoá đường phố Việt Nam.",
      voiceover: isEn
        ? `Visit streetdb.vn to explore the full profile of ${displayName}.`
        : `Truy cập streetdb.vn để xem hồ sơ đầy đủ của ${displayName} ngay hôm nay.`,
      subtitle: isEn
        ? `Full archive profile at streetdb.vn`
        : `Xem hồ sơ đầy đủ tại streetdb.vn`,
      mediaIndex: pickIdx(0),
      durationSec: 5.0,
      highlightBadge: null,
      motion: "zoom-out",
    },
  ];

  return {
    title: displayName,
    hook: scenes[0].headline,
    cta: isEn ? "Explore on streetdb.vn" : "Xem hồ sơ tại streetdb.vn",
    locale: isEn ? "en" : "vi",
    musicMood: "boombap-lofi",
    scenes,
    captions: source.defaultCaptions,
  };
}

async function generateGroundedStoryboard(source) {
  if (!GEMINI_API_KEY) {
    console.log(
      "[Director] GEMINI_API_KEY not set — using deterministic grounded storyboard.",
    );
    return buildDeterministicStoryboard(source);
  }

  const isEn = source.locale === "en";
  const mediaCount = Math.max(1, (source.media || []).length);

  const prompt = `You are the Creative Director for StreetDB Vietnam ("Vietnam Street Culture Archive" — documenting Vietnamese Hip-Hop, Street Dance, Street Sports, Local Streetwear Brands, Events, Works, and Cultural Spots).

Create a sharp, punchy 5-scene vertical 9:16 short video storyboard (~28–38 seconds total) in STRICT JSON using ONLY the grounded database facts below.

CRITICAL RULES:
1. STRICT GROUNDING: NEVER invent dates, awards, crew names, song titles, venues, or claims that are NOT in SOURCE JSON.
2. ZERO EMOJIS: Never include raw Unicode emojis in any field (headlines, kickers, voiceover, subtitles, or captions).
3. LANGUAGE: Write all fields in ${isEn ? "natural, punchy English" : "natural, authentic Vietnamese (street-culture editorial tone, respectful and factual)"}.
4. VOICEOVER PACING: Each scene voiceover must be 14–26 words (~4.5–7.5 seconds spoken). Keep subtitle crisp (<= 130 chars).
5. LAYOUT ORDER:
   - Scene 1: "hook"
   - Scene 2: "fact"
   - Scene 3: "profile"
   - Scene 4: "${mediaCount >= 2 ? "split" : "profile"}"
   - Scene 5: "outro"
6. MEDIA INDEX: mediaIndex must be an integer between 0 and ${mediaCount - 1}.

SOURCE JSON:
${JSON.stringify(
    {
      entityType: source.entityType,
      entityLabelVi: source.entityLabelVi,
      entityLabelEn: source.entityLabelEn,
      name: source.name,
      nameEn: source.nameEn,
      city: source.city,
      verified: source.verified,
      shortDescription: source.shortDescription,
      longDescription: (source.longDescription || "").slice(0, 1400),
      verifiedFacts: source.verifiedFacts,
      domains: source.domains,
      tags: source.tags,
      hashtags: source.hashtags,
      publicUrl: source.publicUrl,
      mediaCount,
    },
    null,
    2,
  )}

Return ONLY valid JSON matching:
{
  "title": "Short video title",
  "hook": "Opening hook line",
  "cta": "Short CTA mentioning streetdb.vn",
  "locale": "${isEn ? "en" : "vi"}",
  "musicMood": "boombap-lofi",
  "scenes": [
    {
      "id": "scene-1",
      "layout": "hook",
      "kicker": "SHORT UPPERCASE TAG",
      "headline": "Bold headline <= 72 chars",
      "body": "Supporting factual line <= 140 chars",
      "voiceover": "Spoken narration line",
      "subtitle": "On-screen subtitle <= 130 chars",
      "mediaIndex": 0,
      "durationSec": 6,
      "highlightBadge": "Short verified badge or null",
      "motion": "zoom-in"
    }
  ],
  "captions": {
    "tiktok": "Caption with hashtags, no emojis",
    "youtubeTitle": "Title <= 95 chars with #Shorts",
    "youtubeDescription": "Description with publicUrl and #Shorts",
    "instagramReel": "Caption with hashtags, no emojis",
    "facebookReel": "Caption with publicUrl and hashtags, no emojis",
    "storyText": "Short overlay <= 100 chars"
  }
}`;

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.35,
          responseMimeType: "application/json",
        },
      }),
    });
    if (!res.ok) {
      throw new Error(
        `Gemini HTTP ${res.status}: ${(await res.text()).slice(0, 240)}`,
      );
    }
    const json = await res.json();
    const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error("Gemini returned empty response");

    const parsed = StoryboardSchema.parse(JSON.parse(text));
    parsed.title = cleanOverlayText(parsed.title, 180);
    parsed.hook = cleanOverlayText(parsed.hook, 240);
    parsed.cta = cleanOverlayText(parsed.cta, 160);
    parsed.scenes = parsed.scenes.map((s, idx) => ({
      ...s,
      id: `scene-${idx + 1}`,
      kicker: cleanOverlayText(s.kicker, 64),
      headline: cleanOverlayText(s.headline, 92),
      body: cleanOverlayText(s.body, 180),
      voiceover: cleanOverlayText(s.voiceover, 260),
      subtitle: cleanOverlayText(s.subtitle, 150),
      mediaIndex: Math.abs(s.mediaIndex) % mediaCount,
      highlightBadge: s.highlightBadge
        ? cleanOverlayText(s.highlightBadge, 48)
        : null,
      motion:
        s.motion ||
        (["zoom-in", "pan-left", "zoom-out", "pan-right", "zoom-out"][idx] ??
          "zoom-in"),
    }));
    parsed.captions = {
      tiktok: cleanMultilineText(parsed.captions.tiktok, 2000),
      youtubeTitle: cleanOverlayText(parsed.captions.youtubeTitle, 98),
      youtubeDescription: cleanMultilineText(
        parsed.captions.youtubeDescription,
        3800,
      ),
      instagramReel: cleanMultilineText(parsed.captions.instagramReel, 2000),
      facebookReel: cleanMultilineText(parsed.captions.facebookReel, 2000),
      storyText: cleanOverlayText(parsed.captions.storyText, 120),
    };
    console.log("[Director] Generated grounded storyboard via Gemini 2.5 Flash.");
    return parsed;
  } catch (err) {
    console.warn(
      "[Director] Gemini failed, using deterministic grounded storyboard:",
      err instanceof Error ? err.message : String(err),
    );
    return buildDeterministicStoryboard(source);
  }
}

// ─── Step 3: 3-Tier TTS Voiceover (Gemini -> Google Cloud -> gTTS -> Silent) ─

function wrapPcmAsWav(
  pcmBuffer,
  sampleRate = 24000,
  channels = 1,
  bitsPerSample = 16,
) {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const dataSize = pcmBuffer.length;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + dataSize, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write("data", 36);
  header.writeUInt32LE(dataSize, 40);
  return Buffer.concat([header, pcmBuffer]);
}

function parseWavDurationSec(wavBuffer) {
  if (wavBuffer.length < 44) return 5.0;
  const sampleRate = wavBuffer.readUInt32LE(24) || 24000;
  const byteRate = wavBuffer.readUInt32LE(28) || sampleRate * 2;
  const dataSize = Math.max(0, wavBuffer.length - 44);
  return dataSize / byteRate;
}

function probeAudioDurationSec(filePath) {
  if (filePath.endsWith(".wav")) {
    return parseWavDurationSec(fs.readFileSync(filePath));
  }
  const probe = spawnSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  if (probe.status === 0) {
    const val = Number(String(probe.stdout).trim());
    if (Number.isFinite(val) && val > 0.5) return val;
  }
  const stat = fs.statSync(filePath);
  return Math.max(3.5, stat.size / 4200);
}

async function synthesizeWithGeminiTts(text, locale, outBasePath) {
  if (!GEMINI_API_KEY) return null;
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;
  const voiceName = locale === "en" ? "Charon" : "Puck";
  const instruction =
    locale === "en"
      ? `Read aloud in a crisp, confident modern documentary voice: ${text}`
      : `Đọc tự nhiên, rõ ràng, hiện đại theo phong cách tài liệu văn hoá đường phố Việt Nam: ${text}`;

  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: instruction }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(
      `Gemini TTS HTTP ${res.status}: ${(await res.text()).slice(0, 180)}`,
    );
  }
  const json = await res.json();
  const inline = json?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
  if (!inline?.data) throw new Error("Gemini TTS returned empty audio");
  const raw = Buffer.from(inline.data, "base64");
  const mime = String(inline.mimeType || "audio/L16;rate=24000");
  const rateMatch = mime.match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const wavBuffer = mime.includes("wav")
    ? raw
    : wrapPcmAsWav(raw, sampleRate, 1, 16);
  const filePath = `${outBasePath}.wav`;
  fs.writeFileSync(filePath, wavBuffer);
  return {
    filePath,
    durationSec: parseWavDurationSec(wavBuffer),
    provider: "gemini-2.5-flash-tts",
  };
}

async function synthesizeWithGoogleCloudTts(text, locale, outBasePath) {
  if (!GOOGLE_CLOUD_TTS_API_KEY) return null;
  const endpoint = `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(GOOGLE_CLOUD_TTS_API_KEY)}`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      input: { text },
      voice: {
        languageCode: locale === "en" ? "en-US" : "vi-VN",
        name: locale === "en" ? "en-US-Neural2-D" : "vi-VN-Wavenet-B",
      },
      audioConfig: {
        audioEncoding: "LINEAR16",
        sampleRateHertz: 24000,
        speakingRate: 1.05,
      },
    }),
  });
  if (!res.ok) throw new Error(`Google Cloud TTS HTTP ${res.status}`);
  const json = await res.json();
  if (!json?.audioContent) throw new Error("Google Cloud TTS empty audio");
  const wavBuffer = Buffer.from(json.audioContent, "base64");
  const filePath = `${outBasePath}.wav`;
  fs.writeFileSync(filePath, wavBuffer);
  return {
    filePath,
    durationSec: parseWavDurationSec(wavBuffer),
    provider: "google-cloud-tts",
  };
}

function synthesizeWithGtts(text, locale, outBasePath) {
  const filePath = `${outBasePath}.mp3`;
  const pyCode = [
    "import sys",
    "from gtts import gTTS",
    "tts = gTTS(text=sys.argv[1], lang=sys.argv[2], slow=False)",
    "tts.save(sys.argv[3])",
  ].join("; ");
  const res = spawnSync("python3", ["-c", pyCode, text, locale, filePath], {
    encoding: "utf8",
  });
  if (res.status !== 0 || !fs.existsSync(filePath)) {
    throw new Error(`gTTS failed: ${(res.stderr || "").slice(0, 180)}`);
  }
  return {
    filePath,
    durationSec: probeAudioDurationSec(filePath),
    provider: "gtts-fallback",
  };
}

function synthesizeSilentFallback(text, outBasePath) {
  const words = text.split(/\s+/).filter(Boolean).length;
  const durationSec = Math.min(8.5, Math.max(4.5, words / 2.6));
  const sampleRate = 24000;
  const pcm = Buffer.alloc(Math.round(durationSec * sampleRate) * 2);
  const filePath = `${outBasePath}.wav`;
  fs.writeFileSync(filePath, wrapPcmAsWav(pcm, sampleRate, 1, 16));
  return { filePath, durationSec, provider: "silent-fallback" };
}

async function synthesizeSceneVoiceover(text, locale, outBasePath) {
  const providers = [
    () => synthesizeWithGeminiTts(text, locale, outBasePath),
    () => synthesizeWithGoogleCloudTts(text, locale, outBasePath),
    () => Promise.resolve(synthesizeWithGtts(text, locale, outBasePath)),
  ];
  for (const run of providers) {
    try {
      const res = await run();
      if (res) return res;
    } catch (err) {
      console.warn(
        "[TTS] Provider fallback:",
        err instanceof Error ? err.message : String(err),
      );
    }
  }
  return synthesizeSilentFallback(text, outBasePath);
}

// ─── Step 4: Download Verified Entity Media + Generate Lo-Fi Archive Bed ────

async function downloadVerifiedMedia(mediaItems) {
  const saved = [];
  for (let i = 0; i < (mediaItems || []).length; i++) {
    const item = mediaItems[i];
    if (!item?.url) continue;
    try {
      const res = await fetch(item.url, {
        headers: { "User-Agent": "StreetDB-VideoRenderer/2.0" },
      });
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 1024) continue;
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      const ext = ct.includes("png")
        ? "png"
        : ct.includes("webp")
          ? "webp"
          : "jpg";
      const relPath = `runtime/photo-${i}.${ext}`;
      fs.writeFileSync(path.join(ROOT_DIR, "public", relPath), buf);
      saved.push({ relPath, caption: item.caption || null });
    } catch (err) {
      console.warn(
        `[Media] Could not download ${item.url}:`,
        err instanceof Error ? err.message : String(err),
      );
    }
  }
  return saved;
}

/**
 * Generates a subtle copyright-clean dark lo-fi boom-bap ambient WAV bed
 * (A-minor 9th chord pad + soft 86 BPM low-end pulse).
 */
function generateLoFiArchiveAmbientWav(outPath, durationSec = 42) {
  const sampleRate = 22050;
  const totalSamples = Math.round(sampleRate * durationSec);
  const pcm = Buffer.alloc(totalSamples * 2);
  const bpm = 86;
  const beatDur = 60 / bpm;
  // Dark Am9 pad frequencies (A1 sub, E2, A2, C3, G3, B3)
  const padFreqs = [55.0, 82.41, 110.0, 130.81, 196.0, 246.94];

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 1.5);
    const fadeOut = Math.min(1, Math.max(0, (durationSec - t) / 2.0));
    const beatPhase = (t % beatDur) / beatDur;
    // Soft low-passed sub-kick thump on downbeats
    const kickEnv = Math.exp(-beatPhase * 12);
    const kickFreq = 52 + 38 * Math.exp(-beatPhase * 28);
    const kick = Math.sin(2 * Math.PI * kickFreq * beatPhase * beatDur) * kickEnv * 0.28;

    let pad = 0;
    for (let fIdx = 0; fIdx < padFreqs.length; fIdx++) {
      const f = padFreqs[fIdx];
      const wobble = 1 + 0.002 * Math.sin(2 * Math.PI * (0.35 + fIdx * 0.07) * t);
      const env = 0.65 + 0.35 * Math.sin(2 * Math.PI * (0.11 + fIdx * 0.04) * t);
      pad += Math.sin(2 * Math.PI * f * wobble * t) * env * (1 / (fIdx + 1.8));
    }

    const mixed = (pad * 0.24 + kick) * fadeIn * fadeOut;
    const clamped = Math.max(-0.9, Math.min(0.9, mixed));
    pcm.writeInt16LE(Math.round(clamped * 32767), i * 2);
  }
  fs.writeFileSync(outPath, wrapPcmAsWav(pcm, sampleRate, 1, 16));
}

// ─── Step 5: Upload to Cloudflare R2 ─────────────────────────────────────────

async function uploadToR2(mp4Path, coverPath, storageKeyPrefix) {
  const endpoint = (process.env.R2_ENDPOINT || "").trim();
  const accessKeyId = (process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = (process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = (process.env.R2_BUCKET || "").trim();
  const publicBase = (process.env.R2_PUBLIC_BASE_URL || "")
    .trim()
    .replace(/\/+$/, "");

  if (!endpoint || !accessKeyId || !secretAccessKey || !bucket || !publicBase) {
    throw new Error("Missing Cloudflare R2 environment variables for upload");
  }

  const s3 = new S3Client({
    region: "auto",
    endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: { accessKeyId, secretAccessKey },
  });

  const cleanPrefix = String(
    storageKeyPrefix || `social-videos/entity/video-${JOB_ID || Date.now()}`,
  )
    .replace(/^\/+/, "")
    .replace(/\.\./g, "");
  const safePrefix = cleanPrefix.startsWith("social-videos/")
    ? cleanPrefix
    : `social-videos/${cleanPrefix}`;

  const videoStorageKey = `${safePrefix}.mp4`;
  const coverStorageKey = `${safePrefix}.jpg`;

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: videoStorageKey,
      Body: fs.readFileSync(mp4Path),
      ContentType: "video/mp4",
      CacheControl: "public, max-age=86400",
    }),
  );

  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: coverStorageKey,
      Body: fs.readFileSync(coverPath),
      ContentType: "image/jpeg",
      CacheControl: "public, max-age=86400",
    }),
  );

  return {
    videoStorageKey,
    videoUrl: `${publicBase}/${videoStorageKey}`,
    coverStorageKey,
    coverUrl: `${publicBase}/${coverStorageKey}`,
  };
}

// ─── Step 6: Callback to StreetDB Web API ────────────────────────────────────

async function postRenderCallback(payload) {
  const callbackUrl = API_BASE_URL
    ? `${API_BASE_URL}/api/webhooks/social-video/rendered`
    : null;
  if (!callbackUrl || !INTERNAL_RENDER_TOKEN || SKIP_UPLOAD) {
    console.log(
      "[Callback] Skipped (dry-run or missing callbackUrl):",
      JSON.stringify(payload, null, 2).slice(0, 500),
    );
    return;
  }

  const res = await fetch(callbackUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Render-Token": INTERNAL_RENDER_TOKEN,
    },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Render callback HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  console.log(`[Callback] Delivered successfully (HTTP ${res.status}).`);
}

// ─── Main Orchestrator ───────────────────────────────────────────────────────

async function main() {
  fs.rmSync(RUNTIME_DIR, { recursive: true, force: true });
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  fs.mkdirSync(OUT_DIR, { recursive: true });

  let source = null;

  try {
    source = await fetchSourceBundle();
    const locale = source.locale === "en" ? "en" : "vi";
    console.log(
      `[RenderJob] Loaded StreetDB source: ${source.entityType}:${source.slug} (${locale}, ${source.media?.length || 0} images, ${source.verifiedFacts?.length || 0} facts)`,
    );

    const [storyboard, photos] = await Promise.all([
      generateGroundedStoryboard(source),
      downloadVerifiedMedia(source.media || []),
    ]);
    console.log(`[RenderJob] Downloaded ${photos.length} real photo(s).`);

    const ttsProviders = new Set();
    const renderScenes = [];

    for (let i = 0; i < storyboard.scenes.length; i++) {
      const s = storyboard.scenes[i];
      const outBase = path.join(RUNTIME_DIR, `scene-${i + 1}`);
      const tts = await synthesizeSceneVoiceover(s.voiceover, locale, outBase);
      ttsProviders.add(tts.provider);

      const audioRel = `runtime/${path.basename(tts.filePath)}`;
      const durationInFrames = Math.min(
        450,
        Math.max(105, Math.ceil((tts.durationSec + 0.8) * FPS)),
      );
      s.durationSec = Number((durationInFrames / FPS).toFixed(2));

      const primaryPhoto =
        photos.length > 0 ? photos[s.mediaIndex % photos.length] : null;
      const secondaryPhoto =
        photos.length > 1
          ? photos[(s.mediaIndex + 1) % photos.length]
          : primaryPhoto;

      renderScenes.push({
        id: s.id,
        sceneNumber: i + 1,
        layout: s.layout,
        kicker: s.kicker,
        headline: s.headline,
        body: s.body,
        voiceover: s.voiceover,
        subtitle: s.subtitle,
        highlightBadge: s.highlightBadge ?? null,
        imageSrc: primaryPhoto?.relPath ?? null,
        secondaryImageSrc: secondaryPhoto?.relPath ?? null,
        audioSrc: audioRel,
        durationInFrames,
        motion: s.motion || "zoom-in",
      });
    }

    const totalFrames =
      renderScenes.reduce((acc, s) => acc + s.durationInFrames, 0) -
      Math.max(0, renderScenes.length - 1) * TRANSITION_FRAMES;
    const totalDurationSec = Number((totalFrames / FPS).toFixed(2));

    const ambientPath = path.join(RUNTIME_DIR, "ambient.wav");
    generateLoFiArchiveAmbientWav(ambientPath, Math.ceil(totalDurationSec + 4));

    const props = {
      jobId: source.jobId || JOB_ID || "local-preview",
      locale,
      entityTypeLabel: (
        locale === "en" ? source.entityLabelEn : source.entityLabelVi
      ).toUpperCase(),
      entityName: cleanOverlayText(
        locale === "en" ? source.nameEn || source.name : source.name,
        90,
      ),
      cityLabel: source.city ? cleanOverlayText(source.city, 36) : null,
      verified: Boolean(source.verified),
      publicUrlDisplay: `streetdb.vn/${source.slug}`,
      ambientAudioSrc: "runtime/ambient.wav",
      scenes: renderScenes,
    };

    const propsPath = path.join(OUT_DIR, "props.json");
    const mp4Path = path.join(OUT_DIR, "short-video.mp4");
    const coverPath = path.join(OUT_DIR, "cover.jpg");
    fs.writeFileSync(propsPath, JSON.stringify(props, null, 2));

    console.log(
      `[RenderJob] Rendering Remotion 1080x1920 (${totalDurationSec}s, ${totalFrames} frames, TTS=${Array.from(ttsProviders).join(",")})...`,
    );

    execFileSync(
      "npx",
      [
        "remotion",
        "render",
        "src/index.ts",
        "StreetDBShortVideo",
        mp4Path,
        "--props",
        propsPath,
        "--codec=h264",
        "--pixel-format=yuv420p",
        "--audio-codec=aac",
        "--crf=23",
      ],
      { cwd: ROOT_DIR, stdio: "inherit" },
    );

    execFileSync(
      "npx",
      [
        "remotion",
        "still",
        "src/index.ts",
        "StreetDBShortVideo",
        coverPath,
        "--frame=18",
        "--image-format=jpeg",
        "--props",
        propsPath,
      ],
      { cwd: ROOT_DIR, stdio: "inherit" },
    );

    if (SKIP_UPLOAD) {
      console.log(
        `[RenderJob] Dry-run complete!\nMP4: ${mp4Path}\nCover: ${coverPath}`,
      );
      return;
    }

    const uploaded = await uploadToR2(
      mp4Path,
      coverPath,
      source.storageKeyPrefix,
    );
    console.log(`[RenderJob] Uploaded to R2: ${uploaded.videoUrl}`);

    // Strip optional helper-only `motion` before sending callback to match strict Zod schema
    const cleanScriptJson = {
      title: storyboard.title,
      hook: storyboard.hook,
      cta: storyboard.cta,
      locale: storyboard.locale,
      musicMood: storyboard.musicMood,
      scenes: storyboard.scenes.map(
        ({ motion: _omit, ...sceneFields }) => sceneFields,
      ),
      captions: storyboard.captions,
    };

    await postRenderCallback({
      jobId: source.jobId || JOB_ID,
      ok: true,
      videoUrl: uploaded.videoUrl,
      videoStorageKey: uploaded.videoStorageKey,
      coverUrl: uploaded.coverUrl,
      coverStorageKey: uploaded.coverStorageKey,
      durationSec: totalDurationSec,
      ttsProvider: Array.from(ttsProviders).join(","),
      githubRunId: GITHUB_RUN_ID,
      githubRunUrl: GITHUB_RUN_URL,
      scriptJson: cleanScriptJson,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[RenderJob] Fatal error:", message);
    if (JOB_ID && API_BASE_URL && !SKIP_UPLOAD) {
      try {
        await postRenderCallback({
          jobId: source?.jobId || JOB_ID,
          ok: false,
          errorMessage: message.slice(0, 1500),
          githubRunId: GITHUB_RUN_ID,
          githubRunUrl: GITHUB_RUN_URL,
        });
      } catch (cbErr) {
        console.error("[RenderJob] Also failed reporting error callback:", cbErr);
      }
    }
    process.exit(1);
  }
}

void main();
