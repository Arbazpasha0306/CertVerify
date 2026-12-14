import { useEffect, useState } from 'react';

/**
 * Reusable drifting SVG network background (Option 2: Verification Constellation).
 * - Stays behind content with pointer-events-none so it never blocks clicks.
 * - Uses transform and opacity only for smooth 60fps performance.
 * - Pauses CSS animations automatically when the browser tab is hidden.
 * - Respects prefers-reduced-motion via CSS static fallback.
 * - Pass enabled={false} to turn off cleanly.
 */
export function VerificationNetworkBg({ enabled = true, className = '' }) {
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden
  );

  useEffect(() => {
    if (!enabled) return undefined;

    const handleVisibilityChange = () => {
      setIsTabHidden(document.hidden);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <div
      aria-hidden="true"
      className={`no-print pointer-events-none absolute inset-0 z-0 overflow-hidden select-none ${
        isTabHidden ? 'cv-motion-paused' : ''
      } ${className}`}
    >
      {/* Subtle architectural dot grid */}
      <div className="bg-dot-grid absolute inset-0 opacity-45 dark:opacity-35" />

      {/* Soft ambient trust wash using existing blue/indigo/teal accents */}
      <div className="absolute -top-28 left-1/2 h-80 w-[44rem] -translate-x-1/2 rounded-full bg-gradient-to-r from-blue-500/10 via-indigo-500/10 to-emerald-400/10 blur-3xl dark:from-blue-600/15 dark:via-indigo-600/12 dark:to-emerald-500/10" />

      {/* Drifting Verification Network SVG */}
      <svg
        viewBox="0 0 1200 620"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-75 dark:opacity-65"
      >
        {/* Layer A: Primary blue/indigo constellation */}
        <g
          className="cv-net-a text-blue-600/20 dark:text-blue-400/20"
          stroke="currentColor"
          strokeWidth="1.1"
          fill="none"
        >
          <line x1="90" y1="110" x2="250" y2="175" />
          <line x1="250" y1="175" x2="415" y2="95" />
          <line x1="250" y1="175" x2="195" y2="345" />
          <line x1="195" y1="345" x2="385" y2="410" />
          <line x1="415" y1="95" x2="610" y2="155" />
          <line x1="385" y1="410" x2="570" y2="520" />
          <line x1="610" y1="155" x2="775" y2="90" />

          <circle cx="90" cy="110" r="3.5" className="cv-node-pulse fill-blue-600/45 stroke-none dark:fill-blue-400/45" />
          <circle
            cx="250"
            cy="175"
            r="4.5"
            className="cv-node-pulse fill-indigo-600/45 stroke-none dark:fill-indigo-400/45"
            style={{ animationDelay: '0.7s' }}
          />
          <circle
            cx="415"
            cy="95"
            r="3.5"
            className="cv-node-pulse fill-blue-600/45 stroke-none dark:fill-blue-400/45"
            style={{ animationDelay: '1.4s' }}
          />
          <circle
            cx="195"
            cy="345"
            r="4"
            className="cv-node-pulse fill-emerald-500/45 stroke-none dark:fill-emerald-400/40"
            style={{ animationDelay: '2.1s' }}
          />
          <circle
            cx="385"
            cy="410"
            r="3.5"
            className="cv-node-pulse fill-blue-600/40 stroke-none dark:fill-blue-400/40"
            style={{ animationDelay: '0.4s' }}
          />
          <circle
            cx="570"
            cy="520"
            r="3"
            className="cv-node-pulse fill-indigo-500/40 stroke-none dark:fill-indigo-400/40"
            style={{ animationDelay: '1.9s' }}
          />
        </g>

        {/* Layer B: Secondary indigo/emerald constellation */}
        <g
          className="cv-net-b text-indigo-600/18 dark:text-indigo-400/18"
          stroke="currentColor"
          strokeWidth="1.1"
          fill="none"
        >
          <line x1="610" y1="155" x2="715" y2="330" />
          <line x1="775" y1="90" x2="965" y2="145" />
          <line x1="965" y1="145" x2="1115" y2="95" />
          <line x1="965" y1="145" x2="890" y2="325" />
          <line x1="715" y1="330" x2="890" y2="325" />
          <line x1="890" y1="325" x2="1060" y2="455" />
          <line x1="715" y1="330" x2="640" y2="515" />

          <circle
            cx="610"
            cy="155"
            r="4"
            className="cv-node-pulse fill-indigo-600/40 stroke-none dark:fill-indigo-400/40"
            style={{ animationDelay: '1.1s' }}
          />
          <circle
            cx="775"
            cy="90"
            r="3.5"
            className="cv-node-pulse fill-blue-600/40 stroke-none dark:fill-blue-400/40"
            style={{ animationDelay: '2.4s' }}
          />
          <circle
            cx="965"
            cy="145"
            r="4.5"
            className="cv-node-pulse fill-emerald-500/45 stroke-none dark:fill-emerald-400/40"
            style={{ animationDelay: '0.5s' }}
          />
          <circle
            cx="1115"
            cy="95"
            r="3.5"
            className="cv-node-pulse fill-blue-600/40 stroke-none dark:fill-blue-400/40"
            style={{ animationDelay: '1.6s' }}
          />
          <circle
            cx="890"
            cy="325"
            r="4"
            className="cv-node-pulse fill-indigo-600/40 stroke-none dark:fill-indigo-400/40"
            style={{ animationDelay: '2.7s' }}
          />
          <circle
            cx="715"
            cy="330"
            r="3.5"
            className="cv-node-pulse fill-blue-600/40 stroke-none dark:fill-blue-400/40"
            style={{ animationDelay: '0.9s' }}
          />
          <circle
            cx="1060"
            cy="455"
            r="3.5"
            className="cv-node-pulse fill-emerald-500/40 stroke-none dark:fill-emerald-400/40"
            style={{ animationDelay: '2.0s' }}
          />
        </g>
      </svg>
    </div>
  );
}
