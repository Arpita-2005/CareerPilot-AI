"use client";

import { useEffect, useRef } from "react";
import { demoAction } from "@/lib/actions";

/**
 * Landing links to /login?demo=1 for a one-click demo. The demo sign-in is a
 * server action (POST), so this submits the form as soon as it mounts.
 */
export function DemoAutoLogin() {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.requestSubmit();
  }, []);

  return (
    <form ref={formRef} action={demoAction}>
      <div className="card card-flat">
        <p className="small" style={{ margin: "0 0 12px" }}>
          Signing you in as the demo student…
        </p>
        <button className="btn btn-primary btn-wide" type="submit">
          Continue to the demo
        </button>
      </div>
    </form>
  );
}
