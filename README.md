# StreetDB Short Video 9:16 Renderer (Remotion)

Public GitHub Actions worker that renders 9:16 vertical short videos (`1080×1920`, `30fps`, `H.264/AAC`) for **StreetDB Vietnam** using 100% real database facts & R2 photos — with **zero VPS RAM overhead** and **unlimited free GitHub Actions minutes** when hosted in a public repository (`duongtm69/streetdb-video-renderer`).

## Required GitHub Repository Secrets

Configure these 9 Encrypted Secrets in `Settings → Secrets and variables → Actions`:

| Secret | Description |
| --- | --- |
| `API_BASE_URL` | `https://streetdb.vn` (no trailing slash) |
| `INTERNAL_RENDER_TOKEN` | Shared secret matching `socialVideo.internalRenderToken` in StreetDB Admin Settings |
| `GEMINI_API_KEY` | Google AI Studio key for Gemini 2.5 Flash storyboard + Gemini TTS (optional; deterministic fallback + gTTS work without it) |
| `GOOGLE_CLOUD_TTS_API_KEY` | Optional Tier-2 TTS fallback |
| `R2_ENDPOINT` | Cloudflare R2 S3 endpoint (`https://<account>.r2.cloudflarestorage.com`) |
| `R2_ACCESS_KEY_ID` | Cloudflare R2 Access Key ID |
| `R2_SECRET_ACCESS_KEY` | Cloudflare R2 Secret Access Key |
| `R2_BUCKET` | StreetDB R2 bucket name |
| `R2_PUBLIC_BASE_URL` | Public R2 CDN URL (e.g., `https://cdn.streetdb.vn`) |

## Pushing to Public Repo (`duongtm69/streetdb-video-renderer`)

From the root of the StreetDB repository:

```bash
git subtree push --prefix=services/video-renderer https://github.com/duongtm69/streetdb-video-renderer.git main
```

## Local Dry-Run Preview

```bash
cd services/video-renderer
npm install
npm run studio
```
