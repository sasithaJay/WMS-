

import api from "../api/axios";
import type {
  StockReportRow,
  IssueReportRow,
  ReceiptReportRow,
  MonthlyReportRow,
  AnnualReportRow,
  OfficerReportGroup,
  ReportFilters,
  MyRequestReportRow,
} from "../app/types/reports";

export interface MyRequestReportFilters {
  date_from?: string;
  date_to?: string;
  status?: string;
}

export async function getMyRequestReport(filters: MyRequestReportFilters = {}): Promise<{ data: MyRequestReportRow[] }> {
  const response = await api.get("/my-reports/requests", { params: filters });
  return response.data;
}

export function downloadMyRequestReportPdf(filters: MyRequestReportFilters = {}) {
  return downloadPdf("/my-reports/requests/pdf", filters, "my-request-report.pdf");
}

export function printMyRequestReportPdf(filters: MyRequestReportFilters = {}) {
  return printPdf("/my-reports/requests/pdf", filters);
}

async function downloadPdf(url: string, params: ReportFilters, filename: string): Promise<void> {
  const response = await api.get(url, { params, responseType: "blob" });
  const blob = new Blob([response.data], { type: "application/pdf" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function printPdf(url: string, params: ReportFilters): Promise<void> {
  const printWindow = window.open("", "_blank");
  if (!printWindow) throw new Error("The print window was blocked by the browser.");

  try {
    const response = await api.get(url, { params, responseType: "blob" });
    const blobUrl = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
    printWindow.document.write(`<!doctype html><html><head><title>Print report</title></head><body style="margin:0"><iframe src="${blobUrl}" style="border:0;width:100vw;height:100vh" onload="window.focus();window.print()"></iframe></body></html>`);
    printWindow.document.close();
    printWindow.addEventListener("beforeunload", () => URL.revokeObjectURL(blobUrl), { once: true });
  } catch (error) {
    printWindow.close();
    throw error;
  }
}

export async function getStockReport(filters: ReportFilters = {}): Promise<{ data: StockReportRow[] }> {
  const response = await api.get("/reports/stock", { params: filters });
  return response.data;
}
export function downloadStockReportPdf(filters: ReportFilters = {}) {
  return downloadPdf("/reports/stock/pdf", filters, "stock-report.pdf");
}
export function printStockReportPdf(filters: ReportFilters = {}) {
  return printPdf("/reports/stock/pdf", filters);
}

export async function getIssueReport(filters: ReportFilters = {}): Promise<{ data: IssueReportRow[] }> {
  const response = await api.get("/reports/issue", { params: filters });
  return response.data;
}
export function downloadIssueReportPdf(filters: ReportFilters = {}) {
  return downloadPdf("/reports/issue/pdf", filters, "issue-report.pdf");
}
export function printIssueReportPdf(filters: ReportFilters = {}) {
  return printPdf("/reports/issue/pdf", filters);
}

export async function getReceiptReport(filters: ReportFilters = {}): Promise<{ data: ReceiptReportRow[] }> {
  const response = await api.get("/reports/receipt", { params: filters });
  return response.data;
}
export function downloadReceiptReportPdf(filters: ReportFilters = {}) {
  return downloadPdf("/reports/receipt/pdf", filters, "receipt-report.pdf");
}
export function printReceiptReportPdf(filters: ReportFilters = {}) {
  return printPdf("/reports/receipt/pdf", filters);
}

export async function getMonthlyReport(filters: ReportFilters = {}): Promise<{ data: MonthlyReportRow[] }> {
  const response = await api.get("/reports/monthly", { params: filters });
  return response.data;
}
export function downloadMonthlyReportPdf(filters: ReportFilters = {}) {
  return downloadPdf("/reports/monthly/pdf", filters, "monthly-report.pdf");
}
export function printMonthlyReportPdf(filters: ReportFilters = {}) {
  return printPdf("/reports/monthly/pdf", filters);
}

export async function getAnnualReport(filters: ReportFilters = {}): Promise<{ data: AnnualReportRow[] }> {
  const response = await api.get("/reports/annual", { params: filters });
  return response.data;
}
export function downloadAnnualReportPdf(filters: ReportFilters = {}) {
  return downloadPdf("/reports/annual/pdf", filters, "annual-report.pdf");
}
export function printAnnualReportPdf(filters: ReportFilters = {}) {
  return printPdf("/reports/annual/pdf", filters);
}

export async function getOfficerRequestsReport(filters: ReportFilters = {}): Promise<{ data: OfficerReportGroup[] }> {
  const response = await api.get("/reports/officer-requests", { params: filters });
  return response.data;
}
export function downloadOfficerRequestsReportPdf(filters: ReportFilters = {}) {
  return downloadPdf("/reports/officer-requests/pdf", filters, "officer-requests-report.pdf");
}
export function printOfficerRequestsReportPdf(filters: ReportFilters = {}) {
  return printPdf("/reports/officer-requests/pdf", filters);
}
