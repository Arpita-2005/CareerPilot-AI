import { Shell, PageHead, Card } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { saveProfileAction } from "@/lib/actions";
import { demoPrefillAction } from "@/lib/engagement-actions";
import { SubmitButton } from "@/components/submit";
import { INTERESTS } from "@/lib/seed";
import { all } from "@/lib/db";
import { getInterests, getProfile } from "@/lib/engine";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const chosen = new Set((await getInterests(user.id)).map((row) => row.interest));
  const skills = await all<{ id: string; name: string; category: string }>(
    "SELECT id, name, category FROM skills ORDER BY category, name",
  );

  return (
    <Shell user={user} active="/onboarding">
      <PageHead
        eyebrow="Step 1 of 4"
        title="Tell us where you actually are"
        lead="This profile drives every recommendation. Be honest about your hours — the roadmap is built around the time you really have, not an ideal week."
      />

      <Card className="card-flat" style={{ marginBottom: 16 }}>
        <div className="spread" style={{ gap: 12, flexWrap: "wrap" }}>
          <div style={{ maxWidth: 520 }}>
            <h2 style={{ margin: "0 0 4px", fontSize: "1rem" }}>In a hurry?</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Save a realistic sample student — 3rd-year IT, AI and data interests, 8 hours a week — and jump straight to career
              discovery. You can edit any of it later.
            </p>
          </div>
          <form action={demoPrefillAction}>
            <SubmitButton className="btn btn-ghost" pendingLabel="Filling…">
              Try demo profile
            </SubmitButton>
          </form>
        </div>
      </Card>

      <form action={saveProfileAction} className="stack">
        <Card>
          <h2 style={{ margin: "0 0 14px", fontSize: "1.05rem" }}>Academic background</h2>
          <div className="grid-2">
            <div className="field">
              <label className="label" htmlFor="full_name">Full name</label>
              <input className="input" id="full_name" name="full_name" defaultValue={profile?.full_name || user.name} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="education_level">Education level</label>
              <select className="select" id="education_level" name="education_level" defaultValue={profile?.education_level || "B.Tech"}>
                {["B.Tech", "B.E.", "B.Sc", "BCA", "B.Com", "M.Tech", "MCA", "M.Sc", "Diploma", "Other"].map((option) => (
                  <option key={option} value={option}>{option}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="degree">Degree / programme</label>
              <input className="input" id="degree" name="degree" placeholder="B.Tech Computer Science" defaultValue={profile?.degree} />
            </div>
            <div className="field">
              <label className="label" htmlFor="field_of_study">Specialisation</label>
              <input className="input" id="field_of_study" name="field_of_study" placeholder="Computer Science" defaultValue={profile?.field_of_study} />
            </div>
            <div className="field">
              <label className="label" htmlFor="year_of_study">Year of study</label>
              <select className="select" id="year_of_study" name="year_of_study" defaultValue={String(profile?.year_of_study ?? 2)}>
                {[1, 2, 3, 4, 5, 6].map((year) => (
                  <option key={year} value={year}>{year === 1 ? "1st year" : year === 2 ? "2nd year" : year === 3 ? "3rd year" : `${year}th year`}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="goal_status">Where are you with your career goal?</label>
              <select className="select" id="goal_status" name="goal_status" defaultValue={profile?.goal_status || "unsure"}>
                <option value="unsure">Still exploring — no fixed target yet</option>
                <option value="decided">I know the role I want</option>
                <option value="switching">Switching from another track</option>
              </select>
            </div>
          </div>
        </Card>

        <Card>
          <h2 style={{ margin: "0 0 6px", fontSize: "1.05rem" }}>Time you can commit</h2>
          <p className="small muted" style={{ margin: "0 0 14px" }}>
            Used to size every phase. Changing this later re-plans the roadmap instead of letting you fall behind.
          </p>
          <div className="grid-2">
            <div className="field">
              <label className="label" htmlFor="weekly_hours">Study hours per week</label>
              <input className="input" id="weekly_hours" name="weekly_hours" type="number" min={2} max={40} defaultValue={profile?.weekly_hours ?? 10} />
            </div>
            <div className="field">
              <label className="label" htmlFor="timeline_weeks">Weeks until you want to be job-ready</label>
              <input className="input" id="timeline_weeks" name="timeline_weeks" type="number" min={4} max={40} defaultValue={profile?.timeline_weeks ?? 12} />
            </div>
          </div>
        </Card>

        <Card>
          <h2 style={{ margin: "0 0 6px", fontSize: "1.05rem" }}>What interests you?</h2>
          <p className="small muted" style={{ margin: "0 0 14px" }}>Pick at least two. These weight career discovery — they do not restrict it.</p>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            {INTERESTS.map((interest) => (
              <label key={interest.id} className="chip" style={{ cursor: "pointer" }}>
                <input type="checkbox" name="interests" value={interest.id} defaultChecked={chosen.has(interest.id)} style={{ marginRight: 6 }} />
                {interest.label}
              </label>
            ))}
          </div>
        </Card>

        <Card>
          <h2 style={{ margin: "0 0 6px", fontSize: "1.05rem" }}>Which of these do you already use?</h2>
          <p className="small muted" style={{ margin: "0 0 14px" }}>
            A self-rating of &ldquo;comfortable&rdquo;. The assessment will verify it — self-ratings never override a scored result.
          </p>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            {skills.map((skill) => (
              <label key={skill.id} className="chip" style={{ cursor: "pointer" }} title={skill.category}>
                <input type="checkbox" name="known_skills" value={skill.id} style={{ marginRight: 6 }} />
                {skill.name}
              </label>
            ))}
          </div>
        </Card>

        <div className="row" style={{ gap: 12 }}>
          <button className="btn btn-primary" type="submit">Save profile &amp; explore careers →</button>
          <span className="small muted">Next: ranked career paths with a fit explanation.</span>
        </div>
      </form>
    </Shell>
  );
}
