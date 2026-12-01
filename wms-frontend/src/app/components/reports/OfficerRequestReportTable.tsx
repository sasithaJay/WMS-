

import { t } from "../../constants/translations";
import type { Lang } from "../../types";
import type { OfficerReportGroup } from "../../types/reports";

export function OfficerRequestReportTable({ lang, groups, showDivision = true }: { lang: Lang; groups: OfficerReportGroup[]; showDivision?: boolean }) {
  return (
    <div className="space-y-4 max-h-[420px] overflow-y-auto">
      {groups.map((group) => (
        <div key={`${group.division_name ?? "division"}-${group.officer_name}`} className="bg-white rounded-xl border border-gray-100 overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <span className="font-semibold text-sm text-gray-900">{group.officer_name}</span>
            {group.division_name && <span className="text-xs text-gray-400 ml-2">{group.division_name}</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead><tr className="bg-gray-50 border-b border-gray-100">
                {["Code", "Item", ...(showDivision ? ["Division"] : []), "Request", "Context", "Status", "Date", "Quantity"].map((header) => <th key={header} className="text-left px-5 py-2 text-xs font-semibold text-gray-500">{t(lang, header, header === "Division" ? "අංශය" : header)}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-gray-50">
                {group.requests.flatMap((request) => request.items.map((item, index) => (
                  <tr key={`${request.request_number}-${item.item_code}-${index}`}>
                    <td className="px-5 py-2 font-mono text-xs">{item.item_code}</td>
                    <td className="px-5 py-2 font-medium text-gray-900">{item.name_en}</td>
                    {showDivision && <td className="px-5 py-2 text-gray-500 text-xs">{request.division_name ?? group.division_name ?? "-"}</td>}
                    <td className="px-5 py-2 font-mono text-xs text-gray-500">{request.request_number}</td>
                    <td className="px-5 py-2 text-gray-500 text-xs">{request.request_context}</td>
                    <td className="px-5 py-2 text-gray-500 text-xs">{request.status}</td>
                    <td className="px-5 py-2 text-gray-500 text-xs">{request.submitted_at}</td>
                    <td className="px-5 py-2 text-left text-xs">{item.quantity_requested}</td>
                  </tr>
                ))) }
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {groups.length === 0 && <p className="text-sm text-gray-400 text-center py-8">{t(lang, "No requests in this period.", "මෙම කාලය තුළ ඉල්ලීම් නොමැත.")}</p>}
    </div>
  );
}
