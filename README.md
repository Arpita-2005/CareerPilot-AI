# CareerPilot AI

**An AI career-development platform that turns a student profile into a sequenced, adaptive plan — and proves progress.**

CareerPilot connects the full loop the problem statement asks for:

```
Profile → Career Discovery → Skill Assessment → Gap Analysis
        → Personalised Roadmap → Project Recommendations → Progress → Career Readiness
```

Every number in the product is computed from a curated career taxonomy first, then explained by an LLM. Nothing is invented on the fly, and the app never pretends to be AI-powered when it is running without a key — it labels itself.

---

## 1. Why this is not "just another chatbot"

The differentiator is that **the deterministic engine owns the facts** and the LLM owns the *language and judgement*:

| Layer | Responsibility | Runs without an API key? |
| --- | --- | --- |
| Career taxonomy (seeded) | 53 skills, prerequisite graph, 10 roles, 20 projects, curated free resources, assessment + interview banks | Yes — this is reference data |
| Deterministic engine | Role fit ranking, readiness score, gap priority, prerequisite-ordered roadmap, project matching, progress metrics, re-plan diff | Yes |
| AI layer | Gap narrative, roadmap rationale, grounded coach answers, rubric-scored interview feedback | Degrades to a rules-based path, clearly labelled |

That separation is what makes the demo reliable on stage: the product still works if the network or the model provider fails, and the UI says which mode it is in.

---

## 2. The student workflow (what the judges see)

1. **Onboarding** — degree, year, weekly availability, 12-week horizon, interests, and honest self-ratings.
2. **Career discovery** — every role ranked by fit, with *reasons*: matched interests, coverage of required skills, readiness. Select a target.
3. **Skill assessment** — scored questions per required skill; results blend with self-ratings (assessed evidence outweighs self-report).
4. **Gap analysis** — readiness score, prioritised gaps ordered by prerequisite depth then importance, the single blocking skill, and a next step with a free resource.
5. **Roadmap** — phases sized to the student's real weekly hours and timeline, tasks ordered by prerequisites, each with an estimated hour cost and a curated resource link.
6. **Projects** — recommendations chosen to *close specific gaps*, with deliverables, a self-review rubric and a portfolio blurb.
7. **Progress tracking** — task completion, milestones, hours invested, and readiness movement over time.
8. **Career passport** — a public, shareable page summarising verified skills, readiness and shipped projects.

**Adaptive re-planning:** change availability or timeline, hit "Re-plan", and the app recomputes the roadmap and shows a **diff** — tasks added, removed, moved, and how phase dates shifted. This is the feature that makes it a living plan rather than a static PDF.

---

## 3. Requirement coverage

| Requirement from the brief | Where it lives |
| --- | --- |
| Student profile | `/onboarding` → `profiles`, `profile_interests`, `profile_skills` |
| Career discovery | `/explore` → `rankRoles()` (interest + coverage + readiness scoring) |
| Skill assessment | `/assessment` → scored items in `assessment_items`, results in `attempts` |
| Skill gap analysis | `/gap` → `buildGap()`, stored in `gap_analyses` |
| Personalised roadmap | `/roadmap` → `planRoadmap()` with prerequisite ordering and hour budgets |
| Practical projects | `/projects` → `matchProjects()` ranked by gap coverage |
| Progress tracking | `/dashboard` → `progressStats()`, `progress_events`, milestones |
| AI capabilities | `src/lib/ai.ts`: structured JSON generation with zod validation, grounded coach, rubric scoring |
| Security | scrypt password hashing, HttpOnly session cookies, parameterised SQL, per-user scoping on every query, server actions only |

---

## 4. Architecture

- **Frontend/Backend:** Next.js 16 (App Router, React 19, Server Components + Server Actions), TypeScript, Tailwind CSS v4.
- **Database:** SQLite via `better-sqlite3` — single file, zero external services, WAL mode, foreign keys on. Schema and taxonomy are created and seeded on first boot, so a fresh clone runs immediately.
- **Auth:** email + password (scrypt), server-side sessions in SQLite, HttpOnly + SameSite cookie. A one-click demo account is provided for judging.
- **AI:** any OpenAI-compatible chat endpoint. Provider, model and base URL are configuration, not code.
- **Deployment:** multi-stage Alpine image, non-root user, Next.js standalone output.

### Data model (main tables)

`users`, `sessions`, `profiles`, `profile_interests`, `skills`, `skill_prereqs`, `profile_skills`, `career_roles`, `role_skills`, `assessment_items`, `attempts`, `gap_analyses`, `roadmaps`, `phases`, `tasks`, `milestones`, `roadmap_revisions`, `projects`, `project_recs`, `resources`, `progress_events`, `coach_messages`, `interview_questions`, `interview_practice`, `ai_runs`.

### Scoring (transparent, not magic)

- **Effective skill level** = assessed level weighted 0.6 + self-rating 0.4 (evidence from completed work can lift it), so a student cannot flatter themselves into a false readiness score.
- **Readiness** = `100 × (0.8 × importance-weighted skill coverage + 0.2 × proof of work)`.
- **Gap priority** = prerequisite depth first (you cannot learn React before JavaScript), then role importance, then size of the shortfall.
- **Project match** = coverage of current gaps, weighted by how central those gaps are to the target role.

---

## 5. AI integration and honest disclosure

Set these in **Settings → Environment variables** (or `.env.local`):

| Variable | Required | Purpose |
| --- | --- | --- |
| `LLM_API_KEY` | For live AI | Key for any OpenAI-compatible provider |
| `LLM_MODEL` | For live AI | e.g. a Llama/Qwen/Gemini model id offered by that provider |
| `LLM_BASE_URL` | Optional | Explicit endpoint; a `gemini*` model with no value routes to Google AI Studio automatically |
| `LLM_FALLBACK_MODELS` | Optional | Comma-separated models to try when the primary is congested (Gemini default: `gemini-2.5-flash`) |
| `DATA_DIR` | Optional | Where the SQLite file lives (default `.data`) |

Free options that work without a paid plan: Groq, Google AI Studio, OpenRouter free models, or a local Ollama instance.

**Endpoint routing.** Google AI Studio is called through its OpenAI-compatible endpoint
(`https://generativelanguage.googleapis.com/v1beta/openai`). When `LLM_MODEL` starts with `gemini` and
`LLM_BASE_URL` is unset, the adapter routes there instead of the Groq default — otherwise a Google key
would be posted to the wrong host and every feature would silently fall back to the rules engine.

**Capacity handling.** Free tiers return `503 high demand` and `429` regularly, so a request tries the
primary model and then the fallback chain, each with its own 20s deadline. The model that last succeeded
is tried first on later requests (sticky routing), so subsequent calls stay fast while a congested primary
recovers. Failures are logged to `ai_runs` with the model chain, so a fallback is visible rather than silent.

Verified against Google AI Studio: `gemini-3.8-flash` was capacity-blocked (503) during testing, so the
coach, gap and project explanations were served by `gemini-2.5-flash` with the badge naming that model.
Confirmed on the deployed app too: asking the coach a real question returned a **✦ AI generated** answer
citing the student's own 10h/week, 12-week horizon and current roadmap phase — while seeded messages keep
their **⚙ Rules engine** badge, so the distinction stays visible in the demo.

**What is AI-generated vs deterministic** is visible in the UI: every AI block carries a badge naming its provider and model, or says *deterministic engine* when the fallback path produced it. All AI output is validated with zod and repaired once before falling back, so malformed JSON cannot break a page. Each call is logged to `ai_runs` with feature, status, latency and model — so claims about AI usage are auditable.

The coach is **grounded**: it receives only the student's own profile, gap, roadmap and the curated resource catalogue. It cannot invent resources, and its answers cite the readiness score and next task they are based on.

---

## 6. Run it

```bash
npm install          # compiles better-sqlite3 (needs python3 + a C++ toolchain)
npm run dev          # http://localhost:3000
```

Production:

```bash
npm run build && npm start
```

Typecheck: `npm run typecheck`

### Personalisation check (Phase 5)

```bash
DATA_DIR=/tmp/cp-phase5 npx tsx scripts/personalisation-check.ts
```

This builds three genuinely different students — an AI/ML aspirant, a full-stack aspirant and an
undecided first-year — through the same engine the app uses, then asserts their top careers, skill
gaps, first roadmap task and project picks actually differ. It runs against a throwaway SQLite file
so it never touches real student data, and it exits non-zero if any two profiles collapse to the
same plan, which keeps "personalisation" a tested claim rather than a slogan.

### Demo account

- Email: `demo@careerpilot.ai`
- Password: `demo1234`

The demo student is seeded with a profile, self-ratings, assessment results, a gap analysis, a roadmap and project picks — so the whole journey is populated for a live demo. New signups start empty and walk the full flow.

---

## 7. Suggested 3-minute demo script

1. **Landing** — state the problem, show the loop, note the AI/engine split badge.
2. **Onboarding (new account)** — 30 seconds: pick *Data Analyst*, 8 h/week, 12 weeks.
3. **Discovery** — show the ranked roles and the *reasons* behind rank #1.
4. **Assessment** — answer two questions; show self-rating vs assessed evidence.
5. **Gap analysis** — readiness score, the single blocking skill, the prioritised list.
6. **Roadmap** — show phases sized to 8 h/week, prerequisite ordering, real resource links.
7. **Re-plan** — drop availability to 4 h/week, re-plan, show the diff (tasks moved, weeks shifted).
8. **Projects** — a project that closes the top gap, with deliverables and rubric.
9. **Dashboard** — complete a task, readiness and hours move; open the public passport.
10. **Coach** — ask "What should I do next?" and point at the citations.

---

## 8. Limitations (stated honestly)

- **SQLite is single-file.** It is ideal for a hackathon/demo deployment; a production multi-instance deployment should move to Postgres.
- **Data resets on redeploy** on hosting plans without a persistent disk.
- **The taxonomy is curated, not scraped.** 10 roles and 20 projects keep recommendations high-quality and verifiable; expanding it is data work, not new code.
- **Live AI requires a key.** Without one the app is fully functional but runs the deterministic path, labelled as such.
- **Interview scoring is rubric-based LLM judgement**, useful for practice, not a hiring decision.
- Salaries and demand are indicative bands, not live market data.

---

## 9. Project structure

```
src/app/            routes: landing, login, onboarding, explore, assessment, gap,
                    roadmap, projects, dashboard, coach, interview, passport/[slug]
src/components/     shared UI shell and presentational components
src/lib/db.ts       schema, connection, query helpers
src/lib/seed.ts     career taxonomy + demo student
src/lib/engine.ts   deterministic scoring, planning, matching, diffing
src/lib/ai.ts       provider-agnostic AI with validation and fallback
src/lib/actions.ts  server actions (all mutations)
src/lib/auth.ts     sessions, password hashing
```

---

## Reliability & explainability pass (rev 63)

### Explainable readiness (Phase 4)

`readinessFor()` no longer treats roadmap checkboxes as skill evidence. The score is built only from
things a student can prove, and every component is shown in the UI (`src/components/readiness.tsx`):

| Component | Weight | What it measures |
|---|---|---|
| Requirement coverage | 0.55 | Role requirement weight covered by current effective skill levels |
| Demonstrated proficiency | 0.30 | Assessed levels count fully; self-ratings count at half |
| Project evidence | 0.15 | Completed projects whose skills cover role requirements |

**Plan momentum** (share of roadmap tasks done) is displayed as information but carries **zero weight**,
so clicking tasks cannot inflate readiness. Readiness appears on the dashboard and the gap analysis page
with a per-component breakdown.

### Demo reliability (Phase 6)

- Every long-running action uses `SubmitButton` / `TaskToggle` (`src/components/submit.tsx`), which shows a
  spinner, disables itself while pending, and prevents duplicate submissions of expensive AI calls.
- `src/app/loading.tsx` streams a skeleton for the force-dynamic routes.
- `src/app/error.tsx` and `src/app/not-found.tsx` replace the framework defaults; the 404 also explains the
  difference between a missing page and a Career Passport that has not been made public.

### AI transparency

- Content provenance is shown next to generated text (`AiTag`), and the gap page states explicitly that
  scores come from the rules engine.
- The **"How this was generated"** panel (`src/components/ai-log.tsx`) reads the `ai_runs` audit log and lists
  each model call with provider, model, latency and outcome, or says plainly that no model call was made.

### Known limitations

1. **Live model calls require a key.** Set `LLM_API_KEY` (optionally `LLM_MODEL`, `LLM_BASE_URL`) in
   Settings → Environment variables. Without it the app runs the deterministic, clearly labelled fallback
   engine — no feature is broken, but generated text is rules-based.
2. **Persistence runs on Supabase PostgreSQL.** Storage moved off the old single-file SQLite database to
   the connected Postgres instance (`src/lib/db.ts`, `pg` driver; 27 tables created by `src/lib/schema.ts`).
   This was verified across a redeploy: `/api/health` reported the identical seeded journey
   (`attempts: 18`, `roadmaps: 1`, 53 skills, 10 roles) before and after revision 113 rolled out, so student
   profiles, assessments, roadmaps and project progress survive deployments. `DATABASE_URL` must stay
   configured — the app fails loudly instead of falling back to temporary local storage that would silently
   lose data. `GET /api/health` reports the mode, host, table count, seed version, row counts and query
   timings, which makes persistence demonstrable during judging.
3. **The first render after an idle period takes roughly 5–7 seconds.** The Supabase pooler is in
   `ap-northeast-1`, so a cold TLS connection costs about 1.1s and a warm query about 166ms (both reported by
   `/api/health` under `timings`). The schema batch no longer re-runs per request (it is recorded in `meta`),
   demo sign-in no longer rebuilds the journey, and nav prefetching is off so eight authenticated renders no
   longer compete for one vCPU. `src/app/loading.tsx` covers the remaining wait with a skeleton, and pages
   are noticeably faster once the pool is warm. For a demo, open the dashboard once before presenting.
4. Career recommendation rationale, project rationale and learning-activity descriptions are still
   templated rather than model-generated.
