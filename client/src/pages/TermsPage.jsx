export function TermsPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Terms of Use
        </h1>
        <p className="mt-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          CertVerify Educational Demonstration Platform
        </p>

        <div className="mt-6 space-y-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          <section>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              1. Educational Project Scope
            </h2>
            <p className="mt-1.5">
              CertVerify is provided for educational and software-engineering demonstration
              purposes. Pre-populated certificates represent fictional learners and organizations
              labeled as demonstration data.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              2. Permitted Verification Use
            </h2>
            <p className="mt-1.5">
              Verification lookups and PDF exports are intended strictly for confirming the
              authenticity of credentials registered within this platform instance.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              3. No Third-Party Affiliation
            </h2>
            <p className="mt-1.5">
              CertVerify is an independent system and is not endorsed by, partnered with, or
              officially connected to any external online learning marketplace.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
