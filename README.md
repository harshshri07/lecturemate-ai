# LectureMate AI

**Live demo:** [https://lecturemateai.vercel.app](https://lecturemateai.vercel.app)

Turn YouTube lectures into a structured study workspace: outline, summaries, flashcards, quiz, insights, chat, and timestamped search. Optional Google sign-in syncs data to Supabase; guest mode stays on the device.

## Features

- **Student mode** – Process a lecture URL, watch with chapter rail, track progress, XP and daily quests.
- **Chat** – Streaming assistant (Azure OpenAI GPT-4.1) with lecture context; optional **RAG** pulls transcript chunks from Supabase pgvector when configured.
- **Find** – Question-based search with transcript grounding.
- **Faculty / Provost** – Optional audit and curriculum map flows (unlock in app).

## Stack

- **Next.js 16** (App Router), React 19, Tailwind CSS, Framer Motion
- **Azure AI Foundry / Azure OpenAI**
  - `gpt-4.1` – summaries + streaming chat
  - `gpt-4.1-mini` – outline, flashcards, insights, faculty/provost JSON
  - `text-embedding-3-large` @ 1024 dims – RAG embeddings
- **Supabase** – Postgres, optional **pgvector** for `lecture_chunks`
- **Auth.js v5** – Google OAuth (JWT sessions)
- **LangGraph** – Retrieve-then-compose step before chat when `videoId` and vector store are available

## Prerequisites

- Node.js 20+
- Azure AI Foundry resource with deployments: `gpt-4.1`, `gpt-4.1-mini`, `text-embedding-3-large`
- Supabase project (for cloud sync and optional RAG)
- Optional: YouTube Data API key, Supadata (transcripts in production)

## Setup

1. Clone and install:

   ```powershell
   git clone https://github.com/harshshri07/lecturemate-ai.git
   cd lecturemate-ai
   npm install
   ```

2. Environment – copy `.env.example` to `.env.local` and fill values:

   | Variable | Purpose |
   | --- | --- |
   | `AZURE_OPENAI_ENDPOINT` | Azure Foundry / OpenAI resource endpoint |
   | `AZURE_OPENAI_API_KEY` | Shared API key for chat + embeddings |
   | `AZURE_OPENAI_API_VERSION` | e.g. `2024-10-21` |
   | `AZURE_DEPLOYMENT_CHAT` | `gpt-4.1` |
   | `AZURE_DEPLOYMENT_FAST` | `gpt-4.1-mini` |
   | `AZURE_DEPLOYMENT_EMBED` | `text-embedding-3-large` |
   | `AUTH_SECRET` | Auth.js secret (`npx auth secret`) |
   | `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` | Google OAuth |
   | `NEXT_PUBLIC_SUPABASE_URL` / keys | Supabase |
   | `YOUTUBE_API_KEY` | Optional rich metadata |
   | `SUPADATA_API_KEY` / `TRANSCRIPT_PROXY_URL` | Production transcript fetch |

3. Database – in the Supabase SQL editor, run:

   - `supabase/schema.sql` (app tables)
   - `supabase/migrations/002_rag_lecture_chunks.sql` (only if you want RAG chat indexing)

4. Dev server:

   ```powershell
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000).

## Scripts

| Command         | Description        |
| --------------- | ------------------ |
| `npm run dev`   | Development server |
| `npm run build` | Production build   |
| `npm run start` | Production server  |
| `npm run lint`  | ESLint             |

## Deploy

- **Production:** [https://lecturemateai.vercel.app](https://lecturemateai.vercel.app)
- **Repo:** [github.com/harshshri07/lecturemate-ai](https://github.com/harshshri07/lecturemate-ai)

Configure the same environment variables in **Vercel → Project → Settings → Environment Variables** (do not commit `.env.local`). After changing Azure keys or deployments, redeploy so production picks them up.

## License

Private / team use unless you add a public license.
