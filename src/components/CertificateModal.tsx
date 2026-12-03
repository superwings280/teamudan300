import { Award, Download, Printer, X } from "lucide-react";
import { downloadDigitalNocCertificatePng } from "../lib/certificate";
import type { NocRequestRecord, PortalConfig } from "../types/portal";

interface CertificateModalProps {
  record: NocRequestRecord | null;
  config: PortalConfig;
  onClose: () => void;
  onToast: (message: string) => void;
}

export function CertificateModal({ record, config, onClose, onToast }: CertificateModalProps) {
  if (!record) return null;

  const agencyName = record.agency_name || config.AGENCY_NAME || "TEAM UDAN";
  const agencyId = record.agency_id || config.AGENCY_ID || "2931185";
  const signatory = record.approved_by || config.CERT_SIGNATORY || "Authorized Director • Team Udan";

  const handleDownloadPng = () => {
    downloadDigitalNocCertificatePng(record, config);
    onToast("Digital Leave Certificate PNG downloaded");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Official Digital Leave Certificate"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/12 dark:bg-[#12121D] sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              Verified Official Record · Zero Objection Release
            </p>
            <h3 className="font-display mt-0.5 text-xl font-bold text-slate-950 dark:text-white">
              Digital Leave Certificate (NOC)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close certificate modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-slate-100 text-slate-700 transition-colors hover:bg-slate-200 hover:text-slate-950 dark:border-white/12 dark:bg-white/5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div id="cert-print-area">
          <div className="rounded-xl bg-gradient-to-br from-[#FFFDF7] to-[#F5EDD8] p-4 text-slate-900 shadow-lg sm:p-5">
            <div className="rounded-lg border-[3px] border-double border-amber-700/80 p-5 sm:p-7">
              <div className="border-b border-amber-800/20 pb-4 text-center">
                <div className="font-display text-xl font-extrabold tracking-wide text-slate-950 sm:text-2xl">
                  {agencyName.toUpperCase()}
                </div>
                <p className="mt-1 text-xs font-semibold text-slate-600">
                  Official Poppo Live Creator Agency · Agency ID{" "}
                  <span className="font-mono-tabular text-slate-900">{agencyId}</span>
                </p>
                <div className="font-display mt-3 text-lg font-extrabold tracking-wide text-amber-800 sm:text-2xl">
                  OFFICIAL LEAVE &amp; NO OBJECTION CERTIFICATE
                </div>
                <div className="font-mono-tabular mt-3 inline-block rounded bg-slate-950 px-3.5 py-1 text-xs font-semibold tracking-wider text-amber-200">
                  CERT NO: {record.certificate_no || "UDAN-NOC-VERIFIED"}
                </div>
              </div>

              <p className="mx-auto mt-4 max-w-xl text-center text-sm leading-relaxed text-slate-700">
                This formally certifies that the undermentioned Live Creator has fulfilled all agency exit
                requirements under the{" "}
                <strong className="font-semibold text-slate-950">Official Guaranteed Leave Policy</strong>.
                The agency holds <strong className="font-semibold text-slate-950">ZERO OBJECTION</strong>{" "}
                to the host&apos;s departure and hereby grants full official release.
              </p>

              <div className="my-5 rounded-lg border border-amber-800/25 bg-amber-700/8 px-4 py-4 text-center">
                <p className="text-xs font-semibold text-amber-900">Certified Live Creator / Host</p>
                <div className="font-display mt-1 text-2xl font-extrabold text-slate-950 sm:text-3xl">
                  {record.host_name}
                </div>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  Official Host ID:{" "}
                  <span className="font-mono-tabular font-bold text-slate-950">{record.host_id}</span>
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div className="rounded-lg border border-slate-900/10 bg-white/85 px-3.5 py-2.5">
                  <span className="block text-xs font-medium text-slate-500">Streaming Level Tier</span>
                  <strong className="font-display text-sm font-bold text-slate-950">
                    {record.level_range}
                  </strong>
                </div>
                <div className="rounded-lg border border-slate-900/10 bg-white/85 px-3.5 py-2.5">
                  <span className="block text-xs font-medium text-slate-500">Settlement Verified</span>
                  <strong className="font-mono-tabular text-sm font-bold text-slate-950">
                    {record.fee_usd} (Guaranteed Exit)
                  </strong>
                </div>
                <div className="rounded-lg border border-slate-900/10 bg-white/85 px-3.5 py-2.5">
                  <span className="block text-xs font-medium text-slate-500">Request Reference</span>
                  <strong className="font-mono-tabular text-sm font-bold text-slate-950">
                    {record.request_id}
                  </strong>
                </div>
                <div className="rounded-lg border border-slate-900/10 bg-white/85 px-3.5 py-2.5">
                  <span className="block text-xs font-medium text-slate-500">Approval &amp; Issue Date</span>
                  <strong className="font-mono-tabular text-sm font-bold text-slate-950">
                    {record.approved_at || "Verified"}
                  </strong>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-slate-900/20 pt-4">
                <div className="inline-flex items-center gap-2 rounded bg-emerald-900 px-3 py-1.5 text-xs font-bold text-emerald-50">
                  <Award className="h-4 w-4 shrink-0" />
                  <span>OFFICIALLY APPROVED · ZERO OBJECTION</span>
                </div>
                <div className="text-right">
                  <div className="font-display text-sm font-bold text-slate-950">{signatory}</div>
                  <p className="text-xs text-slate-600">Digitally Verified via {agencyName} Portal</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 dark:border-white/15 dark:bg-white/5 dark:text-white dark:hover:bg-white/10 whitespace-nowrap"
          >
            <Printer className="h-4 w-4" />
            <span>Print / Save PDF</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Download PNG</span>
          </button>
        </div>
      </div>
    </div>
  );
}
