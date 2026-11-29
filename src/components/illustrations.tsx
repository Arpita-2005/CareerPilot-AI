/**
 * Three flat inline illustrations (login, onboarding welcome, shared empty
 * state). Indigo plus neutral greys only, no external URLs, no gradients.
 */

const INDIGO = "#4F46E5";
const INDIGO_SOFT = "#EEF2FF";
const GREY = "#CBD5E1";
const GREY_SOFT = "#F1F5F9";

export function LoginArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="360"
      height="280"
      viewBox="0 0 360 280"
      fill="none"
      role="img"
      aria-label="A student profile turning into a step-by-step career plan"
    >
      <rect x="24" y="28" width="312" height="224" rx="18" fill={GREY_SOFT} />
      <rect x="52" y="56" width="152" height="104" rx="14" fill="#FFFFFF" stroke={GREY} />
      <circle cx="82" cy="86" r="14" fill={INDIGO_SOFT} stroke={INDIGO} />
      <rect x="106" y="78" width="74" height="8" rx="4" fill={GREY} />
      <rect x="106" y="94" width="52" height="8" rx="4" fill={GREY} />
      <rect x="68" y="118" width="112" height="6" rx="3" fill={GREY_SOFT} />
      <rect x="68" y="132" width="86" height="6" rx="3" fill={GREY_SOFT} />

      <rect x="52" y="172" width="152" height="52" rx="12" fill="#FFFFFF" stroke={GREY} />
      <rect x="68" y="188" width="88" height="6" rx="3" fill={GREY} />
      <rect x="68" y="202" width="60" height="6" rx="3" fill={GREY_SOFT} />

      <path d="M214 150h34" stroke={INDIGO} strokeWidth="2" strokeLinecap="round" strokeDasharray="4 5" />
      <path d="M242 144l8 6-8 6" stroke={INDIGO} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

      <rect x="256" y="56" width="52" height="168" rx="12" fill="#FFFFFF" stroke={GREY} />
      <circle cx="282" cy="86" r="16" fill="none" stroke={INDIGO} strokeWidth="4" />
      <path d="M282 86l0-9" stroke={INDIGO} strokeWidth="4" strokeLinecap="round" />
      <rect x="268" y="118" width="28" height="6" rx="3" fill={GREY} />
      <rect x="268" y="134" width="28" height="6" rx="3" fill={GREY_SOFT} />
      <rect x="268" y="150" width="28" height="6" rx="3" fill={GREY_SOFT} />
      <rect x="268" y="166" width="18" height="6" rx="3" fill={INDIGO} />
    </svg>
  );
}

export function WelcomeArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="320"
      height="220"
      viewBox="0 0 320 220"
      fill="none"
      role="img"
      aria-label="A path with three milestones leading to a goal"
    >
      <rect x="16" y="16" width="288" height="188" rx="18" fill={GREY_SOFT} />
      <path
        d="M56 168c46 0 34-44 82-44s44-40 96-40"
        stroke={GREY}
        strokeWidth="4"
        strokeLinecap="round"
        strokeDasharray="2 10"
      />
      <circle cx="56" cy="168" r="10" fill="#FFFFFF" stroke={INDIGO} strokeWidth="3" />
      <circle cx="138" cy="124" r="10" fill="#FFFFFF" stroke={INDIGO} strokeWidth="3" />
      <circle cx="234" cy="84" r="12" fill={INDIGO} />
      <path d="M228 84l4 4 8-9" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="42" y="188" width="60" height="7" rx="3.5" fill={GREY} />
      <rect x="120" y="146" width="52" height="7" rx="3.5" fill={GREY} />
      <rect x="206" y="106" width="64" height="7" rx="3.5" fill={GREY} />
    </svg>
  );
}

export function EmptyArt({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      width="120"
      height="96"
      viewBox="0 0 120 96"
      fill="none"
      role="img"
      aria-label="An empty page waiting for your next step"
    >
      <rect x="18" y="10" width="84" height="72" rx="12" fill={GREY_SOFT} stroke={GREY} />
      <rect x="34" y="30" width="52" height="7" rx="3.5" fill={GREY} />
      <rect x="34" y="46" width="38" height="7" rx="3.5" fill={GREY} />
      <circle cx="88" cy="74" r="14" fill={INDIGO} />
      <path d="M88 68v12M82 74h12" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
