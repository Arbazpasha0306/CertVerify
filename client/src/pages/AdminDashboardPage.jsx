import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  Copy,
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { api } from '../services/api.js';
import { StatsOverview } from '../components/admin/StatsOverview.jsx';
import { CertificateFormModal } from '../components/admin/CertificateFormModal.jsx';
import { DeleteConfirmModal } from '../components/admin/DeleteConfirmModal.jsx';
import { StatusBadge } from '../components/common/StatusBadge.jsx';

export function AdminDashboardPage() {
  const { admin } = useAuth();
  const { showToast } = useToast();

  const [certificates, setCertificates] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [recordFilter, setRecordFilter] = useState('all');
  const [loadingCerts, setLoadingCerts] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [bannerMessage, setBannerMessage] = useState(null);

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingCert, setEditingCert] = useState(null);
  const [deletingCert, setDeletingCert] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fetchStatistics = useCallback(async () => {
    setLoadingStats(true);
    try {
      const response = await api.getStatistics();
      setStatistics(response.statistics);
    } catch (error) {
      setBannerMessage({ type: 'error', text: error.message || 'Failed to load statistics.' });
    } finally {
      setLoadingStats(false);
    }
  }, []);

  const fetchCertificates = useCallback(async (search = '') => {
    setLoadingCerts(true);
    try {
      const response = await api.listCertificates(search, 1, 100);
      setCertificates(response.data || []);
    } catch (error) {
      setBannerMessage({ type: 'error', text: error.message || 'Failed to load certificates.' });
    } finally {
      setLoadingCerts(false);
    }
  }, []);

  useEffect(() => {
    fetchStatistics();
  }, [fetchStatistics]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCertificates(searchTerm);
    }, 200);
    return () => clearTimeout(timer);
  }, [searchTerm, fetchCertificates]);

  const filteredCertificates = useMemo(() => {
    if (recordFilter === 'demo') {
      return certificates.filter((cert) => Boolean(cert.is_demo_data));
    }
    if (recordFilter === 'live') {
      return certificates.filter((cert) => !cert.is_demo_data);
    }
    return certificates;
  }, [certificates, recordFilter]);

  const handleOpenCreate = () => {
    setEditingCert(null);
    setFormModalOpen(true);
  };

  const handleOpenEdit = (certificate) => {
    setEditingCert(certificate);
    setFormModalOpen(true);
  };

  const handleSaved = (savedCertificate, wasEditing) => {
    const text = wasEditing
      ? `Updated certificate ${savedCertificate.credential_id}.`
      : `Issued new certificate ${savedCertificate.credential_id}.`;
    setBannerMessage({ type: 'success', text });
    showToast(text);
    fetchCertificates(searchTerm);
    fetchStatistics();
  };

  const handleConfirmDelete = async () => {
    if (!deletingCert) return;
    setIsDeleting(true);
    try {
      await api.deleteCertificate(deletingCert.id);
      const text = `Deleted certificate ${deletingCert.credential_id}.`;
      setBannerMessage({ type: 'success', text });
      showToast(text);
      setDeletingCert(null);
      fetchCertificates(searchTerm);
      fetchStatistics();
    } catch (error) {
      setBannerMessage({ type: 'error', text: error.message || 'Failed to delete certificate.' });
      showToast(error.message || 'Failed to delete certificate.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCopyLink = async (cert) => {
    const url =
      cert.verification_url ||
      `${window.location.origin}/verify/${encodeURIComponent(cert.credential_id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Copied verification link for ${cert.credential_id}`);
    } catch {
      showToast('Clipboard access unavailable', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white sm:text-3xl">
            Admin Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Signed in as{' '}
            <span className="font-semibold text-slate-900 dark:text-white">{admin?.full_name}</span>{' '}
            (<span className="font-mono text-xs">{admin?.username}</span>)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              fetchCertificates(searchTerm);
              fetchStatistics();
              showToast('Refreshed registry data', 'info');
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:from-blue-700 hover:to-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Add Certificate</span>
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {bannerMessage && (
        <div
          role="status"
          className={`flex items-center justify-between rounded-2xl border px-4 py-3 text-sm font-medium ${
            bannerMessage.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-300'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900/70 dark:bg-emerald-950/50 dark:text-emerald-300'
          }`}
        >
          <span>{bannerMessage.text}</span>
          <button
            type="button"
            onClick={() => setBannerMessage(null)}
            className="ml-4 text-xs font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Statistics Overview */}
      <StatsOverview statistics={statistics} loading={loadingStats} />

      {/* Certificates Management Table */}
      <section
        aria-label="Issued Certificates"
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-col justify-between gap-4 border-b border-slate-200 p-5 dark:border-slate-800 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Certificate Registry
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Showing {filteredCertificates.length} of {certificates.length} record(s)
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {/* Filter Pills */}
            <div
              role="group"
              aria-label="Filter certificates by record type"
              className="inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950"
            >
              {[
                { key: 'all', label: 'All' },
                { key: 'live', label: 'Live' },
                { key: 'demo', label: 'Demo' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setRecordFilter(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    recordFilter === tab.key
                      ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <label htmlFor="admin-cert-search" className="sr-only">
                Search certificates
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="admin-cert-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search ID, recipient, course, org..."
                className="h-11 w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500 dark:focus:border-blue-500 dark:focus:bg-slate-950"
              />
            </div>
          </div>
        </div>

        {loadingCerts ? (
          <div className="space-y-3 p-6">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="h-14 animate-pulse rounded-xl bg-slate-100 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : filteredCertificates.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">
              No certificates matched your search or filter criteria.
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5">Credential ID</th>
                    <th className="px-5 py-3.5">Recipient</th>
                    <th className="px-5 py-3.5">Certificate &amp; Organization</th>
                    <th className="px-5 py-3.5">Completed</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredCertificates.map((cert) => (
                    <tr
                      key={cert.id}
                      className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-5 py-4 align-top">
                        <div className="flex flex-col gap-1.5">
                          <Link
                            to={`/verify/${encodeURIComponent(cert.credential_id)}`}
                            className="inline-flex items-center gap-1 font-mono text-xs font-bold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            <span>{cert.credential_id}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                          {cert.is_demo_data && (
                            <span className="inline-flex w-fit rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                              Demo Data
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top font-semibold text-slate-900 dark:text-white">
                        {cert.recipient_name}
                      </td>
                      <td className="px-5 py-4 align-top">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {cert.certificate_name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400">
                          {cert.issuing_organization}
                        </div>
                      </td>
                      <td className="px-5 py-4 align-top whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {String(cert.completion_date).slice(0, 10)}
                      </td>
                      <td className="px-5 py-4 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(cert)}
                            aria-label={`Copy verification link for ${cert.credential_id}`}
                            title="Copy verification link"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-blue-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-blue-400"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(cert)}
                            aria-label={`Edit ${cert.credential_id}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeletingCert(cert)}
                            aria-label={`Delete ${cert.credential_id}`}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50 dark:border-rose-900/70 dark:bg-slate-800 dark:text-rose-400 dark:hover:bg-rose-950/60"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Card List */}
            <div className="divide-y divide-slate-100 dark:divide-slate-800 md:hidden">
              {filteredCertificates.map((cert) => (
                <div key={cert.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link
                        to={`/verify/${encodeURIComponent(cert.credential_id)}`}
                        className="inline-flex items-center gap-1 font-mono text-xs font-bold text-blue-600 dark:text-blue-400"
                      >
                        <span>{cert.credential_id}</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                      <h3 className="mt-1 font-bold text-slate-900 dark:text-white">
                        {cert.recipient_name}
                      </h3>
                    </div>
                    {cert.is_demo_data && <StatusBadge variant="demo">Demo</StatusBadge>}
                  </div>
                  <div className="text-sm text-slate-700 dark:text-slate-300">
                    <p className="font-medium">{cert.certificate_name}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {cert.issuing_organization} &bull; {String(cert.completion_date).slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(cert)}
                      aria-label={`Copy link for ${cert.credential_id}`}
                      className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(cert)}
                      aria-label={`Edit ${cert.credential_id} mobile`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingCert(cert)}
                      aria-label={`Delete ${cert.credential_id} mobile`}
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-600 dark:border-rose-900/70 dark:bg-slate-800 dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Recent Verification Activity */}
      {statistics?.recentVerifications?.length > 0 && (
        <section
          aria-label="Recent Verification Activity"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-6"
        >
          <div className="mb-4 flex items-center gap-2">
            <Activity className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Recent Verification Lookups
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {statistics.recentVerifications.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate font-mono font-bold text-slate-800 dark:text-slate-200">
                    {log.queried_credential_id}
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      log.status === 'verified'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-700 dark:bg-rose-950/70 dark:text-rose-300'
                    }`}
                  >
                    {log.status === 'verified' ? 'Verified' : 'Not Found'}
                  </span>
                </div>
                <p className="mt-1.5 truncate text-slate-600 dark:text-slate-400">
                  {log.recipient_name || 'Unmatched credential query'}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Modals */}
      <CertificateFormModal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        initialData={editingCert}
        onSaved={handleSaved}
      />

      <DeleteConfirmModal
        certificate={deletingCert}
        isDeleting={isDeleting}
        onConfirm={handleConfirmDelete}
        onClose={() => setDeletingCert(null)}
      />
    </div>
  );
}
