import { useEffect, useRef, useState } from "react";
import {
  Eye,
  Download,
  X,
  Printer,
  Loader2,
  FileBarChart2,
  ArrowUpFromLine,
  ArrowDownToLine,
  CalendarDays,
  FileStack,
  FileClock,
  AlertCircle,
  Filter,
} from "lucide-react";
import { t } from "../../constants/translations";
import type { Lang, Role } from "../../types";
import api from "../../../api/axios";
import {
  getStockReport,
  downloadStockReportPdf,
  printStockReportPdf,
  getIssueReport,
  downloadIssueReportPdf,
  printIssueReportPdf,
  getReceiptReport,
  downloadReceiptReportPdf,
  printReceiptReportPdf,
  getMonthlyReport,
  downloadMonthlyReportPdf,
  printMonthlyReportPdf,
  getAnnualReport,
  downloadAnnualReportPdf,
  printAnnualReportPdf,
  getOfficerRequestsReport,
  downloadOfficerRequestsReportPdf,
  printOfficerRequestsReportPdf,
} from "../../../services/reportService";
import type { ReportFilters } from "../../types/reports";
import { StockReportTable } from "./StockReportTable";
import { IssueReportTable } from "./IssueReportTable";
import { ReceiptReportTable } from "./ReceiptReportTable";
import { MonthlyReportTable } from "./MonthlyReportTable";
import { AnnualReportTable } from "./AnnualReportTable";
import { OfficerRequestReportTable } from "./OfficerRequestReportTable";
import { MyRequestReport } from "./MyRequestReport";

type ReportId = "stock" | "issue" | "receipt" | "monthly" | "annual" | "officer";

interface DivisionOption {
  id: number;
  name_en: string;
  name_si: string;
}

interface RequesterOption {
  id: number;
  name: string;
  kind?: "USER" | "DS_OFFICE";
}

interface ReportItemOption {
  id: number;
  item_code: string;
  name: string;
}

const REPORT_CARDS: {
  id: ReportId;
  icon: any;
  title: string;
  titleSi: string;
  desc: string;
  descSi: string;
  color: string;
}[] = [
  {
    id: "stock",
    icon: FileBarChart2,
    title: "Current Stock Report",
    titleSi: "වත්මන් තොග වාර්තාව",
    desc: "Full inventory snapshot with quantities and reorder status.",
    descSi: "ගබඩා දෙකෙහිම ප්‍රමාණ හා නැවත ඇණවුම් තත්ත්වය.",
    color: "bg-blue-50 text-blue-600 border-blue-100",
  },
  {
    id: "issue",
    icon: ArrowUpFromLine,
    title: "Issue Report",
    titleSi: "ගිලිහීම් වාර්තාව",
    desc: "All goods issued within a selected period.",
    descSi: "තෝරාගත් කාලය තුළ ගිලිහූ සියලු භාණ්ඩ.",
    color: "bg-emerald-50 text-emerald-600 border-emerald-100",
  },
  {
    id: "receipt",
    icon: ArrowDownToLine,
    title: "Receipt Report",
    titleSi: "රිසිට් වාර්තාව",
    desc: "Stock received from suppliers with GRN numbers.",
    descSi: "GRN අංක සහිත සැපයුම්කරුවන්ගෙන් ලැබූ තොග.",
    color: "bg-purple-50 text-purple-600 border-purple-100",
  },
  {
    id: "monthly",
    icon: CalendarDays,
    title: "Monthly Report",
    titleSi: "මාසික වාර්තාව",
    desc: "Consolidated monthly summary of receipts and issues.",
    descSi: "රිසිට්, ගිලිහීම් මාසික සාරාංශය.",
    color: "bg-amber-50 text-amber-600 border-amber-100",
  },
  {
    id: "annual",
    icon: FileStack,
    title: "Annual Report",
    titleSi: "වාර්ෂික වාර්තාව",
    desc: "Received and issued item transactions for the selected year.",
    descSi: "විගණන අරමුණු සඳහා වාර්ෂික සාරාංශය.",
    color: "bg-rose-50 text-rose-600 border-rose-100",
  },
  {
    id: "officer",
    icon: FileClock,
    title: "Officer/Institution/DS Office Request Report",
    titleSi: "නිලධාරී ඉල්ලීම් වාර්තාව",
    desc: "All requests grouped by officer and division.",
    descSi: "නිලධාරී, DS කාර්යාලය, ආයතනය අනුව ඉල්ලීම්.",
    color: "bg-teal-50 text-teal-600 border-teal-100",
  },
];

const STATUS_OPTIONS = [
  "PENDING_RECOMMENDATION",
  "PENDING_APPROVAL",
  "APPROVED",
  "ISSUED",
  "REJECTED",
  "RETURNED",
  "CANCELLED",
];
const STOCK_STATUS_OPTIONS = ["OUT", "LOW", "NORMAL"] as const;
type DatePreset = "today" | "week" | "month" | "custom";

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateRangeForPreset(preset: Exclude<DatePreset, "custom">): { date_from: string; date_to: string } {
  const today = new Date();
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const start = new Date(end);
  if (preset === "week") {
    const daysSinceMonday = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - daysSinceMonday);
    end.setDate(start.getDate() + 6);
  } else if (preset === "month") {
    start.setDate(1);
    end.setDate(new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate());
  }
  return { date_from: formatLocalDate(start), date_to: formatLocalDate(end) };
}

function defaultFiltersFor(id: ReportId): ReportFilters {
  const now = new Date();
  switch (id) {
    case "monthly":
      return { month: now.getMonth() + 1, year: now.getFullYear(), show_transaction_details: 0 };
    case "annual":
      return { year: now.getFullYear(), show_transaction_details: 0 };
    default:
      return {};
  }
}

function OverviewReportsPanel({ lang, role }: { lang: Lang; role?: Role }) {
  const [previewing, setPreviewing] = useState<ReportId | null>(null);
  const [loading, setLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<ReportId | null>(null);
  const [error, setError] = useState("");

  const [filters, setFilters] = useState<ReportFilters>({});
  const [divisions, setDivisions] = useState<DivisionOption[]>([]);
  const [requesters, setRequesters] = useState<RequesterOption[]>([]);
  const [reportItems, setReportItems] = useState<ReportItemOption[]>([]);
  const [receiptSuppliers, setReceiptSuppliers] = useState<string[]>([]);
  const [receiptGrns, setReceiptGrns] = useState<string[]>([]);
  const [requesterSearch, setRequesterSearch] = useState("");
  const [requesterToAdd, setRequesterToAdd] = useState<RequesterOption | null>(null);
  const [requesterDropdownOpen, setRequesterDropdownOpen] = useState(false);
  const [itemSearch, setItemSearch] = useState("");
  const [itemToAdd, setItemToAdd] = useState<ReportItemOption | null>(null);
  const [itemDropdownOpen, setItemDropdownOpen] = useState(false);
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierToAdd, setSupplierToAdd] = useState("");
  const [supplierDropdownOpen, setSupplierDropdownOpen] = useState(false);
  const [grnSearch, setGrnSearch] = useState("");
  const [grnToAdd, setGrnToAdd] = useState("");
  const [grnDropdownOpen, setGrnDropdownOpen] = useState(false);
  const [datePreset, setDatePreset] = useState<DatePreset>("custom");
  const [appliedFilters, setAppliedFilters] = useState<ReportFilters | null>(null);
  const requesterPickerRef = useRef<HTMLDivElement>(null);
  const itemPickerRef = useRef<HTMLDivElement>(null);
  const supplierPickerRef = useRef<HTMLDivElement>(null);
  const grnPickerRef = useRef<HTMLDivElement>(null);
  const canSelectDivision = role === "COMMISSIONER" || role === "ADMIN";
  const selectedRequesterIds = filters.requester_ids ?? [];
  const selectedDsOfficeIds = filters.ds_office_ids ?? [];
  const appliedRequesterIds = appliedFilters?.requester_ids ?? [];
  const selectedRequesterOptions = requesters.filter((option) => option.kind === "DS_OFFICE"
    ? selectedDsOfficeIds.includes(option.id)
    : selectedRequesterIds.includes(option.id));
  const selectedItemIds = filters.item_ids ?? [];
  const selectedSuppliers = filters.suppliers ?? [];
  const selectedGrns = filters.grn_numbers ?? [];
  const matchingRequesters = requesters
    .filter((requester) => requester.kind === "DS_OFFICE"
      ? !selectedDsOfficeIds.includes(requester.id)
      : !selectedRequesterIds.includes(requester.id))
    .filter((requester) => requester.name.toLowerCase().includes(requesterSearch.trim().toLowerCase()))
    .slice(0, 8);
  const matchingItems = reportItems
    .filter((item) => !selectedItemIds.includes(item.id))
    .filter((item) => `${item.item_code} ${item.name}`.toLowerCase().includes(itemSearch.trim().toLowerCase()))
    .slice(0, 8);
  const matchingSuppliers = receiptSuppliers.filter((supplier) => !selectedSuppliers.includes(supplier))
    .filter((supplier) => supplier.toLowerCase().includes(supplierSearch.trim().toLowerCase())).slice(0, 8);
  const matchingGrns = receiptGrns.filter((grn) => !selectedGrns.includes(grn))
    .filter((grn) => grn.toLowerCase().includes(grnSearch.trim().toLowerCase())).slice(0, 8);

  const addRequesterFilter = (requester: RequesterOption) => {
    setFilters((current) => requester.kind === "DS_OFFICE"
      ? { ...current, ds_office_ids: [...(current.ds_office_ids ?? []), requester.id] }
      : { ...current, requester_ids: [...(current.requester_ids ?? []), requester.id], requester: undefined });
    setRequesterSearch("");
    setRequesterToAdd(null);
    setRequesterDropdownOpen(false);
  };
  const removeRequesterFilter = (requester: RequesterOption) => {
    setFilters((current) => {
      if (requester.kind === "DS_OFFICE") {
        const next = (current.ds_office_ids ?? []).filter((id) => id !== requester.id);
        return { ...current, ds_office_ids: next.length ? next : undefined };
      }
      const next = (current.requester_ids ?? []).filter((id) => id !== requester.id);
      return { ...current, requester_ids: next.length ? next : undefined };
    });
  };

  const [stockData, setStockData] = useState<Awaited<ReturnType<typeof getStockReport>>["data"]>([]);
  const [issueData, setIssueData] = useState<Awaited<ReturnType<typeof getIssueReport>>["data"]>([]);
  const [receiptData, setReceiptData] = useState<Awaited<ReturnType<typeof getReceiptReport>>["data"]>([]);
  const [monthlyData, setMonthlyData] = useState<Awaited<ReturnType<typeof getMonthlyReport>>["data"]>([]);
  const [annualData, setAnnualData] = useState<Awaited<ReturnType<typeof getAnnualReport>>["data"]>([]);
  const [officerData, setOfficerData] = useState<Awaited<ReturnType<typeof getOfficerRequestsReport>>["data"]>([]);
  const selectedAppliedRequesterName = appliedRequesterIds.length === 1
    ? requesters.find((requester) => requester.id === appliedRequesterIds[0])?.name
      ?? issueData.find((row) => row.requester_name)?.requester_name
    : undefined;

  useEffect(() => {
    if (canSelectDivision) {
      api
        .get("/registration-options")
        .then((res) => setDivisions(res.data.divisions))
        .catch((err) => console.error(err));
    }
  }, [canSelectDivision]);

  useEffect(() => {
    if (previewing === "issue" || previewing === "officer") {
      api.get("/reports/requesters", { params: { division_id: filters.division_id, include_ds_offices: previewing === "officer" ? 1 : undefined } })
        .then((res) => setRequesters(res.data.data))
        .catch((err) => console.error(err));
    }
    if (previewing !== "issue" && previewing !== "receipt" && previewing !== "monthly" && previewing !== "annual") return;
    api.get("/reports/items", { params: { division_id: filters.division_id } })
      .then((res) => setReportItems(res.data.data))
      .catch((err) => console.error(err));
    if (previewing === "receipt") {
      api.get("/reports/receipt/filter-options", { params: { division_id: filters.division_id } })
        .then((res) => {
          setReceiptSuppliers(res.data.suppliers);
          setReceiptGrns(res.data.grns);
        })
        .catch((err) => console.error(err));
    }
  }, [previewing, filters.division_id]);

  useEffect(() => {
    if (!requesterDropdownOpen && !itemDropdownOpen && !supplierDropdownOpen && !grnDropdownOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!requesterPickerRef.current?.contains(event.target as Node)) {
        setRequesterDropdownOpen(false);
      }
      if (!itemPickerRef.current?.contains(event.target as Node)) setItemDropdownOpen(false);
      if (!supplierPickerRef.current?.contains(event.target as Node)) setSupplierDropdownOpen(false);
      if (!grnPickerRef.current?.contains(event.target as Node)) setGrnDropdownOpen(false);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    return () => document.removeEventListener("mousedown", closeOnOutsideClick);
  }, [requesterDropdownOpen, itemDropdownOpen, supplierDropdownOpen, grnDropdownOpen]);

  async function fetchReport(id: ReportId, activeFilters: ReportFilters) {
    setLoading(true);
    setError("");

    try {
      switch (id) {
        case "stock":
          setStockData((await getStockReport(activeFilters)).data);
          break;
        case "issue":
          setIssueData((await getIssueReport(activeFilters)).data);
          break;
        case "receipt":
          setReceiptData((await getReceiptReport(activeFilters)).data);
          break;
        case "monthly":
          setMonthlyData((await getMonthlyReport(activeFilters)).data);
          break;
        case "annual":
          setAnnualData((await getAnnualReport(activeFilters)).data);
          break;
        case "officer":
          setOfficerData((await getOfficerRequestsReport(activeFilters)).data);
          break;
      }
    } catch (err) {
      console.error(err);
      setError(
        t(lang, "Unable to load this report.", "මෙම වාර්තාව පූරණය කළ නොහැක.")
      );
    } finally {
      setLoading(false);
    }
  }

  function handlePreview(id: ReportId) {
    const initial = defaultFiltersFor(id);
    setPreviewing(id);
    setFilters(initial);
    setAppliedFilters(initial);
    setDatePreset("custom");
    setRequesterSearch("");
    setRequesterToAdd(null);
    setRequesterDropdownOpen(false);
    setItemSearch("");
    setItemToAdd(null);
    setItemDropdownOpen(false);
    setSupplierSearch(""); setSupplierToAdd(""); setSupplierDropdownOpen(false);
    setGrnSearch(""); setGrnToAdd(""); setGrnDropdownOpen(false);
    fetchReport(id, initial);
  }

  function handleApplyFilters() {
    if (previewing) {
      setAppliedFilters({ ...filters });
      fetchReport(previewing, filters);
    }
  }

  function handleResetFilters() {
    if (!previewing) return;
    const defaults = defaultFiltersFor(previewing);
    setFilters(defaults);
    setAppliedFilters(defaults);
    setDatePreset("custom");
    setRequesterSearch("");
    setRequesterToAdd(null);
    setRequesterDropdownOpen(false);
    setItemSearch("");
    setItemToAdd(null);
    setItemDropdownOpen(false);
    setSupplierSearch(""); setSupplierToAdd(""); setSupplierDropdownOpen(false);
    setGrnSearch(""); setGrnToAdd(""); setGrnDropdownOpen(false);
    fetchReport(previewing, defaults);
  }

  function selectDatePreset(preset: DatePreset) {
    setDatePreset(preset);
    if (preset === "custom") return;
    setFilters((current) => ({ ...current, ...dateRangeForPreset(preset) }));
  }

  async function handleDownload(id: ReportId) {
    try {
      setDownloadingId(id);
      const activeFilters = id === previewing ? filters : defaultFiltersFor(id);
      const fn = {
        stock: downloadStockReportPdf,
        issue: downloadIssueReportPdf,
        receipt: downloadReceiptReportPdf,
        monthly: downloadMonthlyReportPdf,
        annual: downloadAnnualReportPdf,
        officer: downloadOfficerRequestsReportPdf,
      }[id];
      await fn(activeFilters);
    } catch (err) {
      console.error(err);
      setError(
        t(
          lang,
          "Unable to download PDF. Please try again.",
          "PDF බාගත කළ නොහැක. නැවත උත්සාහ කරන්න."
        )
      );
    } finally {
      setDownloadingId(null);
    }
  }

  async function handlePrint(id: ReportId) {
    try {
      const activeFilters = id === previewing ? filters : defaultFiltersFor(id);
      const fn = {
        stock: printStockReportPdf,
        issue: printIssueReportPdf,
        receipt: printReceiptReportPdf,
        monthly: printMonthlyReportPdf,
        annual: printAnnualReportPdf,
        officer: printOfficerRequestsReportPdf,
      }[id];
      await fn(activeFilters);
    } catch (err) {
      console.error(err);
      setError(t(lang, "Unable to print PDF. Please try again.", "PDF මුද්‍රණය කළ නොහැක. නැවත උත්සාහ කරන්න."));
    }
  }

  const activeCard = REPORT_CARDS.find((r) => r.id === previewing);

  const inputClass =
    "w-full h-10 px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all";
  const labelClass = "block text-xs font-bold text-slate-700 mb-1.5";

  const hasFilterFields =
    canSelectDivision ||
    previewing === "stock" ||
    previewing === "issue" ||
    previewing === "receipt" ||
    previewing === "officer" ||
    previewing === "monthly" ||
    previewing === "annual";

  return (
    <div className="space-y-4 sm:space-y-6">
      <p className="text-xs font-medium text-slate-500">
        {t(
          lang,
          "Select a report to preview or download as PDF.",
          "PDF ලෙස බාගත කිරීමට හෝ පෙරදර්ශනය සඳහා වාර්තාවක් තෝරන්න."
        )}
      </p>

      {/* ERROR ALERT */}
      {error && (
        <div className="bg-rose-50 border border-rose-200/80 rounded-2xl p-4 text-xs font-semibold text-rose-700 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* REPORT CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {REPORT_CARDS.map((r) => {
          const Icon = r.icon;
          return (
            <div
              key={r.id}
              className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div
                  className={`w-10 h-10 rounded-2xl border flex items-center justify-center mb-4 ${r.color}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-sm tracking-tight mb-1">
                  {t(lang, r.title, r.titleSi)}
                </h3>
                <p className="text-xs font-medium text-slate-400 leading-relaxed mb-5">
                  {t(lang, r.desc, r.descSi)}
                </p>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handlePreview(r.id)}
                  className="flex-1 h-9 px-3 border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-400" />
                  <span>{t(lang, "Preview", "පෙරදර්ශනය")}</span>
                </button>

              </div>
            </div>
          );
        })}
      </div>

      {/* PREVIEW MODAL DIALOG */}
      {previewing && (
        <div className="fixed inset-0 top-0 left-0 right-0 bottom-0 z-[100] grid place-items-center p-4">
          {/* Frosted Glass Backdrop */}
          <div
            onClick={() => setPreviewing(null)}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-md transition-opacity"
          />

          {/* Centered Modal Frame */}
          <div className="relative w-full max-w-7xl bg-white rounded-3xl shadow-2xl border border-slate-200/80 z-10 overflow-hidden flex flex-col max-h-[90vh] my-auto">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/80 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
                  <Printer className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900 tracking-tight">
                    {t(
                      lang,
                      activeCard?.title || "",
                      activeCard?.titleSi || ""
                    )}{previewing === "issue" && selectedAppliedRequesterName ? ` — ${selectedAppliedRequesterName}` : ""}
                  </h3>
                  <p className="text-[10px] font-mono font-bold text-slate-400">
                    {previewing.toUpperCase()} REPORT PREVIEW
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setPreviewing(null)}
                className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Scrollable Content */}
            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* FILTER BAR */}
              {hasFilterFields && (
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 shadow-sm space-y-3">
                  <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2 text-xs font-bold text-slate-700">
                    <Filter className="w-3.5 h-3.5 text-blue-600" />
                    <span>{t(lang, "Report Filters", "වාර්තා පෙරහන්")}</span>
                  </div>

                  {(previewing === "issue" || previewing === "receipt" || previewing === "officer") && (
                    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t(lang, "Quick date range", "ඉක්මන් දින පරාසය")}>
                      {(["today", "week", "month", "custom"] as DatePreset[]).map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={datePreset === preset}
                          onClick={() => selectDatePreset(preset)}
                          className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${datePreset === preset ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}
                        >
                          {t(lang, preset === "today" ? "Today" : preset === "week" ? "This Week" : preset === "month" ? "This Month" : "Custom", preset === "today" ? "අද" : preset === "week" ? "මෙම සතිය" : preset === "month" ? "මෙම මාසය" : "අභිරුචි")}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3 items-start">
                    {previewing === "annual" && (
                      <div className="order-first sm:col-span-2 xl:col-span-5 flex max-w-2xl items-end gap-4">
                        <div className="w-40">
                          <label className={labelClass}>{t(lang, "Year", "Year")}</label>
                          <input
                            type="number"
                            min={1900}
                            max={2200}
                            value={filters.year ?? new Date().getFullYear()}
                            onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value ? Number(e.target.value) : undefined }))}
                            className={inputClass}
                          />
                        </div>
                        <label className="flex h-10 items-center gap-2 text-xs font-semibold text-slate-700">
                          <input type="checkbox" checked={filters.show_transaction_details === 1} onChange={(event) => setFilters((current) => ({ ...current, show_transaction_details: event.target.checked ? 1 : 0 }))} className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                          {t(lang, "Include receipt totals in PDF", "Include receipt totals in PDF")}
                        </label>
                      </div>
                    )}
                    {canSelectDivision && (
                      <div>
                        <label className={labelClass}>
                          {t(lang, "Division", "අංශය")}
                        </label>
                        <select
                          value={filters.division_id ?? ""}
                          onChange={(e) => {
                            setFilters((f) => ({
                              ...f,
                              division_id: e.target.value ? Number(e.target.value) : undefined,
                              requester_ids: undefined,
                              ds_office_ids: undefined,
                              item_ids: undefined,
                              suppliers: undefined,
                              grn_numbers: undefined,
                            }));
                            setRequesterSearch("");
                            setRequesterToAdd(null);
                            setRequesterDropdownOpen(false);
                            setItemSearch("");
                            setItemToAdd(null);
                            setItemDropdownOpen(false);
                            setSupplierSearch(""); setSupplierToAdd(""); setSupplierDropdownOpen(false);
                            setGrnSearch(""); setGrnToAdd(""); setGrnDropdownOpen(false);
                          }}
                          className={inputClass}
                        >
                          <option value="">
                            {t(lang, "All Divisions", "සියලුම අංශ")}
                          </option>
                          {divisions.map((d) => (
                            <option key={d.id} value={d.id}>
                              {t(lang, d.name_en, d.name_si)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {(previewing === "issue" || previewing === "officer") && (
                      <fieldset className="min-w-0">
                        <legend className={labelClass}>{t(lang, "Requester", "ඉල්ලුම්කරු")}</legend>
                        <div ref={requesterPickerRef} className="relative rounded-xl border border-slate-200 bg-white p-2 space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="search"
                              aria-label={t(lang, "Search requester by name", "නමින් ඉල්ලුම්කරු සොයන්න")}
                              aria-expanded={requesterDropdownOpen && Boolean(requesterSearch.trim())}
                              aria-controls="requester-search-options"
                              value={requesterSearch}
                              onChange={(event) => {
                                setRequesterSearch(event.target.value);
                                setRequesterToAdd(null);
                                setRequesterDropdownOpen(true);
                              }}
                              onFocus={() => setRequesterDropdownOpen(true)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" && requesterToAdd) {
                                  event.preventDefault();
                                  addRequesterFilter(requesterToAdd);
                                }
                              }}
                              placeholder={t(lang, "Search requester by name", "නමින් ඉල්ලුම්කරු සොයන්න")}
                              className={`${inputClass} flex-1`}
                            />
                            <button
                              type="button"
                              disabled={!requesterSearch.trim() || !requesterToAdd}
                              onClick={() => {
                                const requester = requesterToAdd;
                                if (!requester) return;
                                addRequesterFilter(requester);
                              }}
                              className="h-10 px-4 rounded-xl bg-blue-600 text-white text-xs font-bold disabled:opacity-40"
                            >
                              {t(lang, "Add", "එකතු කරන්න")}
                            </button>
                          </div>
                          {requesterDropdownOpen && requesterSearch.trim() && (
                            <div id="requester-search-options" role="listbox" className="absolute left-2 right-2 top-[calc(100%-0.5rem)] z-30 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                              {matchingRequesters.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">{t(lang, "No matching requesters.", "ගැළපෙන ඉල්ලුම්කරුවන් නැත.")}</p>}
                              {matchingRequesters.map((requester) => (
                                <button
                                  key={`${requester.kind ?? "USER"}-${requester.id}`}
                                  type="button"
                                  role="option"
                                  aria-selected={requesterToAdd?.kind === requester.kind && requesterToAdd?.id === requester.id}
                                  onClick={() => {
                                    setRequesterToAdd(requester);
                                    setRequesterSearch(requester.name);
                                    setRequesterDropdownOpen(false);
                                  }}
                                  className="w-full border-b border-slate-100 px-3 py-2 text-left text-xs font-medium text-slate-700 last:border-0 hover:bg-blue-50"
                                >
                                  {requester.kind === "DS_OFFICE" ? `${requester.name} (DS Office)` : requester.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {selectedRequesterOptions.length > 0 && (
                            <div className="flex max-h-16 flex-wrap gap-2 overflow-y-auto">
                              {selectedRequesterOptions.map((requester) => {
                                return (
                                  <span key={`${requester.kind ?? "USER"}-${requester.id}`} className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-3 py-1.5 text-xs font-semibold text-blue-700">
                                    {requester.kind === "DS_OFFICE" ? `${requester.name} (DS Office)` : requester.name}
                                    <button
                                      type="button"
                                      aria-label={`${t(lang, "Remove", "Remove")} ${requester.name}`}
                                      onClick={() => removeRequesterFilter(requester)}
                                      className="text-blue-500 hover:text-blue-800"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </fieldset>
                    )}

                    {(previewing === "issue" || previewing === "receipt" || previewing === "monthly" || previewing === "annual") && (
                      <fieldset className="min-w-0">
                        <legend className={labelClass}>{t(lang, "Items", "අයිතම")}</legend>
                        <div ref={itemPickerRef} className="relative rounded-xl border border-slate-200 bg-white p-2 space-y-2">
                          <div className="flex gap-2">
                            <input
                              type="search"
                              aria-label={t(lang, "Search item by name or code", "නම හෝ කේතය අනුව අයිතම සොයන්න")}
                              aria-expanded={itemDropdownOpen && Boolean(itemSearch.trim())}
                              aria-controls="report-item-search-options"
                              value={itemSearch}
                              onChange={(event) => {
                                setItemSearch(event.target.value);
                                setItemToAdd(null);
                                setItemDropdownOpen(true);
                              }}
                              onFocus={() => setItemDropdownOpen(true)}
                              onKeyDown={(event) => {
                                if (event.key === "Enter" && itemToAdd) {
                                  event.preventDefault();
                                  setFilters((current) => ({ ...current, item_ids: [...(current.item_ids ?? []), itemToAdd.id] }));
                                  setItemSearch("");
                                  setItemToAdd(null);
                                  setItemDropdownOpen(false);
                                }
                              }}
                              placeholder={t(lang, "Search item by name or code", "නම හෝ කේතය අනුව සොයන්න")}
                              className={`${inputClass} flex-1`}
                            />
                            <button
                              type="button"
                              disabled={!itemSearch.trim() || !itemToAdd}
                              onClick={() => {
                                if (!itemToAdd) return;
                                setFilters((current) => ({ ...current, item_ids: [...(current.item_ids ?? []), itemToAdd.id] }));
                                setItemSearch("");
                                setItemToAdd(null);
                                setItemDropdownOpen(false);
                              }}
                              className="h-10 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white disabled:opacity-40"
                            >
                              {t(lang, "Add", "එකතු කරන්න")}
                            </button>
                          </div>
                          {itemDropdownOpen && itemSearch.trim() && (
                            <div id="report-item-search-options" role="listbox" className="absolute left-2 right-2 top-[calc(100%-0.5rem)] z-30 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">
                              {matchingItems.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">{t(lang, "No matching items.", "ගැළපෙන අයිතම නැත.")}</p>}
                              {matchingItems.map((item) => (
                                <button
                                  key={item.id}
                                  type="button"
                                  role="option"
                                  aria-selected={itemToAdd?.id === item.id}
                                  onClick={() => {
                                    setItemToAdd(item);
                                    setItemSearch(`${item.item_code} — ${item.name}`);
                                    setItemDropdownOpen(false);
                                  }}
                                  className="w-full border-b border-slate-100 px-3 py-2 text-left text-xs font-medium text-slate-700 last:border-0 hover:bg-blue-50"
                                >
                                  <span className="mr-2 font-mono text-slate-500">{item.item_code}</span>{item.name}
                                </button>
                              ))}
                            </div>
                          )}
                          {selectedItemIds.length > 0 && (
                            <div className="flex max-h-16 flex-wrap gap-2 overflow-y-auto">
                              {selectedItemIds.map((id) => {
                                const item = reportItems.find((option) => option.id === id);
                                if (!item) return null;
                                return (
                                  <span key={id} className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700">
                                    <span className="font-mono">{item.item_code}</span>{item.name}
                                    <button
                                      type="button"
                                      aria-label={`${t(lang, "Remove", "ඉවත් කරන්න")} ${item.name}`}
                                      onClick={() => setFilters((current) => {
                                        const next = (current.item_ids ?? []).filter((itemId) => itemId !== id);
                                        return { ...current, item_ids: next.length ? next : undefined };
                                      })}
                                      className="text-blue-500 hover:text-blue-800"
                                    >
                                      <X className="h-3.5 w-3.5" />
                                    </button>
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </fieldset>
                    )}

                    {previewing === "receipt" && (
                      <>
                        <fieldset className="min-w-0">
                          <legend className={labelClass}>{t(lang, "Supplier", "Supplier")}</legend>
                          <div ref={supplierPickerRef} className="relative rounded-xl border border-slate-200 bg-white p-2 space-y-2">
                            <div className="flex gap-2">
                              <input type="search" value={supplierSearch} onChange={(event) => { setSupplierSearch(event.target.value); setSupplierToAdd(""); setSupplierDropdownOpen(true); }} onFocus={() => setSupplierDropdownOpen(true)} onKeyDown={(event) => { if (event.key === "Enter" && supplierToAdd) { event.preventDefault(); setFilters((current) => ({ ...current, suppliers: [...(current.suppliers ?? []), supplierToAdd] })); setSupplierSearch(""); setSupplierToAdd(""); setSupplierDropdownOpen(false); } }} placeholder={t(lang, "Search supplier", "Search supplier")} className={`${inputClass} flex-1`} />
                              <button type="button" disabled={!supplierToAdd} onClick={() => { setFilters((current) => ({ ...current, suppliers: [...(current.suppliers ?? []), supplierToAdd] })); setSupplierSearch(""); setSupplierToAdd(""); setSupplierDropdownOpen(false); }} className="h-10 px-4 rounded-xl bg-blue-600 text-xs font-bold text-white disabled:opacity-40">{t(lang, "Add", "Add")}</button>
                            </div>
                            {supplierDropdownOpen && supplierSearch.trim() && <div className="absolute left-2 right-2 top-[calc(100%-0.5rem)] z-30 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">{matchingSuppliers.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">{t(lang, "No matching suppliers.", "No matching suppliers.")}</p>}{matchingSuppliers.map((supplier) => <button key={supplier} type="button" onClick={() => { setSupplierToAdd(supplier); setSupplierSearch(supplier); setSupplierDropdownOpen(false); }} className="w-full border-b border-slate-100 px-3 py-2 text-left text-xs text-slate-700 last:border-0 hover:bg-blue-50">{supplier}</button>)}</div>}
                            {selectedSuppliers.length > 0 && <div className="flex max-h-16 flex-wrap gap-2 overflow-y-auto">{selectedSuppliers.map((supplier) => <span key={supplier} className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700">{supplier}<button type="button" aria-label={`${t(lang, "Remove", "Remove")} ${supplier}`} onClick={() => setFilters((current) => { const next = (current.suppliers ?? []).filter((value) => value !== supplier); return { ...current, suppliers: next.length ? next : undefined }; })} className="text-blue-500 hover:text-blue-800"><X className="h-3.5 w-3.5" /></button></span>)}</div>}
                          </div>
                        </fieldset>
                        <fieldset className="min-w-0">
                          <legend className={labelClass}>{t(lang, "GRN Number", "GRN Number")}</legend>
                          <div ref={grnPickerRef} className="relative rounded-xl border border-slate-200 bg-white p-2 space-y-2">
                            <div className="flex gap-2">
                              <input type="search" value={grnSearch} onChange={(event) => { setGrnSearch(event.target.value); setGrnToAdd(""); setGrnDropdownOpen(true); }} onFocus={() => setGrnDropdownOpen(true)} onKeyDown={(event) => { if (event.key === "Enter" && grnToAdd) { event.preventDefault(); setFilters((current) => ({ ...current, grn_numbers: [...(current.grn_numbers ?? []), grnToAdd] })); setGrnSearch(""); setGrnToAdd(""); setGrnDropdownOpen(false); } }} placeholder={t(lang, "Search GRN", "Search GRN")} className={`${inputClass} flex-1`} />
                              <button type="button" disabled={!grnToAdd} onClick={() => { setFilters((current) => ({ ...current, grn_numbers: [...(current.grn_numbers ?? []), grnToAdd] })); setGrnSearch(""); setGrnToAdd(""); setGrnDropdownOpen(false); }} className="h-10 px-4 rounded-xl bg-blue-600 text-xs font-bold text-white disabled:opacity-40">{t(lang, "Add", "Add")}</button>
                            </div>
                            {grnDropdownOpen && grnSearch.trim() && <div className="absolute left-2 right-2 top-[calc(100%-0.5rem)] z-30 max-h-40 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg">{matchingGrns.length === 0 && <p className="px-3 py-2 text-xs text-slate-400">{t(lang, "No matching GRNs.", "No matching GRNs.")}</p>}{matchingGrns.map((grn) => <button key={grn} type="button" onClick={() => { setGrnToAdd(grn); setGrnSearch(grn); setGrnDropdownOpen(false); }} className="w-full border-b border-slate-100 px-3 py-2 text-left text-xs text-slate-700 last:border-0 hover:bg-blue-50">{grn}</button>)}</div>}
                            {selectedGrns.length > 0 && <div className="flex max-h-16 flex-wrap gap-2 overflow-y-auto">{selectedGrns.map((grn) => <span key={grn} className="inline-flex items-center gap-2 rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700">{grn}<button type="button" aria-label={`${t(lang, "Remove", "Remove")} ${grn}`} onClick={() => setFilters((current) => { const next = (current.grn_numbers ?? []).filter((value) => value !== grn); return { ...current, grn_numbers: next.length ? next : undefined }; })} className="text-blue-500 hover:text-blue-800"><X className="h-3.5 w-3.5" /></button></span>)}</div>}
                          </div>
                        </fieldset>
                      </>
                    )}

                    {previewing === "receipt" && (
                      <div className="sm:col-span-2 xl:col-span-5 grid w-full max-w-xl grid-cols-2 gap-3">
                        <div>
                          <label className={labelClass}>{t(lang, "From Date", "à·ƒà·’à¶§ à¶¯à·’à¶±à¶º")}</label>
                          <input
                            type="date"
                            value={filters.date_from ?? ""}
                            onChange={(e) => {
                              setDatePreset("custom");
                              setFilters((f) => ({ ...f, date_from: e.target.value || undefined }));
                            }}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>{t(lang, "To Date", "à¶¯à¶šà·Šà·€à· à¶¯à·’à¶±à¶º")}</label>
                          <input
                            type="date"
                            value={filters.date_to ?? ""}
                            onChange={(e) => {
                              setDatePreset("custom");
                              setFilters((f) => ({ ...f, date_to: e.target.value || undefined }));
                            }}
                            className={inputClass}
                          />
                        </div>
                      </div>
                    )}

                    {(previewing === "issue" || previewing === "officer") && (
                      <>
                        <div>
                          <label className={labelClass}>
                            {t(lang, "From Date", "සිට දිනය")}
                          </label>
                          <input
                            type="date"
                            value={filters.date_from ?? ""}
                            onChange={(e) => {
                              setDatePreset("custom");
                              setFilters((f) => ({ ...f, date_from: e.target.value || undefined }));
                            }}
                            className={inputClass}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>
                            {t(lang, "To Date", "දක්වා දිනය")}
                          </label>
                          <input
                            type="date"
                            value={filters.date_to ?? ""}
                            onChange={(e) => {
                              setDatePreset("custom");
                              setFilters((f) => ({ ...f, date_to: e.target.value || undefined }));
                            }}
                            className={inputClass}
                          />
                        </div>
                      </>
                    )}

                    {previewing === "officer" && (
                      <div className="sm:col-start-1 xl:col-start-1">
                        <label className={labelClass}>
                          {t(lang, "Status", "තත්ත්වය")}
                        </label>
                        <select
                          value={filters.status ?? ""}
                          onChange={(e) =>
                            setFilters((f) => ({
                              ...f,
                              status: e.target.value || undefined,
                            }))
                          }
                          className={inputClass}
                        >
                          <option value="">
                            {t(lang, "All Statuses", "සියලු තත්ත්ව")}
                          </option>
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    {previewing === "stock" && (
                      <fieldset className="sm:col-span-2 md:col-span-2">
                        <legend className={labelClass}>{t(lang, "Stock Status", "තොග තත්ත්වය")}</legend>
                        <div className="flex flex-wrap gap-2">
                          {STOCK_STATUS_OPTIONS.map((status) => {
                            const checked = (filters.stock_status ?? []).includes(status);
                            return (
                              <label key={status} className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition ${checked ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"}`}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={(event) => setFilters((current) => {
                                    const selected = current.stock_status ?? [];
                                    const next = event.target.checked
                                      ? [...selected, status]
                                      : selected.filter((value) => value !== status);
                                    return { ...current, stock_status: next.length ? next : undefined };
                                  })}
                                  className="h-4 w-4 rounded border-slate-300 accent-blue-600"
                                />
                                <span>{status}</span>
                              </label>
                            );
                          })}
                        </div>
                        <p className="mt-1.5 text-[10px] text-slate-500">{t(lang, "Select one or more statuses. Leave all unchecked to include all.", "තත්ත්ව එකක් හෝ කිහිපයක් තෝරන්න. කිසිවක් තෝරා නොමැති නම් සියල්ල ඇතුළත් වේ.")}</p>
                      </fieldset>
                    )}
                    {(previewing === "monthly" || previewing === "annual") && (
                      <div>
                        <label className={labelClass}>{t(lang, "Transaction Details", "Transaction Details")}</label>
                        <select value={filters.details ?? "both"} onChange={(event) => setFilters((current) => ({ ...current, details: (event.target.value || "both") as ReportFilters["details"] }))} className={inputClass}>
                          <option value="both">{t(lang, "Received and issued", "Received and issued")}</option>
                          <option value="received">{t(lang, "Received items only", "Received items only")}</option>
                          <option value="issued">{t(lang, "Issued items only", "Issued items only")}</option>
                        </select>
                      </div>
                    )}

                    {previewing === "officer" && (
                      <div>
                        <label className={labelClass}>{t(lang, "Context Type", "Context Type")}</label>
                        <select
                          value={filters.context_type ?? ""}
                          onChange={(event) => setFilters((current) => ({ ...current, context_type: (event.target.value || undefined) as ReportFilters["context_type"] }))}
                          className={inputClass}
                        >
                          <option value="">{t(lang, "All Context Types", "All Context Types")}</option>
                          <option value="PERSONAL">Personal</option>
                          <option value="SECTION_COMMON">Section Common</option>
                          <option value="INSTITUTION">Institution</option>
                          <option value="DS_OFFICE">DS Office</option>
                        </select>
                      </div>
                    )}

                    {previewing === "monthly" && (
                      <div className="order-first sm:col-span-2 xl:col-span-5 grid w-full max-w-2xl grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-3">
                        <div>
                          <label className={labelClass}>{t(lang, "Month", "මාසය")}</label>
                          <select
                            value={filters.month ?? new Date().getMonth() + 1}
                            onChange={(e) => setFilters((f) => ({ ...f, month: Number(e.target.value) }))}
                            className={inputClass}
                          >
                            {Array.from({ length: 12 }, (_, index) => {
                              const month = index + 1;
                              const label = new Intl.DateTimeFormat(lang === "si" ? "si-LK" : "en", { month: "long" }).format(new Date(2026, index, 1));
                              return <option key={month} value={month}>{label}</option>;
                            })}
                          </select>
                        </div>
                        <div>
                          <label className={labelClass}>{t(lang, "Year", "වර්ෂය")}</label>
                          <input
                            type="number"
                            min={1900}
                            max={2200}
                            value={filters.year ?? new Date().getFullYear()}
                            onChange={(e) => setFilters((f) => ({ ...f, year: e.target.value ? Number(e.target.value) : undefined }))}
                            className={inputClass}
                          />
                        </div>
                        <label className="flex h-10 items-center gap-2 whitespace-nowrap text-xs font-semibold text-slate-700">
                          <input type="checkbox" checked={filters.show_transaction_details === 1} onChange={(event) => setFilters((current) => ({ ...current, show_transaction_details: event.target.checked ? 1 : 0 }))} className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500" />
                          {t(lang, "Include receipt totals in PDF", "Include receipt totals in PDF")}
                        </label>
                      </div>
                    )}

                  </div>
                  <div className="flex justify-end gap-2 border-t border-slate-200 pt-3">
                    <button type="button" onClick={handleResetFilters} disabled={loading} className="h-9 rounded-xl border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50">
                      {t(lang, "Reset", "යළි සකසන්න")}
                    </button>
                    <button type="button" onClick={handleApplyFilters} disabled={loading} className="h-9 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white shadow-sm transition hover:bg-blue-500 disabled:opacity-50">
                      {t(lang, "Apply Filters", "පෙරහන් යොදන්න")}
                    </button>
                  </div>
                </div>
              )}

              {appliedFilters && (
                (appliedFilters.division_id !== undefined || appliedFilters.date_from || appliedFilters.date_to || appliedFilters.supplier || appliedFilters.grn_number || appliedFilters.context_type || (appliedFilters.suppliers?.length ?? 0) > 0 || (appliedFilters.grn_numbers?.length ?? 0) > 0 || (appliedFilters.requester_ids?.length ?? 0) > 0 || (appliedFilters.ds_office_ids?.length ?? 0) > 0 || (appliedFilters.item_ids?.length ?? 0) > 0 || (appliedFilters.details && appliedFilters.details !== "both")) && (
                  <div className="flex flex-wrap items-center gap-2" aria-label={t(lang, "Active filters", "සක්‍රිය පෙරහන්")}>
                    <span className="text-[11px] font-bold text-slate-500">{t(lang, "Active filters", "සක්‍රිය පෙරහන්")}</span>
                    {appliedFilters.division_id !== undefined && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                        {divisions.find((division) => division.id === appliedFilters.division_id)?.name_en ?? t(lang, "Selected division", "Selected division")}
                      </span>
                    )}
                    {(appliedFilters.date_from || appliedFilters.date_to) && (
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">
                        {appliedFilters.date_from ?? "…"} – {appliedFilters.date_to ?? "…"}
                      </span>
                    )}
                    {appliedFilters.details && appliedFilters.details !== "both" && <span className="rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">{appliedFilters.details === "received" ? t(lang, "Received items only", "Received items only") : t(lang, "Issued items only", "Issued items only")}</span>}
                    {appliedFilters.context_type && <span className="rounded-full border border-amber-100 bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-700">{appliedFilters.context_type.replaceAll("_", " ")}</span>}
                    {appliedFilters.supplier && <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">{t(lang, "Supplier", "Supplier")}: {appliedFilters.supplier}</span>}
                    {appliedFilters.grn_number && <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700">GRN: {appliedFilters.grn_number}</span>}
                    {(appliedFilters.suppliers ?? []).map((supplier) => <span key={supplier} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">{supplier}</span>)}
                    {(appliedFilters.grn_numbers ?? []).map((grn) => <span key={grn} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">GRN: {grn}</span>)}
                    {(appliedFilters.requester_ids ?? []).map((id) => {
                      const requester = requesters.find((option) => option.id === id);
                      return requester ? (
                        <span key={id} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                          {requester.name}
                        </span>
                      ) : null;
                    })}
                    {(appliedFilters.ds_office_ids ?? []).map((id) => {
                      const office = requesters.find((option) => option.kind === "DS_OFFICE" && option.id === id);
                      return office ? (
                        <span key={`DS_OFFICE-${id}`} className="rounded-full border border-blue-100 bg-blue-50 px-2.5 py-1 text-[11px] font-medium text-blue-700">
                          {office.name} (DS Office)
                        </span>
                      ) : null;
                    })}
                    {(appliedFilters.item_ids ?? []).map((id) => {
                      const item = reportItems.find((option) => option.id === id);
                      return item ? (
                        <span key={id} className="rounded-full border border-emerald-100 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700">
                          {item.item_code} · {item.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                )
              )}

              {/* REPORT PREVIEW DATA */}
              {loading ? (
                <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-2 bg-slate-50/50 rounded-2xl border border-slate-100">
                  <Printer className="w-8 h-8 animate-pulse text-blue-600" />
                  <p className="text-xs font-semibold">
                    {t(lang, "Loading report…", "වාර්තාව පූරණය වෙමින්…")}
                  </p>
                </div>
              ) : (
                <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden">
                  {previewing === "stock" && (
                    <StockReportTable lang={lang} rows={stockData} showDivision={filters.division_id === undefined} />
                  )}
                  {previewing === "issue" && (
                    <IssueReportTable
                      lang={lang}
                      rows={issueData}
                      showDivision={(appliedFilters ?? filters).division_id === undefined}
                      showRequester={appliedRequesterIds.length !== 1}
                      requesterName={selectedAppliedRequesterName}
                    />
                  )}
                  {previewing === "receipt" && (
                    <ReceiptReportTable lang={lang} rows={receiptData} showDivision={filters.division_id === undefined} />
                  )}
                  {previewing === "monthly" && (
                    <MonthlyReportTable
                      lang={lang}
                      rows={monthlyData}
                      month={filters.month ?? new Date().getMonth() + 1}
                      year={filters.year ?? new Date().getFullYear()}
                      details={(appliedFilters ?? filters).details ?? "both"}
                      showTransactionDetails={filters.show_transaction_details === 1}
                      divisionLabel={filters.division_id
                        ? divisions.find((division) => division.id === filters.division_id)?.name_en ?? "Selected division"
                        : canSelectDivision
                          ? "All divisions"
                          : monthlyData[0]?.division_name ?? "Assigned division"}
                    />
                  )}
                  {previewing === "annual" && (
                    <AnnualReportTable
                      lang={lang}
                      rows={annualData}
                      year={filters.year ?? new Date().getFullYear()}
                      details={(appliedFilters ?? filters).details ?? "both"}
                      showTransactionDetails={filters.show_transaction_details === 1}
                      divisionLabel={filters.division_id
                        ? divisions.find((division) => division.id === filters.division_id)?.name_en ?? "Selected division"
                        : canSelectDivision
                          ? "All divisions"
                          : annualData[0]?.division_name ?? "Assigned division"}
                    />
                  )}
                  {previewing === "officer" && (
                    <OfficerRequestReportTable lang={lang} groups={officerData} showDivision={filters.division_id === undefined} />
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50/80 shrink-0">
              <button
                type="button"
                onClick={() => setPreviewing(null)}
                className="h-9 px-4 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl transition-all cursor-pointer"
              >
                {t(lang, "Close", "වසන්න")}
              </button>

              <button
                type="button"
                onClick={() => handleDownload(previewing)}
                disabled={downloadingId === previewing}
                className="h-9 px-5 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md shadow-blue-500/20 transition-all flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {downloadingId === previewing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>{t(lang, "Download PDF", "PDF බාගත")}</span>
              </button>

              <button
                type="button"
                onClick={() => handlePrint(previewing)}
                className="h-9 px-5 border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{t(lang, "Print", "මුද්‍රණය")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const OVERVIEW_REPORT_ROLES: Role[] = [
  "ADMIN", "COMMISSIONER", "ASSISTANT_COMMISSIONER", "ASSISTANT_DIRECTOR",
  "ACCOUNTANT", "ADMINISTRATIVE_OFFICER", "STORE_KEEPER",
];

export function ReportsPanel({ lang, role }: { lang: Lang; role?: Role }) {
  const canViewOverview = role !== undefined && OVERVIEW_REPORT_ROLES.includes(role);
  const canViewMyReport = role !== "ADMIN";
  const [section, setSection] = useState<"my" | "overview">(role === "ADMIN" ? "overview" : "my");

  return (
    <div className="space-y-5">
      {canViewOverview && canViewMyReport && (
        <div className="flex gap-1 border-b border-slate-200" role="tablist" aria-label={t(lang, "Report sections", "වාර්තා කොටස්")}>
          <button type="button" role="tab" aria-selected={section === "my"} onClick={() => setSection("my")} className={`border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${section === "my" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {t(lang, "My Reports", "මගේ වාර්තා")}
          </button>
          <button type="button" role="tab" aria-selected={section === "overview"} onClick={() => setSection("overview")} className={`border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${section === "overview" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {t(lang, "Overview Reports", "සමස්ත වාර්තා")}
          </button>
        </div>
      )}
      {!canViewMyReport || (canViewOverview && section === "overview")
        ? <OverviewReportsPanel lang={lang} role={role} />
        : <MyRequestReport lang={lang} />}
    </div>
  );
}
