import type { StoredNote } from "@/lib/ai";
import { SubmitButton } from "@/components/submit";
import { explainMatchesAction } from "@/lib/actions";

/**
 * Language-model explanations for items the engine already picked.
 *
 * The deterministic engine decides *which* careers, projects and activities are
 * right — that keeps ranking consistent between runs. The model only explains
 * why, in the student's own context, and every explanation carries its model
 * name so judges can tell generated text from computed numbers.
 */

export function ExplainNotesButton({
  kind,
  roleId,
  label,
  hint,
}: {
  kind: "role" | "project" | "task";
  roleId?: string;
  label: string;
  hint?: string;
}) {
  return (
    <form action={explainMatchesAction} style={{ marginTop: 12 }}>
      <input type="hidden" name="kind" value={kind} />
      {roleId ? <input type="hidden" name="roleId" value={roleId} /> : null}
      <SubmitButton className="btn btn-ghost btn-sm" pendingLabel="Asking the model…">
        {label}
      </SubmitButton>
      {hint ? (
        <p className="tiny muted" style={{ margin: "6px 0 0" }}>
          {hint}
        </p>
      ) : null}
    </form>
  );
}

export function NoteBlock({ note }: { note?: StoredNote }) {
  if (!note) return null;
  return (
    <div className="card card-flat" style={{ marginTop: 12, padding: 14 }}>
      <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 6 }}>
        <span className="badge badge-ai">AI explanation</span>
        <span className="tiny mono muted">{note.model || "model"}</span>
      </div>
      <p className="small" style={{ margin: "0 0 6px", lineHeight: 1.55 }}>
        {note.why}
      </p>
      <p className="tiny muted" style={{ margin: 0 }}>
        <strong style={{ color: "var(--ink)" }}>Proof: </strong>
        {note.proof}
      </p>
    </div>
  );
}
