import { useEffect, useState } from "react";
import { Download, Loader2, Printer } from "lucide-react";
import { t } from "../../constants/translations";
import type { Lang } from "../../types";
import type { MyRequestReportRow } from "../../types/reports";
import {
  downloadMyRequestReportPdf,
  getMyRequestReport,
  printMyRequestReportPdf,
  type MyRequestReportFilters,
} from "../../../services/reportService";

const STATUS_OPTIONS = [
  "PENDING_RECOMMENDATION", "PENDING_APPROVAL", "PARTIALLY_PROCESSED",
  "PARTIALLY_ISSUED", "APPROVED", "REJECTED", "RETURNED", "ISSUED", "CANCELLED",
];

function displayStatus(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function displayQuantity(quantity: number) {
  return Number(quantity).toLocaleString(undefined, { maximumFractionDigits: 3 });
}

export function MyRequestReport({ lang }: { lang: Lang }) {
  const [filters, setFilters] = useState<MyRequestReportFilters>({});
  const [rows, setRows] = useState<MyRequestReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function loadReport(activeFilters: MyRequestReportFilters) {
    try {
      setLoading(true);
      setError("");
      setRows((await getMyRequestReport(activeFilters)).data);
    } catch (err) {
      console.error(err);
      setError(t(lang, "Unable to load your request report.", "ඔබගේ ඉල්ලීම් වාර්තාව පූරණය කළ නොහැක."));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void loadReport({}); }, []);

  async function exportReport(mode: "download" | "print") {
    try {
      setBusy(true);
      if (mode === "download") await downloadMyRequestReportPdf(filters);
      else await printMyRequestReportPdf(filters);
    } catch (err) {
      console.error(err);
      setError(t(lang, "Unable to create the report PDF.", "වාර්තාවේ PDF ගොනුව සෑදිය නොහැක."));
    } finally {
      setBusy(false);
    }
  }

  const inputClass = "h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900">{t(lang, "My Request Report", "මගේ ඉල්ලීම් වාර්තාව")}</h2>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => void exportReport("download")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <Download className="h-4 w-4" />{t(lang, "Download", "බාගන්න")}
          </button>
          <button type="button" disabled={busy} onClick={() => void exportReport("print")} className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            <Printer className="h-4 w-4" />{t(lang, "Print", "මුද්‍රණය කරන්න")}
          </button>
        </div>
      </div>

      <form className="flex flex-wrap items-end gap-3 border-b border-slate-200 pb-4" onSubmit={(event) => { event.preventDefault(); void loadReport(filters); }}>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">{t(lang, "From date", "ආරම්භක දිනය")}<input className={inputClass} type="date" value={filters.date_from ?? ""} onChange={(event) => setFilters((current) => ({ ...current, date_from: event.target.value || undefined }))} /></label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">{t(lang, "To date", "අවසන් දිනය")}<input className={inputClass} type="date" value={filters.date_to ?? ""} onChange={(event) => setFilters((current) => ({ ...current, date_to: event.target.value || undefined }))} /></label>
        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-600">{t(lang, "Status", "තත්ත්වය")}
          <select className={inputClass} value={filters.status ?? ""} onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value || undefined }))}>
            <option value="">{t(lang, "All statuses", "සියලු තත්ත්ව")}</option>
            {STATUS_OPTIONS.map((status) => <option key={status} value={status}>{displayStatus(status)}</option>)}
          </select>
        </label>
        <button type="submit" className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700">{t(lang, "Apply filters", "පෙරහන් යොදන්න")}</button>
        <button type="button" className="h-10 rounded-lg border border-slate-200 px-4 text-xs font-semibold text-slate-600 hover:bg-slate-50" onClick={() => { setFilters({}); void loadReport({}); }}>{t(lang, "Clear", "මකන්න")}</button>
      </form>

      {error && <p role="alert" className="text-sm font-medium text-rose-700">{error}</p>}
      {loading ? <div className="flex items-center gap-2 py-10 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" />{t(lang, "Loading report…", "වාර්තාව පූරණය වෙමින්…")}</div> : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-sm">
            <thead><tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500"><th className="px-3 py-3">{t(lang, "Reference Number", "යොමු අංකය")}</th><th className="px-3 py-3">{t(lang, "Date", "දිනය")}</th><th className="px-3 py-3">{t(lang, "Item", "භාණ්ඩය")}</th><th className="px-3 py-3">{t(lang, "Quantity", "ප්‍රමාණය")}</th><th className="px-3 py-3">{t(lang, "Status", "තත්ත්වය")}</th><th className="px-3 py-3">{t(lang, "Approved By", "අනුමත කළේ")}</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => <tr key={row.id} className="align-top text-slate-700"><td className="whitespace-nowrap px-3 py-3 font-semibold text-slate-900">{row.reference_number}</td><td className="whitespace-nowrap px-3 py-3">{row.date ? new Date(`${row.date}T00:00:00`).toLocaleDateString() : "—"}</td><td className="px-3 py-3">{row.items.map((item, index) => <div key={`${row.id}-${index}`}>{item.name}</div>)}</td><td className="px-3 py-3">{row.items.map((item, index) => <div key={`${row.id}-quantity-${index}`}>{displayQuantity(item.quantity)}</div>)}</td><td className="whitespace-nowrap px-3 py-3">{displayStatus(row.status)}</td><td className="px-3 py-3">{row.approved_by.length ? row.approved_by.map((approver, index) => <div key={`${row.id}-approver-${index}`}>{approver.name} ({approver.position})</div>) : "—"}</td></tr>)}
              {!rows.length && <tr><td colSpan={6} className="px-3 py-10 text-center text-slate-500">{t(lang, "No requests match these filters.", "මෙම පෙරහන්වලට ගැළපෙන ඉල්ලීම් නැත.")}</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
