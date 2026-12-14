export function BrandLogo({ className = '', showSubtitle = false }) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-sm shadow-blue-600/25">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path
            d="M12 2.5L4.5 5.8V11.6C4.5 16.45 7.7 20.9 12 22C16.3 20.9 19.5 16.45 19.5 11.6V5.8L12 2.5Z"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <path
            d="M8.75 12.2L10.95 14.4L15.4 9.95"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      <div className="flex flex-col leading-none">
        <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
          Cert<span className="text-blue-600 dark:text-blue-400">Verify</span>
        </span>
        {showSubtitle && (
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Credential Registry
          </span>
        )}
      </div>
    </div>
  );
}
