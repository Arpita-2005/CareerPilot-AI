import { Shell, PageHead, Card } from "@/components/ui";
import { requireUser } from "@/lib/session";
import { demoPrefillAction } from "@/lib/engagement-actions";
import { SubmitButton } from "@/components/submit";
import { INTERESTS } from "@/lib/seed";
import { all } from "@/lib/db";
import { getInterests, getProfile } from "@/lib/engine";
import { OnboardingWizard } from "@/components/onboarding-wizard";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  const chosen = (await getInterests(user.id)).map((row) => row.interest);
  const skills = await all<{ id: string; name: string; category: string }>(
    "SELECT id, name, category FROM skills ORDER BY category, name",
  );

  return (
    <Shell user={user} active="/onboarding">
      <PageHead
        title={profile?.onboarded ? "Your profile" : "Let's set up your plan"}
        lead="Two minutes, one question at a time. You can change everything later."
      />

      <Card className="card-flat" style={{ marginBottom: 16 }}>
        <div className="spread" style={{ gap: 12, flexWrap: "wrap" }}>
          <div style={{ maxWidth: 520 }}>
            <h2 style={{ margin: "0 0 4px", fontSize: 20 }}>In a hurry?</h2>
            <p className="small muted" style={{ margin: 0 }}>
              Fill a realistic sample student — 3rd-year IT, AI and data interests, 8 hours a week — and go straight to career
              options.
            </p>
          </div>
          <form action={demoPrefillAction}>
            <SubmitButton className="btn btn-ghost" pendingLabel="Filling…">
              Try the demo profile
            </SubmitButton>
          </form>
        </div>
      </Card>

      <OnboardingWizard
        profile={profile ?? null}
        name={user.name}
        interests={INTERESTS}
        chosenInterests={chosen}
        skills={skills}
      />
    </Shell>
  );
}
