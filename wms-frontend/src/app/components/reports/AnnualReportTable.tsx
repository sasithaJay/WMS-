import type { Lang } from "../../types";
import type { AnnualReportRow } from "../../types/reports";
import { MonthlyReportTable } from "./MonthlyReportTable";

export function AnnualReportTable({
  lang,
  rows,
  year,
  divisionLabel,
  details,
  showTransactionDetails,
}: {
  lang: Lang;
  rows: AnnualReportRow[];
  year: number;
  divisionLabel: string;
  details?: "both" | "received" | "issued";
  showTransactionDetails?: boolean;
}) {
  return (
    <MonthlyReportTable
      lang={lang}
      rows={rows}
      month={1}
      year={year}
      divisionLabel={divisionLabel}
      title="Annual Inventory Transactions"
      periodLabel={String(year)}
      details={details}
      showTransactionDetails={showTransactionDetails}
      emptyDescription="No inventory transactions match the selected year and division."
    />
  );
}
