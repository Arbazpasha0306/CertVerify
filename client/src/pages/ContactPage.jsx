import { Mail, MessageSquare, ShieldAlert } from 'lucide-react';

export function ContactPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <h1 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
          Contact CertVerify
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          Need assistance validating a credential ID or administering records in this CertVerify
          project instance? Reach out to your registry administrator using the channels below.
        </p>

        <div className="mt-8 space-y-4">
          <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
            <Mail className="mt-0.5 h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Verification Support (Demo)
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Email:{' '}
                <span className="font-mono text-slate-800 dark:text-slate-200">
                  support@certverify.example
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
            <MessageSquare
              className="mt-0.5 h-5 w-5 text-indigo-600 dark:text-indigo-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Issuing Organization Inquiries
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Contact the issuing institution listed on the certificate directly if recipient
                names or completion dates require correction.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-4 rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 text-amber-600 dark:text-amber-400"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                Report Suspicious Credentials
              </h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                If a credential ID returns &ldquo;Certificate Not Found&rdquo;, verify the exact
                alphanumeric string with the candidate before reporting discrepancies.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
