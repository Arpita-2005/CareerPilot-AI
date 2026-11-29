"use client";

import { useState } from "react";
import { saveProfileAction } from "@/lib/actions";
import { SubmitButton } from "@/components/submit";
import { WelcomeArt } from "@/components/illustrations";

type Skill = { id: string; name: string; category: string };
type Interest = { id: string; label: string };

const EDUCATION = ["B.Tech", "B.E.", "B.Sc", "BCA", "B.Com", "M.Tech", "MCA", "M.Sc", "Diploma", "Other"];
const YEARS = [1, 2, 3, 4, 5, 6];

const STEP_TITLES = ["You", "Your time", "Your interests", "Your skills", "Review"];

export function OnboardingWizard({
  profile,
  name,
  interests,
  chosenInterests,
  skills,
}: {
  profile: {
    full_name?: string | null;
    education_level?: string | null;
    degree?: string | null;
    field_of_study?: string | null;
    year_of_study?: number | null;
    goal_status?: string | null;
    weekly_hours?: number | null;
    timeline_weeks?: number | null;
  } | null;
  name: string;
  interests: Interest[];
  chosenInterests: string[];
  skills: Skill[];
}) {
  const [step, setStep] = useState(0);
  const [goal, setGoal] = useState(profile?.goal_status || "unsure");
  const [hours, setHours] = useState(profile?.weekly_hours ?? 8);
  const [weeks, setWeeks] = useState(profile?.timeline_weeks ?? 12);
  const last = STEP_TITLES.length - 1;

  const shown = (index: number) => (step === index ? "stepcard" : "stepcard hidden-step");

  return (
    <form action={saveProfileAction} className="stack">
      <div className="card">
        <div className="row" style={{ justifyContent: "space-between", marginBottom: 10 }}>
          <span className="small" style={{ fontWeight: 600 }}>
            Step {step + 1} of {STEP_TITLES.length}
          </span>
          <span className="small muted">{STEP_TITLES[step]}</span>
        </div>
        <div className="meter" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEP_TITLES.length}>
          <span style={{ width: `${((step + 1) / STEP_TITLES.length) * 100}%` }} />
        </div>
      </div>

      {/* Step 1 — background */}
      <section className={shown(0)} aria-hidden={step !== 0}>
        <div className="card">
          <div className="onboard-art">
            <WelcomeArt />
          </div>
          <h2 style={{ fontSize: 20, margin: "0 0 6px" }}>Who are you?</h2>
          <p className="small muted" style={{ margin: "0 0 16px" }}>
            We use this to name your plan. Nothing is shared publicly.
          </p>
          <div className="grid-2">
            <div className="field">
              <label className="label" htmlFor="full_name">
                Full name
              </label>
              <input className="input" id="full_name" name="full_name" defaultValue={profile?.full_name || name} required />
            </div>
            <div className="field">
              <label className="label" htmlFor="education_level">
                Education level
              </label>
              <select className="select" id="education_level" name="education_level" defaultValue={profile?.education_level || "B.Tech"}>
                {EDUCATION.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="label" htmlFor="degree">
                Degree / programme
              </label>
              <input
                className="input"
                id="degree"
                name="degree"
                placeholder="B.Tech Computer Science"
                defaultValue={profile?.degree ?? ""}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="field_of_study">
                Specialisation
              </label>
              <input
                className="input"
                id="field_of_study"
                name="field_of_study"
                placeholder="Computer Science"
                defaultValue={profile?.field_of_study ?? ""}
              />
            </div>
            <div className="field">
              <label className="label" htmlFor="year_of_study">
                Year of study
              </label>
              <select className="select" id="year_of_study" name="year_of_study" defaultValue={String(profile?.year_of_study ?? 2)}>
                {YEARS.map((year) => (
                  <option key={year} value={year}>
                    {year === 1 ? "1st year" : year === 2 ? "2nd year" : year === 3 ? "3rd year" : `${year}th year`}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Step 2 — goal + time */}
      <section className={shown(1)} aria-hidden={step !== 1}>
        <div className="card stack">
          <div>
            <h2 style={{ fontSize: 20, margin: "0 0 6px" }}>Where are you with your career goal?</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Not sure yet is a valid answer — we will rank options for you.
            </p>
          </div>
          <input type="hidden" name="goal_status" value={goal} />
          <div className="stack-sm">
            {[
              { value: "unsure", title: "I'm not sure yet", body: "Show me careers that fit my interests." },
              { value: "decided", title: "I know the role I want", body: "Build the plan around my target role." },
              { value: "switching", title: "I'm switching tracks", body: "Credit what I already know and fill the rest." },
            ].map((option) => (
              <button
                key={option.value}
                type="button"
                className={`option${goal === option.value ? " option-on" : ""}`}
                onClick={() => setGoal(option.value)}
                aria-pressed={goal === option.value}
              >
                <span style={{ fontWeight: 600 }}>{option.title}</span>
                <span className="small muted">{option.body}</span>
              </button>
            ))}
          </div>

          <div className="grid-2" style={{ marginTop: 8 }}>
            <div className="field">
              <label className="label" htmlFor="weekly_hours">
                Hours per week
              </label>
              <input
                className="input"
                id="weekly_hours"
                name="weekly_hours"
                type="number"
                min={2}
                max={40}
                value={hours}
                onChange={(event) => setHours(Number(event.target.value))}
              />
              <span className="hint">Be realistic. College weeks vary.</span>
            </div>
            <div className="field">
              <label className="label" htmlFor="timeline_weeks">
                Weeks until job-ready
              </label>
              <input
                className="input"
                id="timeline_weeks"
                name="timeline_weeks"
                type="number"
                min={4}
                max={40}
                value={weeks}
                onChange={(event) => setWeeks(Number(event.target.value))}
              />
              <span className="hint">
                That is about {Math.max(0, hours) * Math.max(0, weeks)} hours in total.
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Step 3 — interests */}
      <section className={shown(2)} aria-hidden={step !== 2}>
        <div className="card">
          <h2 style={{ fontSize: 20, margin: "0 0 6px" }}>What interests you?</h2>
          <p className="small muted" style={{ margin: "0 0 16px" }}>
            Pick at least two. These rank your career options.
          </p>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            {interests.map((interest) => (
              <label key={interest.id} className="chip" style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  name="interests"
                  value={interest.id}
                  defaultChecked={chosenInterests.includes(interest.id)}
                  style={{ marginRight: 8 }}
                />
                {interest.label}
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Step 4 — existing skills */}
      <section className={shown(3)} aria-hidden={step !== 3}>
        <div className="card">
          <h2 style={{ fontSize: 20, margin: "0 0 6px" }}>Which of these do you already use?</h2>
          <p className="small muted" style={{ margin: "0 0 16px" }}>
            A starting point only — short quizzes later decide your real level.
          </p>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            {skills.map((skill) => (
              <label key={skill.id} className="chip" style={{ cursor: "pointer" }} title={skill.category}>
                <input type="checkbox" name="known_skills" value={skill.id} style={{ marginRight: 8 }} />
                {skill.name}
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* Step 5 — review */}
      <section className={shown(4)} aria-hidden={step !== 4}>
        <div className="card stack">
          <h2 style={{ fontSize: 20, margin: 0 }}>
            Ready — {hours} hours a week for {weeks} weeks
          </h2>
          <p className="small muted" style={{ margin: 0 }}>
            Next we rank career options for you, then check a few skills and build your weekly plan. You can change any of this later.
          </p>
        </div>
      </section>

      <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
        {step > 0 ? (
          <button type="button" className="btn btn-ghost" onClick={() => setStep((value) => value - 1)}>
            Back
          </button>
        ) : null}
        {step < last ? (
          <button type="button" className="btn btn-primary" onClick={() => setStep((value) => value + 1)}>
            Continue
          </button>
        ) : (
          <SubmitButton className="btn btn-primary" pendingLabel="Saving…">
            Save and see my careers
          </SubmitButton>
        )}
      </div>
    </form>
  );
}
