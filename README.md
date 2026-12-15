# Zubaan — Voice-First Witness for Spoken Work Agreements

Zubaan is a mobile-first web application prototype that listens to spoken work agreements, extracts structured terms, reads them back to both worker and employer in their own languages, collects separate confirmations, computes a local SHA-256 evidence card in the browser (persisted in IndexedDB), tracks daily/weekly check-ins, and assists with dispute resolution and legal-aid complaint drafting.

## Requirements (Version-Pinned)
- **Node.js**: `22.23.5` (minimum `>=22.14.0`, see `.nvmrc` and `package.json` `engines`)
- **npm**: `>=10.0.0` (with `package-lock.json` committed for reproducible installs)

## Environment Variables & API Keys

| Variable | Required | Default | Description | Where to Set |
| --- | --- | --- | --- | --- |
| `GEMINI_API_KEY` | **Yes** (for Live AI & regional TTS) | — | Server-side Google Gemini API key used by `/api/live` (Gemini Live voice assistant) and `/api/tts` (Hindi/Tamil/Telugu/Bengali speech fallback). Get a key from [Google AI Studio](https://aistudio.google.com/apikey). | Local `.env` or hosting platform **Environment Variables / Secrets** |
| `PORT` | Optional | `3000` | Port that the Express HTTP + WebSocket server (`server.ts`) listens on. Cloud Run injects this automatically (default `8080` or configured container port `3000`). | `.env` or cloud platform runtime |
| `NODE_ENV` | Optional | `development` | Set to `production` to serve the prebuilt `dist/` bundle directly without Vite dev middleware. | `Dockerfile` / cloud platform |
| `APP_URL` | Optional | — | Public URL where the app is hosted (used for deployment reference). | `.env` / hosting platform |
| `DISABLE_HMR` | Optional | `false` | Set to `true` to disable Vite HMR file watching in hosted preview environments. | `.env` (dev only) |

### Core Features vs. API Key Usage
- **Offline / Browser-Only Features (No API key needed):** 8-step agreement flow, local SHA-256 evidence hashing, IndexedDB deal history, Check-In tracker, Dispute & legal-aid complaint drafting, Keypad Mode, and browser Web Speech API where system voices are installed.
- **Gemini Server-Side Features (`GEMINI_API_KEY` required):** Real-time **Gemini Live** voice navigation & deal extraction (`/api/live` WebSocket) and regional **Gemini TTS** (`/api/tts`) for Tamil, Telugu, Bengali, Hindi, and English when the browser lacks native voices.

## Local Development
```bash
cp .env.example .env
# Edit .env and set GEMINI_API_KEY="your_actual_gemini_api_key"
npm ci
npm run dev
```
Open `http://localhost:3000`.

## Run with Docker
```bash
export GEMINI_API_KEY=your_api_key_here
docker compose up --build
```
Or build and run directly:
```bash
docker build -t zubaan .
docker run -p 3000:3000 -e GEMINI_API_KEY=your_api_key_here zubaan
```

## Cloud Deployment (Cloud Run / Render / Railway)
Because Zubaan runs a full-stack Express + WebSocket backend (`server.ts`) alongside the Vite React frontend, deploy the included `Dockerfile` (rather than static-only hosting):
1. Connect your GitHub repository to **Google Cloud Run** (or Render / Railway) using the `Dockerfile`.
2. Add `GEMINI_API_KEY` in the platform's **Environment Variables / Secrets** panel.
3. Ensure the container port matches `PORT` (`3000` in `Dockerfile`).

## Prototype Honesty Notice
Voice matching, document name matching, and button-phone telephony are simulated in this prototype. Evidence cards state clearly: *"This is evidence of what was agreed. It is not a legal judgement."*
