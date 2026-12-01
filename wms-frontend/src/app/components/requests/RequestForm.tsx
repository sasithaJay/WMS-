import { useEffect, useState } from "react";
import {
  PlusCircle,
  X,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Search,
  Building2,
  Trash2,
} from "lucide-react";
import { AxiosError } from "axios";

import { getItemCategories, getItems } from "../../../services/ItemService";
import { createStockRequest } from "../../../services/stockRequestService";
import { getDsOffices, type DsOffice } from "../../../services/dsOfficeService";
import { t } from "../../constants/translations";
import type { Lang, Role } from "../../types";
import type {
  CreateStockRequestPayload,
  StockRequestContext,
} from "../../types/stockRequests";
import type { InventoryItem, ItemCategory } from "../../types/inventory";

interface RequestRow {
  rowId: string;
  item: InventoryItem;
  qty: number;
}

interface LaravelValidationErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

function createRowId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function RequestForm({
  lang,
  role,
  onCancel,
  onSubmitted,
}: {
  lang: Lang;
  role: Role;
  onCancel: () => void;
  onSubmitted?: () => void;
}) {
  const [reqType, setReqType] = useState<"personal" | "section" | "ds_office">(
    "personal"
  );
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [notes, setNotes] = useState("");
  const [categories, setCategories] = useState<ItemCategory[]>([]);
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [categoryError, setCategoryError] = useState("");
  const [mainCategoryId, setMainCategoryId] = useState<number | null>(null);
  const [secondaryCategoryId, setSecondaryCategoryId] = useState<number | null>(null);
  const [itemsByCategory, setItemsByCategory] = useState<Record<number, InventoryItem[]>>({});
  const [loadingItems, setLoadingItems] = useState(false);
  const [itemError, setItemError] = useState("");
  const [itemSearch, setItemSearch] = useState("");
  const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());
  const [selectedQuantities, setSelectedQuantities] = useState<Record<number, number>>({});
  const [pickerOpen, setPickerOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState(1);
  const [selectionError, setSelectionError] = useState("");
  const items = secondaryCategoryId === null ? [] : itemsByCategory[secondaryCategoryId] ?? [];

  const isFA = role === "SECTION_HEAD";
  const isCommissioner = role === "COMMISSIONER";
  const isAo = role === "ADMINISTRATIVE_OFFICER";

  const [selectedDivisionId, setSelectedDivisionId] = useState<number | "">("");

  // DS Office picker — only relevant for AO
  const [dsOffices, setDsOffices] = useState<DsOffice[]>([]);
  const [loadingDsOffices, setLoadingDsOffices] = useState(false);
  const [selectedOrgId, setSelectedOrgId] = useState<number | "">("");

  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMessage, setSuccessMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [dsSearch, setDsSearch] = useState("");
  const [showDsOptions, setShowDsOptions] = useState(false);

  const filteredDsOffices = dsOffices.filter((office) => {
    const s = dsSearch.toLowerCase().trim();
    return (
      office.name_en.toLowerCase().includes(s) ||
      office.name_si.includes(dsSearch) ||
      office.district.toLowerCase().includes(s)
    );
  });

  useEffect(() => {
    const handler = () => setShowDsOptions(false);
    window.addEventListener("click", handler);
    return () => window.removeEventListener("click", handler);
  }, []);

  useEffect(() => {
    let active = true;
    getItemCategories()
      .then((data) => { if (active) setCategories(data); })
      .catch(() => {
        if (active) setCategoryError(t(lang, "Unable to load categories. Please try again.", "කාණ්ඩ පූරණය කළ නොහැක. නැවත උත්සාහ කරන්න."));
      })
      .finally(() => { if (active) setLoadingCategories(false); });
    return () => { active = false; };
  }, [lang]);

  useEffect(() => {
    if (!secondaryCategoryId || (isCommissioner && !selectedDivisionId)) {
      setLoadingItems(false);
      return;
    }
    if (itemsByCategory[secondaryCategoryId] !== undefined) {
      setLoadingItems(false);
      setItemError("");
      return;
    }
    let active = true;
    setLoadingItems(true);
    setItemError("");
    getItems({
      per_page: 500,
      category_id: secondaryCategoryId,
      is_active: true,
      ...(isCommissioner ? { division_id: selectedDivisionId as number } : {}),
    })
      .then((response) => {
        if (active) {
          setItemsByCategory((current) => ({ ...current, [secondaryCategoryId]: response.data }));
        }
      })
      .catch(() => {
        if (active) setItemError(t(lang, "Unable to load items. Please try again.", "භාණ්ඩ පූරණය කළ නොහැක. නැවත උත්සාහ කරන්න."));
      })
      .finally(() => { if (active) setLoadingItems(false); });
    return () => { active = false; };
  }, [secondaryCategoryId, selectedDivisionId, isCommissioner, itemsByCategory, lang]);

  useEffect(() => {
    setRows([]);
    setPickerOpen(false);
    setMainCategoryId(null);
    setSecondaryCategoryId(null);
    setItemsByCategory({});
    setSelectedItemIds(new Set());
    setSelectedQuantities({});
  }, [selectedDivisionId]);

  useEffect(() => {
    if (isAo && reqType === "ds_office") {
      loadDsOffices();
    }
  }, [reqType]);

  async function loadDsOffices() {
    try {
      setLoadingDsOffices(true);
      const response = await getDsOffices();
      setDsOffices(response.data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingDsOffices(false);
    }
  }

  const mainCategories = categories.filter((category) => !category.parent_category_id);
  const secondaryCategories = categories.filter((category) => category.parent_category_id === mainCategoryId);
  const filteredItems = items.filter((item) => {
    const query = itemSearch.trim().toLowerCase();
    return !query || item.name_en.toLowerCase().includes(query) || (item.name_si ?? "").toLowerCase().includes(query) || item.item_code.toLowerCase().includes(query);
  });

  const openPicker = () => {
    setMainCategoryId(null);
    setSecondaryCategoryId(null);
    setSelectedItemIds(new Set());
    setSelectedQuantities({});
    setItemSearch("");
    setSelectionError("");
    setMobileStep(1);
    setPickerOpen(true);
  };

  const addSelectedItems = () => {
    const selectedItems = Object.values(itemsByCategory)
      .flat()
      .filter((item) => selectedItemIds.has(item.id));
    if (!selectedItems.length) return;
    if (selectedItems.some((item) => rows.some((row) => row.item.id === item.id))) {
      setSelectionError(t(lang, "This item is already in your request.", "මෙම භාණ්ඩය දැනටමත් ඔබගේ ඉල්ලීමේ ඇත."));
      return;
    }
    setRows((current) => [
      ...current,
      ...selectedItems.map((item) => ({
        rowId: createRowId(),
        item,
        qty: selectedQuantities[item.id] ?? 1,
      })),
    ]);
    setSelectedItemIds(new Set());
    setSelectedQuantities({});
    setPickerOpen(false);
    setSelectionError("");
  };

  const toggleItemSelection = (itemId: number) => {
    const next = new Set(selectedItemIds);
    if (next.has(itemId)) {
      next.delete(itemId);
      setSelectedQuantities((current) => {
        const quantities = { ...current };
        delete quantities[itemId];
        return quantities;
      });
    } else {
      next.add(itemId);
      setSelectedQuantities((current) => ({ ...current, [itemId]: current[itemId] ?? 1 }));
    }
    setSelectedItemIds(next);
    setSelectionError("");
  };

  const removeRow = (rowId: string) => setRows((current) => current.filter((row) => row.rowId !== rowId));
  const setQuantity = (rowId: string, qty: number) =>
    setRows((current) => current.map((row) => row.rowId === rowId ? { ...row, qty } : row));

  function applyServerErrors(errors: Record<string, string[]>) {
    const flat: Record<string, string> = {};
    Object.entries(errors).forEach(([key, msgs]) => {
      flat[key] = msgs[0];
    });
    setFieldErrors(flat);
    const first = Object.values(flat)[0];
    if (first) setError(first);
  }

  function validate(): string | null {
    if (isCommissioner && !selectedDivisionId) {
      return t(lang, "Please select a store/division.", "කරුණාකර ගබඩාව තෝරන්න.");
    }
    if (isAo && reqType === "ds_office" && !selectedOrgId) {
      return t(
        lang,
        "Please select a Divisional Secretary Office.",
        "කරුණාකර ප්‍රාදේශීය ලේකම් කාර්යාලය තෝරන්න."
      );
    }
    if (rows.length === 0) {
      return t(lang, "Add at least one item to your request.", "ඔබගේ ඉල්ලීමට අවම වශයෙන් එක් භාණ්ඩයක්වත් එක් කරන්න.");
    }
    const ids = rows.map((r) => r.item.id);
    if (new Set(ids).size !== ids.length) {
      return t(lang, "The same item cannot be added twice.", "එකම භාණ්ඩය දෙවතාවක් එකතු කළ නොහැක.");
    }
    if (rows.some((r) => !r.qty || r.qty <= 0)) {
      return t(lang, "Quantity must be greater than zero.", "ප්‍රමාණය ශුන්‍යයට වඩා වැඩි විය යුතුය.");
    }
    return null;
  }

  async function handleSubmit() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const context: StockRequestContext =
      isAo && reqType === "ds_office"
        ? "DS_OFFICE"
        : isFA && reqType === "section"
        ? "SECTION_COMMON"
        : "PERSONAL";

    const payload: CreateStockRequestPayload = {
      request_context: context,
      notes: notes.trim() || undefined,
      items: rows.map((r) => ({
        item_id: r.item.id,
        quantity_requested: r.qty,
      })),
      ...(isCommissioner && selectedDivisionId
        ? { division_id: selectedDivisionId as number }
        : {}),
      ...(context === "DS_OFFICE" && selectedOrgId
        ? { ds_office_id: selectedOrgId as number }
        : {}),
    };

    try {
      setSubmitting(true);
      setError("");
      setFieldErrors({});
      setSuccessMessage("");

      const request = await createStockRequest(payload);

      setSuccessMessage(
        t(
          lang,
          `Request ${request.request_number} submitted.`,
          `ඉල්ලීම ${request.request_number} ඉදිරිපත් කරන ලදී.`
        )
      );

      onSubmitted?.();

      window.setTimeout(() => {
        onCancel();
      }, 1200);
    } catch (err) {
      const axiosErr = err as AxiosError<LaravelValidationErrorBody>;

      if (axiosErr.response?.status === 422 && axiosErr.response.data.errors) {
        applyServerErrors(axiosErr.response.data.errors);
      } else if (axiosErr.response?.status === 403) {
        setError(
          t(
            lang,
            "You are not permitted to submit this request.",
            "මෙම ඉල්ලීම ඉදිරිපත් කිරීමට ඔබට අවසර නැත."
          )
        );
      } else {
        console.error(err);
        setError(
          t(
            lang,
            "Unable to submit the request. Please try again.",
            "ඉල්ලීම ඉදිරිපත් කළ නොහැක. නැවත උත්සාහ කරන්න."
          )
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-5">
      {/* REQUEST TYPE TABS */}
      {isFA && (
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-2xl border border-slate-200/60 overflow-x-auto no-scrollbar w-full sm:w-fit">
          {(["personal", "section"] as const).map((tb) => (
            <button
              key={tb}
              type="button"
              onClick={() => setReqType(tb)}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                reqType === tb
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {tb === "personal"
                ? t(lang, "Personal Request", "පෞද්ගලික ඉල්ලීම")
                : t(lang, "Section Request (Common Use)", "අංශ ඉල්ලීම")}
            </button>
          ))}
        </div>
      )}

      {isAo && (
        <div className="flex items-center gap-1 bg-slate-100/80 p-1 rounded-2xl border border-slate-200/60 overflow-x-auto no-scrollbar w-full sm:w-fit">
          {(["personal", "ds_office"] as const).map((tb) => (
            <button
              key={tb}
              type="button"
              onClick={() => setReqType(tb)}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                reqType === tb
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {tb === "personal"
                ? t(lang, "Personal Request", "පෞද්ගලික ඉල්ලීම")
                : t(lang, "DS Office Request", "ප්‍රාදේශීය ලේකම් කාර්යාල ඉල්ලීම")}
            </button>
          ))}
        </div>
      )}

      {/* CONTEXT ALERT */}
      <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl px-4 py-3 text-xs text-blue-800 font-medium flex items-center gap-2.5 shadow-2xs">
        <AlertCircle className="w-4 h-4 text-blue-600 shrink-0" />
        <span>
          {reqType === "ds_office"
            ? t(
                lang,
                "Each Divisional Secretary Office may submit one request per year.",
                "එක් එක් ප්‍රාදේශීය ලේකම් කාර්යාලයට වසරකට එක් ඉල්ලීමක් ඉදිරිපත් කළ හැක."
              )
            : t(
                lang,
                "You may submit one personal request per month.",
                "ඔබට මසකට පෞද්ගලික ඉල්ලීමක් ඉදිරිපත් කළ හැකිය."
              )}
        </span>
      </div>

      {/* ERROR / SUCCESS NOTIFICATIONS */}
      {error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-700">
          <AlertCircle className="h-4 w-4 text-rose-500 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {successMessage && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* MAIN FORM CARD */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 shadow-xs space-y-5">
        <h3 className="font-bold text-slate-900 text-sm tracking-tight border-b border-slate-100 pb-3">
          {t(lang, "Requested Items", "ඉල්ලූ භාණ්ඩ")}
        </h3>

        {/* COMMISSIONER: STORE SELECTION */}
        {isCommissioner && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t(lang, "Store / Division", "ගබඩාව / අංශය")}
            </label>
            <select
              value={selectedDivisionId}
              onChange={(e) =>
                setSelectedDivisionId(
                  e.target.value === "" ? "" : Number(e.target.value)
                )
              }
              className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all"
            >
              <option value="">{t(lang, "Select store...", "ගබඩාව තෝරන්න...")}</option>
              <option value="1">
                {t(lang, "Social Services Division Store", "සමාජ සේවා අංශ ගබඩාව")}
              </option>
              <option value="2">
                {t(lang, "Child Services Division Store", "ළමා සේවා අංශ ගබඩාව")}
              </option>
            </select>
          </div>
        )}

        {/* AO: DS OFFICE SELECTOR */}
        {isAo && reqType === "ds_office" && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              {t(lang, "Divisional Secretary Office", "ප්‍රාදේශීය ලේකම් කාර්යාලය")}
            </label>

            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <input
                type="text"
                value={dsSearch}
                onFocus={() => setShowDsOptions(true)}
                onChange={(e) => {
                  setDsSearch(e.target.value);
                  setShowDsOptions(true);
                }}
                placeholder={t(
                  lang,
                  "Search DS Office...",
                  "DS කාර්යාලය සොයන්න..."
                )}
                className="w-full h-10 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all"
              />

              {showDsOptions && (
                <div className="absolute z-50 mt-1 w-full max-h-56 overflow-y-auto rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-xl divide-y divide-slate-100 custom-scrollbar">
                  {filteredDsOffices.map((office) => (
                    <button
                      key={office.id}
                      type="button"
                      onClick={() => {
                        setSelectedOrgId(office.id);
                        setDsSearch(
                          lang === "en" ? office.name_en : office.name_si
                        );
                        setShowDsOptions(false);
                      }}
                      className="w-full px-4 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-bold text-slate-800">
                        {lang === "en" ? office.name_en : office.name_si}
                      </div>
                      <div className="text-[10px] font-medium text-slate-400 mt-0.5">
                        {office.district}
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {selectedOrgId !== "" && (
                <div className="mt-2.5 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      {t(lang, "District", "දිස්ත්‍රික්කය")}
                    </p>
                    <p className="text-xs font-bold text-slate-800 mt-0.5">
                      {
                        dsOffices.find((office) => office.id === selectedOrgId)
                          ?.district
                      }
                    </p>
                  </div>
                  <Building2 className="w-4 h-4 text-slate-400" />
                </div>
              )}
            </div>

            {!loadingDsOffices && dsOffices.length === 0 && (
              <p className="mt-1.5 text-[11px] font-medium text-slate-400">
                {t(
                  lang,
                  "No DS Offices found for your division.",
                  "ඔබගේ අංශය සඳහා කාර්යාල හමු නොවීය."
                )}
              </p>
            )}
          </div>
        )}

        {rows.length > 0 && <div className="space-y-2">{rows.map((row) => <div key={row.rowId} className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="truncate text-xs font-bold text-slate-800">{lang === "en" ? row.item.name_en : row.item.name_si || row.item.name_en}</p><p className="mt-0.5 text-[10px] font-medium text-slate-500">{row.item.item_code}</p></div><div className="flex items-center gap-2"><label className="text-[10px] font-bold text-slate-500">{t(lang, "Qty", "ප්‍රමාණය")}</label><input type="number" min={1} value={row.qty} onChange={(e) => setQuantity(row.rowId, parseInt(e.target.value) || 1)} className="h-10 w-20 rounded-xl border border-slate-200 bg-white px-3 text-center text-xs font-bold text-slate-900"/><button type="button" onClick={() => removeRow(row.rowId)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600" title={t(lang, "Remove item", "භාණ්ඩය ඉවත් කරන්න")}><Trash2 className="h-4 w-4"/></button></div></div>)}</div>}
        {selectionError && <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">{selectionError}</p>}
        {!pickerOpen ? <button type="button" onClick={openPicker} disabled={(isCommissioner && !selectedDivisionId) || (isAo && reqType === "ds_office" && !selectedOrgId)} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-500 disabled:opacity-50"><PlusCircle className="h-4 w-4"/>{t(lang, rows.length ? "Add another item" : "Choose items", rows.length ? "තවත් භාණ්ඩයක් එක් කරන්න" : "භාණ්ඩ තෝරන්න")}</button> : <section className="rounded-2xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between"><div><h4 className="text-xs font-bold text-slate-800">{t(lang, "Browse items by category", "කාණ්ඩ අනුව භාණ්ඩ සොයන්න")}</h4><p className="mt-1 text-[10px] text-slate-500">{t(lang, "Choose categories to find an item.", "භාණ්ඩයක් සොයා ගැනීමට කාණ්ඩ තෝරන්න.")}</p></div><button type="button" onClick={() => setPickerOpen(false)} aria-label={t(lang, "Close item selector", "භාණ්ඩ තේරීම වසන්න")} className="rounded-lg p-2 text-slate-400 hover:bg-white"><X className="h-4 w-4"/></button></div>
          {categoryError && <p className="mb-3 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{categoryError}</p>}
          <div className="grid gap-3 md:grid-cols-3">
            <div className={`${mobileStep === 1 ? "" : "hidden"} rounded-xl border border-slate-200 bg-white md:block`}><h5 className="border-b border-slate-100 px-3 py-2.5 text-[10px] font-bold uppercase text-slate-500">{t(lang, "Main categories", "ප්‍රධාන කාණ්ඩ")}</h5><div className="max-h-64 space-y-1 overflow-y-auto p-2">{loadingCategories ? <p className="p-3 text-xs text-slate-500">{t(lang, "Loading categories…", "කාණ්ඩ පූරණය වෙමින්…")}</p> : mainCategories.map((category) => <button key={category.id} type="button" onClick={() => { setMainCategoryId(category.id); setSecondaryCategoryId(null); setItemSearch(""); setMobileStep(2); }} className={`w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${mainCategoryId === category.id ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200" : "text-slate-700 hover:bg-slate-50"}`}>{lang === "en" ? category.name_en : category.name_si || category.name_en}</button>)}{!loadingCategories && !mainCategories.length && <p className="p-3 text-xs text-slate-500">{t(lang, "No categories available.", "කාණ්ඩ නොමැත.")}</p>}</div></div>
            <div className={`${mobileStep === 2 ? "" : "hidden"} rounded-xl border border-slate-200 bg-white md:block`}>
              <h5 className="border-b border-slate-100 px-3 py-2.5 text-[10px] font-bold uppercase text-slate-500">{t(lang, "Secondary categories", "උප කාණ්ඩ")}</h5>
              <div className="max-h-64 space-y-1 overflow-y-auto p-2">
                {!mainCategoryId ? <p className="p-3 text-xs text-slate-500">{t(lang, "Choose a main category first.", "පළමුව ප්‍රධාන කාණ්ඩයක් තෝරන්න.")}</p> : secondaryCategories.length ? secondaryCategories.map((category) => <button key={category.id} type="button" onClick={() => { setSecondaryCategoryId(category.id); setItemSearch(""); setSelectionError(""); setMobileStep(3); }} className={`w-full rounded-lg px-3 py-2.5 text-left text-xs font-semibold ${secondaryCategoryId === category.id ? "bg-blue-50 text-blue-700 ring-1 ring-blue-200" : "text-slate-700 hover:bg-slate-50"}`}>{lang === "en" ? category.name_en : category.name_si || category.name_en}</button>) : <p className="p-3 text-xs text-slate-500">{t(lang, "No secondary categories found.", "උප කාණ්ඩ නොමැත.")}</p>}
              </div>
            </div>
            <div className={`${mobileStep === 3 ? "" : "hidden"} rounded-xl border border-slate-200 bg-white md:block`}>
              <h5 className="border-b border-slate-100 px-3 py-2.5 text-[10px] font-bold uppercase text-slate-500">{t(lang, "Items", "භාණ්ඩ")}</h5>
              <div className="space-y-2 p-2">
                {secondaryCategoryId !== null && <div className="relative"><Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400"/><input value={itemSearch} onChange={(e) => setItemSearch(e.target.value)} placeholder={t(lang, "Search by name or code", "නම හෝ කේතය අනුව සොයන්න")} className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs"/></div>}
                <div className="max-h-56 space-y-1 overflow-y-auto">
                  {!secondaryCategoryId ? <p className="p-3 text-xs text-slate-500">{t(lang, "Choose a secondary category first.", "පළමුව උප කාණ්ඩයක් තෝරන්න.")}</p> : loadingItems ? <p className="p-3 text-xs text-slate-500">{t(lang, "Loading items…", "භාණ්ඩ පූරණය වෙමින්…")}</p> : itemError ? <p className="p-3 text-xs text-rose-600">{itemError}</p> : filteredItems.length ? filteredItems.map((item) => {
                    const checked = selectedItemIds.has(item.id);
                    return <div key={item.id} className={`flex flex-col gap-2 rounded-lg border px-2.5 py-2 lg:flex-row lg:items-center lg:justify-between lg:gap-3 ${checked ? "border-blue-200 bg-blue-50/70" : "border-transparent hover:bg-slate-50"}`}>
                      <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5 lg:items-center">
                        <input type="checkbox" checked={checked} onChange={() => toggleItemSelection(item.id)} className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-blue-600 lg:mt-0"/>
                        <span className="min-w-0 flex-1"><span className="block truncate text-xs font-semibold text-slate-800">{lang === "en" ? item.name_en : item.name_si || item.name_en}</span><span className="mt-0.5 block truncate text-[10px] text-slate-500">{item.item_code}</span></span>
                      </label>
                      {checked && <div className="mt-1 flex shrink-0 items-center gap-2 pl-6 lg:mt-0 lg:pl-0"><label htmlFor={`quantity-${item.id}`} className="text-[10px] font-semibold text-slate-500">{t(lang, "Qty", "ප්‍රමාණය")}</label><input id={`quantity-${item.id}`} type="number" min={1} value={selectedQuantities[item.id] ?? 1} onChange={(e) => setSelectedQuantities((current) => ({ ...current, [item.id]: Math.max(1, parseInt(e.target.value) || 1) }))} className="h-8 w-20 rounded-lg border border-slate-200 bg-white px-2 text-center text-xs font-bold"/></div>}
                    </div>;
                  }) : <p className="p-3 text-xs text-slate-500">{t(lang, "No matching items found.", "ගැළපෙන භාණ්ඩ හමු නොවීය.")}</p>}
                </div>
                {selectedItemIds.size > 0 && <button type="button" onClick={addSelectedItems} className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-bold text-white hover:bg-blue-500"><PlusCircle className="h-4 w-4"/>{t(lang, `Add ${selectedItemIds.size} selected item(s)`, `තෝරාගත් භාණ්ඩ ${selectedItemIds.size}ක් එක් කරන්න`)}</button>}
              </div>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between md:hidden"><button type="button" disabled={mobileStep === 1} onClick={() => setMobileStep((step) => Math.max(1, step - 1))} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold disabled:opacity-40">{t(lang, "Back", "ආපසු")}</button><span className="text-[10px] font-semibold text-slate-400">{t(lang, `Step ${mobileStep} of 3`, `පියවර 3න් ${mobileStep}`)}</span></div>
        </section>}
        <div className="pt-2 border-t border-slate-100">
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            {t(lang, "Notes (optional)", "සටහන් (අවශ්‍ය නම්)")}
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder={t(
              lang,
              "Any additional information…",
              "අමතර තොරතුරු…"
            )}
            className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10 transition-all placeholder:text-slate-400 resize-none"
          />
        </div>

        {/* FORM ACTION BUTTONS */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="w-full sm:w-auto h-10 px-5 border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold transition-all disabled:opacity-50 cursor-pointer"
          >
            {t(lang, "Cancel", "අවලංගු")}
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full sm:w-auto h-10 px-6 bg-blue-600 hover:bg-blue-500 active:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md shadow-blue-500/20 transition-all disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>{t(lang, "Submitting…", "ඉදිරිපත් කරමින්…")}</span>
              </>
            ) : (
              <span>{t(lang, "Submit Request", "ඉල්ලීම ඉදිරිපත් කරන්න")}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
