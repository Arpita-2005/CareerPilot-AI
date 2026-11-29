# CareerPilot AI

**An AI career-development platform that turns a student profile into a sequenced, adaptive plan — and proves progress.**

| | |
| --- | --- |
| **Live app** | https://q88d7q53mx.dev.ap-jt.com/ |
| **Demo video** | https://drive.google.com/drive/folders/1Gnd0c7w8ZVSoUTtkC233esfB55NjRIw7?usp=sharing |
| **Demo account** | `demo@careerpilot.ai` / `demo1234` (or the "Try the sample student" card on the login page) |

CareerPilot connects the full loop the problem statement asks for:

```
Profile → Career Discovery → Skill Assessment → Gap Analysis
        → Personalised Roadmap → Project Recommendations → Progress → Career Readiness
```

The rules engine computes every number from a curated career taxonomy first; the LLM explains and
personalises in plain language. When the model is unavailable the app still works and says so.

---

## Screenshots

Captured from the live app with the sample student profile.

| Dashboard | Skill gaps |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard-1440.png) | ![Skill gap analysis](docs/screenshots/gap-1440.png) |

| Roadmap | Projects |
| --- | --- |
| ![Personalised roadmap](docs/screenshots/roadmap-1440.png) | ![Project recommendations](docs/screenshots/projects-1440.png) |

**Landing**

![Landing page](docs/screenshots/landing-1440.png)

**Login**

![Login and sample student](docs/screenshots/login-1440.png)

**Mobile (390px)**

| Landing | Dashboard |
| --- | --- |
| ![Landing on mobile](docs/screenshots/landing-390.png) | ![Dashboard on mobile](docs/screenshots/dashboard-390.png) |

---

## 1. The problem

Students in Indian B.Tech and degree colleges are told to "learn coding" without being told *what* to
learn, in *what order*, or *how much is enough*. Career advice arrives as scattered YouTube playlists,
senior-year rumours and placement-season panic. Most students study on a phone, have 3–10 hours a week,
and have no way to tell whether they are actually getting closer to a job.

CareerPilot answers three questions in one place: **which career fits me**, **what exactly am I missing**,
and **what do I do this week** — then tracks whether that work moved the needle.

Built for the UnsaidTalks hackathon.

---

## 2. The student journey

1. **Onboarding (under 2 minutes)** — degree, year, weekly hours, 12-week horizon, interests, honest
   self-ratings, or "I'm not sure about my goal".
2. **Career discovery** — every role ranked by fit with reasons: matched interests, skill coverage,
   readiness. Pick a target, or change it later from Home.
3. **Skill assessment** — short adaptive quiz per required skill (5–6 questions, difficulty rises and
   falls with your answers), with an explanation after each answer and a confidence note per skill.
4. **Skill gaps** — readiness score, gaps ordered by prerequisites then role importance, the single
   blocking skill, and a next step with a free resource.
5. **Roadmap** — phases sized to real weekly hours, tasks ordered by prerequisites, each with an outcome,
   hour estimate, free resource link and a one-line "why this matters for your role".
6. **Projects** — role-specific projects chosen to close specific gaps, with skills closed, difficulty,
   hours, starter checklist, deliverables and how it is judged. "Shipped" requires a GitHub/demo URL plus
   a one-line reflection before it counts as evidence.
7. **Progress** — task completion, milestones, hours invested, streak, readiness movement, weekly check-in.
8. **Career Passport** — a public, shareable page of verified skills, readiness and shipped projects.

**Adaptive re-planning.** Change availability or timeline (or answer the weekly check-in with "exams for
3 weeks") and the plan is recomputed: completed work is kept, the rest is rescaled, and a short AI summary
explains what changed and why.

---

## 3. Requirement coverage

| Requirement | Where it lives |
| --- | --- |
| Student profile | `/onboarding` → `profiles`, `profile_interests`, `profile_skills` |
| Career discovery | `/explore` → `rankRoles()` (interests + coverage + readiness) |
| Skill assessment | `/assessment` → adaptive item sets, results in `attempts` |
| Skill gap analysis | `/gap` → `buildGap()`, stored in `gap_analyses` |
| Personalised roadmap | `/roadmap` → `planRoadmap()` with prerequisite ordering and hour budgets |
| Practical projects | `/projects` → `matchProjects()` ranked by gap coverage |
| Progress tracking | `/dashboard` → `progressStats()`, `progress_events`, milestones, streak |
| AI capabilities | `src/lib/ai.ts` — structured JSON generation, zod validation, grounded coach, rubric scoring |
| Persistence | Supabase PostgreSQL (`src/lib/db.ts`, `src/lib/schema.ts`) |
| Security | scrypt password hashing, HttpOnly session cookies, parameterised SQL, per-user scoping, server actions only |

---

## 4. Architecture

| Layer | Choice |
| --- | --- |
| Frontend / backend | Next.js 16 App Router, React 19, Server Components + Server Actions, TypeScript |
| Styling | Tailwind CSS v4, CSS variables, dark theme with light toggle |
| Database | Supabase PostgreSQL via `pg` (pooled connection, strict TLS) — 27 tables |
| Auth | Email + password (scrypt), server-side sessions, HttpOnly + SameSite cookie |
| AI | Google Gemini through its OpenAI-compatible endpoint, with a model fallback chain |
| Deployment | Multi-stage Alpine image, non-root user, Next.js standalone output, port 3000 |

### Data model

`users`, `sessions`, `profiles`, `profile_interests`, `skills`, `skill_prereqs`, `profile_skills`,
`career_roles`, `role_skills`, `assessment_items`, `attempts`, `gap_analyses`, `roadmaps`, `phases`,
`tasks`, `milestones`, `roadmap_revisions`, `projects`, `project_recs`, `resources`, `progress_events`,
`coach_messages`, `interview_questions`, `interview_practice`, `ai_runs`, `meta`.

### Scoring (transparent, not magic)

- **Effective skill level** = assessed level × 0.6 + self-rating × 0.4, so self-report cannot inflate a score.
- **Readiness** = 0.55 × requirement coverage + 0.30 × demonstrated proficiency + 0.15 × project evidence.
- **Plan momentum** (share of tasks ticked) is displayed but carries **zero weight** — ticking boxes
  cannot raise readiness.
- **Gap priority** = prerequisite depth first, then role importance, then size of the shortfall.
- **Project match** = coverage of current gaps, weighted by how central those gaps are to the role.

Every page shows one small "How is this calculated?" link instead of repeating the explanation.

---

## 5. How the AI and the rules engine work together

**Rules decide. AI explains and personalises.** Scores, gaps, ranking and roadmap sequencing come from
the deterministic engine so the same inputs always give the same answer. The LLM handles language and
judgement: gap narratives, task rationales, learning activities, project rationale, coach answers,
re-plan summaries and rubric-based interview feedback.

- **Structured output only.** Every AI response is requested as strict JSON, validated with zod, and
  repaired once; anything invalid falls back to rules-based text. A page never crashes or shows a raw error
  because of the model.
- **Timeouts and fallbacks.** Each call has a deadline; the primary model is tried, then the fallback chain,
  with the last successful model tried first (sticky routing).
- **Rate limiting and validation.** AI endpoints are rate-limited, all user input is validated and
  sanitised, and API keys live only in environment variables — never in the frontend or the repository.
- **Grounded coach.** The coach receives only the student's profile, gaps, roadmap and the curated resource
  catalogue. It cites the readiness number or task it refers to and cannot invent resources.
- **Visible provenance.** AI-written content carries a small sparkle icon with an "AI-generated" tooltip;
  computed values are presented as plain numbers with an explanation link.
- **Audit trail.** Every call is logged to `ai_runs` with feature, model, latency and outcome.

---

## 6. AI tools and APIs used

| Tool / API | Used for |
| --- | --- |
| **Google Gemini** (`generativelanguage.googleapis.com`, OpenAI-compatible endpoint; default `gemini-2.5-flash`, fallback chain configurable) | Gap explanations, task rationales, learning activities, project rationale, coach answers, re-plan summaries, interview question generation and rubric scoring |
| **zod** | Schema validation of every model response before it reaches the UI |
| **Supabase** (free tier) | Managed PostgreSQL, database and TLS credentials |
| **AppJet AI** | AI-assisted development tools used to build and review this application |

No paid services are required: the AI layer runs on a free Google AI Studio key, the database on
Supabase's free tier, and every feature degrades to the rules engine without a key.

---

## 7. Environment variables

Set these in **Settings → Environment variables** (or `.env.local` for local work):

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Supabase Postgres connection string (session pooler, port 5432) |
| `SUPABASE_DB_CA_CERT` | Recommended | PEM CA for strict TLS to Supabase |
| `GEMINI_API_KEY` | For live AI | Google AI Studio key |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` |
| `LLM_API_KEY` / `LLM_MODEL` | Legacy alias | Still read for existing deployments |
| `LLM_BASE_URL` | Optional | Explicit endpoint override; `gemini*` models route to Google automatically |
| `LLM_FALLBACK_MODELS` | Optional | Comma-separated fallback chain |
| `NEXT_PUBLIC_SITE_URL` | Optional | Absolute URL used in Open Graph metadata |
| `PG_POOL_MAX` | Optional | Postgres pool size |

Without `GEMINI_API_KEY` the app is fully functional on the rules-based path and labels its output
accordingly. Without `DATABASE_URL` it fails loudly rather than silently losing data.

---

## 8. Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

Production:

```bash
npm run build && npm start
```

Typecheck: `npm run typecheck`

`GET /api/health` reports the database mode, host, table count, seed version, row counts and query
timings — useful for confirming persistence during a demo.

### Demo account

- Email: `demo@careerpilot.ai`
- Password: `demo1234`

The sample student is seeded with a profile, self-ratings, assessment results, a gap analysis, a roadmap
and project picks, so the whole journey is populated for a live demo. New signups start empty and walk
the full flow. The login page also offers a one-click sample-student card, so no credentials need to be
typed (or shown) on stage.

---

## 9. Verification

- `npm run build` and `npm run typecheck` pass.
- Browser journeys run at 1440px and 390px: landing, sample login, onboarding, quiz, tick a task,
  re-plan, projects, coach, sign out and sign back in.
- Persistence verified across a redeploy: `/api/health` reported identical seeded row counts before and
  after rollout, so profiles, assessments, roadmaps and project progress survive deployments.
- Three distinct profiles (AI/ML aspirant, full-stack aspirant, undecided first-year) produce different
  top careers, gaps, first tasks and project picks.

---

## 10. Known limitations

1. **The first render after idle takes roughly 5–7 seconds.** The Supabase pooler is in `ap-northeast-1`;
   a cold TLS connection costs about 1.1s and a warm query about 166ms. Loading skeletons cover the wait,
   and pages are fast once the pool is warm. For a demo, open the dashboard once before presenting.
2. **Live AI needs a key.** Without `GEMINI_API_KEY` the app runs the clearly labelled rules-based path.
   Free-tier Gemini quotas can be exhausted; when that happens the fallback chain is used and the UI
   still shows content.
3. **The taxonomy is curated, not scraped.** 10 roles, 53 skills and 20 projects keep recommendations
   verifiable; expanding it is data work, not new code.
4. **Interview scoring is rubric-based AI judgement** — useful practice, not a hiring decision.
5. **Salaries and demand are indicative bands**, labelled as such, not live market data.
6. **No persistent disk on the free hosting plan.** Student data lives in Supabase Postgres, so app
   redeploys do not lose it; uploaded files are not part of the product.
7. **Recommendation rationale text is templated** for the discovery and project cards; the gap, roadmap,
   coach and interview text is model-generated when a key is configured.

---

## 11. Project structure

```
src/app/            routes: landing, login, onboarding, explore, assessment, gap, roadmap,
                    projects, dashboard, coach, interview, passport/[slug], about, api/health
src/components/     shared UI shell, readiness breakdown, submit buttons, AI tags
src/lib/db.ts       Postgres connection, schema bootstrap, query helpers
src/lib/schema.ts   table definitions and migrations
src/lib/seed.ts     career taxonomy, resources, question banks, demo student
src/lib/engine.ts   scoring, planning, matching, re-plan diffing, passport
src/lib/ai.ts       Gemini adapter, JSON validation, fallback chain, audit logging
src/lib/actions.ts  server actions (all mutations)
src/lib/auth.ts     sessions, password hashing
```

---

## 12. Suggested demo video script (under 4 minutes)

1. **Landing** — state the problem in one sentence, show the loop and the live app link.
2. **Sample login** — one click, no credentials typed.
3. **Home** — readiness ring, "3 of 8 skills ready", today's tasks.
4. **Career discovery** — ranked roles and the reasons behind the top match.
5. **Skills** — expand a skill, answer a quiz question, watch the level and confidence update.
6. **Roadmap** — phases sized to 8 h/week, resource links, tick a task.
7. **Re-plan** — set 4 h/week with the reason "exams for 3 weeks", show the change summary.
8. **Projects and Coach** — ship a project with a URL, ask the coach what to do next, then open the
   public Career Passport.

**Demo video:** https://drive.google.com/drive/folders/1Gnd0c7w8ZVSoUTtkC233esfB55NjRIw7?usp=sharing
