import { Award, Building2, CheckCircle2, SearchCheck } from 'lucide-react';

export function StatsOverview({ statistics, loading }) {
  const successRate =
    statistics && statistics.totalVerifications > 0
      ? Math.round((statistics.successfulVerifications / statistics.totalVerifications) * 100)
      : 0;

  const cards = [
    {
      label: 'Total Certificates',
      value: statistics?.totalCertificates ?? '—',
      subtext: `${statistics?.issuedLast30Days ?? 0} issued in last 30 days`,
      icon: Award,
      iconBg: 'bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400',
      accent: 'from-blue-500 to-indigo-500',
    },
    {
      label: 'Issuing Organizations',
      value: statistics?.totalOrganizations ?? '—',
      subtext: 'Active institutions in registry',
      icon: Building2,
      iconBg: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400',
      accent: 'from-indigo-500 to-violet-500',
    },
    {
      label: 'Verification Checks',
      value: statistics?.totalVerifications ?? '—',
      subtext: `${statistics?.successfulVerifications ?? 0} verified / ${statistics?.failedVerifications ?? 0} not found`,
      icon: SearchCheck,
      iconBg: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400',
      accent: 'from-emerald-500 to-teal-500',
    },
    {
      label: 'Verification Match Rate',
      value: statistics ? `${successRate}%` : '—',
      subtext: 'Valid lookup ratio',
      icon: CheckCircle2,
      iconBg: 'bg-teal-50 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400',
      accent: 'from-teal-500 to-cyan-500',
      progress: statistics ? successRate : null,
    },
  ];

  return (
    <section
      aria-label="Registry Statistics"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.accent}`} />
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {card.label}
                </p>
                {loading ? (
                  <div className="mt-2.5 h-7 w-16 animate-pulse rounded-lg bg-slate-200 dark:bg-slate-800" />
                ) : (
                  <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
                    {card.value}
                  </p>
                )}
              </div>
              <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${card.iconBg}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>

            {typeof card.progress === 'number' && !loading ? (
              <div className="mt-3">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                    style={{ width: `${Math.min(100, Math.max(0, card.progress))}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{card.subtext}</p>
              </div>
            ) : (
              <p className="mt-2.5 text-xs text-slate-500 dark:text-slate-400">{card.subtext}</p>
            )}
          </div>
        );
      })}
    </section>
  );
}
