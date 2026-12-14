import { Link } from 'react-router-dom';
import { CheckCircle2, Database, Lock, ShieldCheck } from 'lucide-react';

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-7 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700 dark:border-blue-800/70 dark:bg-blue-950/60 dark:text-blue-300">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          <span>About CertVerify</span>
        </div>

        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          Transparent Certificate Verification for Modern Learning
        </h1>

        <p className="mt-4 text-base leading-relaxed text-slate-600 dark:text-slate-300">
          CertVerify is an independent educational web application built to demonstrate how
          academic institutions, training collectives, and skill guilds can issue verifiable
          digital credentials backed by a structured relational database.
        </p>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
            <CheckCircle2 className="h-6 w-6 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Unique Identifiers</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Every issued credential has a unique ID and canonical verification URL for direct
              sharing.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
            <Database className="h-6 w-6 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Relational Integrity</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Backed by MySQL with indexed lookups, foreign keys, and verification audit timestamps.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-800/50">
            <Lock className="h-6 w-6 text-indigo-600 dark:text-indigo-400" aria-hidden="true" />
            <h2 className="mt-3 text-base font-bold text-slate-900 dark:text-white">Protected Issuance</h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
              Only authenticated administrators can issue, modify, or delete registry records.
            </p>
          </div>
        </div>

        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50/70 p-5 text-sm text-amber-900 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-200">
          <strong>Educational Independence Notice:</strong> CertVerify is an independent project
          created solely for educational demonstration. Sample certificates use fictional recipients
          and fictional organizations and are not affiliated with Coursera or any third-party
          platform.
        </div>

        <div className="mt-8">
          <Link
            to="/verify"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:from-blue-700 hover:to-indigo-700"
          >
            Verify a Credential Now
          </Link>
        </div>
      </div>
    </div>
  );
}
