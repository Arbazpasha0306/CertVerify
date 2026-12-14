export function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Privacy Policy
        </h1>
        <p className="mt-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          CertVerify Educational Demonstration Platform
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <section>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              1. Verification Lookup Data
            </h2>
            <p className="mt-1.5">
              When a visitor queries a credential ID on CertVerify, the application records the
              queried credential identifier, match status, and timestamp in the local{' '}
              <code className="font-mono">verification_logs</code> table for administrative
              statistics. No third-party tracking cookies or external analytics scripts are used.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              2. Certificate Registry Records
            </h2>
            <p className="mt-1.5">
              Publicly verifiable fields (recipient name, course title, issuing organization,
              completion date, skills, and description) are displayed to anyone holding a valid
              credential ID or verification URL.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              3. Administrator Authentication
            </h2>
            <p className="mt-1.5">
              Administrator passwords are stored exclusively as salted{' '}
              <code className="font-mono">bcrypt</code> hashes in MySQL. Active login sessions use
              signed JSON Web Tokens stored in browser{' '}
              <code className="font-mono">sessionStorage</code>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
