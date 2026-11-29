"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { replanAction } from "@/lib/actions";
import { weeklyCheckinAction } from "@/lib/engagement-actions";
import { SubmitButton } from "@/components/submit";

/**
 * "Change my schedule" — a side sheet on desktop, a bottom sheet on mobile.
 * It only wraps the two forms that already existed (re-plan and weekly
 * check-in); the actions themselves are unchanged.
 */
export function ScheduleSheet({
  weeklyHours,
  timelineWeeks,
  label = "Change my schedule",
  className = "btn btn-ghost",
  checkinHref = false,
}: {
  weeklyHours: number;
  timelineWeeks: number;
  label?: string;
  className?: string;
  checkinHref?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>

      {open && mounted
        ? createPortal(
            <div className="sheetwrap" onClick={() => setOpen(false)}>
              <div
                className="sheetpanel"
                role="dialog"
                aria-modal="true"
                aria-label="Change my schedule"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="sheetpanel-head">
                  <div>
                    <h2 style={{ margin: 0, fontSize: 20 }}>Change my schedule</h2>
                    <p className="small muted" style={{ margin: "4px 0 0" }}>
                      Finished work is kept. Only what is left gets rescaled.
                    </p>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
                    Close
                  </button>
                </div>

                <div className="sheetpanel-body">
                  <form action={replanAction} className="stack-sm">
                    <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
                      <div className="field" style={{ margin: 0 }}>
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
                          defaultValue={weeklyHours}
                          style={{ width: 120 }}
                        />
                      </div>
                      <div className="field" style={{ margin: 0 }}>
                        <label className="label" htmlFor="timeline_weeks">
                          Weeks
                        </label>
                        <input
                          className="input"
                          id="timeline_weeks"
                          name="timeline_weeks"
                          type="number"
                          min={4}
                          max={40}
                          defaultValue={timelineWeeks}
                          style={{ width: 120 }}
                        />
                      </div>
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="reason">
                        What changed?
                      </label>
                      <input className="input" id="reason" name="reason" maxLength={200} placeholder="Exams for three weeks" />
                    </div>
                    <SubmitButton className="btn btn-primary btn-wide" pendingLabel="Re-planning…">
                      Update my plan
                    </SubmitButton>
                  </form>

                  <div className="divider" />

                  <form action={weeklyCheckinAction} className="stack-sm" id={checkinHref ? "checkin" : undefined}>
                    <div>
                      <h3 style={{ margin: 0 }}>Weekly check-in</h3>
                      <p className="small muted" style={{ margin: "4px 0 0" }}>
                        Three questions, two minutes. Your plan re-scales around the hours you really have.
                      </p>
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="finished">
                        What did you finish?
                      </label>
                      <input className="input" id="finished" name="finished" maxLength={500} placeholder="Python basics and two quiz checks" />
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="blocked">
                        What blocked you?
                      </label>
                      <input className="input" id="blocked" name="blocked" maxLength={500} placeholder="Exams for three weeks" />
                    </div>
                    <div className="field" style={{ margin: 0 }}>
                      <label className="label" htmlFor="hours_next">
                        Hours available next week
                      </label>
                      <input
                        className="input"
                        id="hours_next"
                        name="hours_next"
                        type="number"
                        min={2}
                        max={40}
                        defaultValue={weeklyHours}
                        style={{ width: 140 }}
                      />
                    </div>
                    <SubmitButton className="btn btn-ghost btn-wide" pendingLabel="Saving…">
                      Submit check-in
                    </SubmitButton>
                  </form>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
