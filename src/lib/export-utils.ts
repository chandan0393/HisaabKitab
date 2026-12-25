import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, formatShortDate, makeId } from "@/lib/format";
import { computeDedupeHash, detectPaymentMethod, suggestCategory } from "@/lib/transaction-parser";
import type { ExpenseCategory, IncomeSource, Transaction } from "@/types/finance";

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportTransactionsCSV(transactions: Transaction[], filename = "hisaabkitab-transactions.csv") {
  const headers = [
    "Date",
    "Type",
    "Amount",
    "Category",
    "Merchant",
    "Description",
    "Payment Method",
    "Source",
    "Status",
    "Reimbursable",
    "Tags",
    "Reference",
    "Notes",
  ];
  const escapeCell = (v: unknown) => {
    const s = String(v ?? "");
    return `"${s.replace(/"/g, '""')}"`;
  };
  const rows = transactions.map((t) =>
    [
      t.date.slice(0, 10),
      t.type,
      t.amount.toFixed(2),
      t.category,
      t.merchant,
      t.description,
      t.paymentMethod,
      t.source,
      t.status,
      t.isReimbursable ? (t.reimbursed ? "Reimbursed" : "Yes") : "No",
      t.tags.join("; "),
      t.externalRef || "",
      t.notes || "",
    ]
      .map(escapeCell)
      .join(",")
  );
  const csv = [headers.join(","), ...rows].join("\r\n");
  triggerDownload(new Blob([csv], { type: "text/csv;charset=utf-8;" }), filename);
}

export function exportTransactionsExcel(
  transactions: Transaction[],
  summaryRows: { Metric: string; Value: string }[] = [],
  filename = "hisaabkitab-report.xlsx"
) {
  const wb = XLSX.utils.book_new();
  const txRows = transactions.map((t) => ({
    Date: t.date.slice(0, 10),
    Type: t.type,
    Amount: t.amount,
    Category: t.category,
    Merchant: t.merchant,
    Description: t.description,
    "Payment Method": t.paymentMethod,
    Source: t.source,
    Status: t.status,
    Reimbursable: t.isReimbursable ? (t.reimbursed ? "Reimbursed" : "Pending") : "No",
    Tags: t.tags.join(", "),
    "UPI / Ref": t.externalRef || "",
    Notes: t.notes || "",
  }));

  const wsTx = XLSX.utils.json_to_sheet(txRows);
  XLSX.utils.book_append_sheet(wb, wsTx, "Transactions");

  if (summaryRows.length > 0) {
    const wsSum = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, wsSum, "Summary");
  }

  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  triggerDownload(
    new Blob([out], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    filename
  );
}

export function exportFinancialPDF(params: {
  title: string;
  currency: string;
  summary: { label: string; value: string }[];
  transactions: Transaction[];
  filename?: string;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  doc.setFillColor(79, 70, 229);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 72, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(20);
  doc.setFont("helvetica", "bold");
  doc.text("HisaabKitab", 40, 34);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text(`${params.title}  •  Generated ${new Date().toLocaleDateString("en-IN")}`, 40, 54);

  let y = 96;
  if (params.summary.length > 0) {
    autoTable(doc, {
      startY: y,
      head: [["Financial Metric", "Value"]],
      body: params.summary.map((s) => [s.label, s.value]),
      theme: "grid",
      headStyles: { fillColor: [99, 102, 241] },
      margin: { left: 40, right: 40 },
      styles: { fontSize: 9.5, cellPadding: 6 },
    });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    y = ((doc as any).lastAutoTable?.finalY || 200) + 24;
  }

  doc.setTextColor(30, 41, 59);
  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.text(`Transactions (${params.transactions.length})`, 40, y);

  autoTable(doc, {
    startY: y + 10,
    head: [["Date", "Type", "Merchant", "Category", "Method", "Amount"]],
    body: params.transactions.slice(0, 120).map((t) => [
      formatShortDate(t.date),
      t.type.toUpperCase(),
      t.merchant || t.description || "-",
      t.category,
      t.paymentMethod,
      formatCurrency(t.type === "expense" ? -t.amount : t.amount, params.currency, {
        decimals: 0,
      }).replace("₹", "Rs. "),
    ]),
    theme: "striped",
    headStyles: { fillColor: [15, 23, 42] },
    margin: { left: 40, right: 40 },
    styles: { fontSize: 8.5, cellPadding: 5 },
  });

  doc.save(params.filename || "hisaabkitab-financial-report.pdf");
}

/**
 * Import CSV / Excel (.xlsx / .xls) bank statements.
 * Auto-detects common Indian & global column names (Date, Narration, Description,
 * Debit/Withdrawal, Credit/Deposit, Amount, Ref/UTR, Category).
 */
export async function parseStatementFile(
  file: File,
  existingHistory: Transaction[] = [],
  defaultAccountId: string | null = null
): Promise<Transaction[]> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "" });
  const results: Transaction[] = [];

  const getField = (row: Record<string, unknown>, candidates: string[]): unknown => {
    const entries = Object.entries(row);
    for (const c of candidates) {
      const found = entries.find(([k]) => k.toLowerCase().replace(/[^a-z0-9]/g, "").includes(c));
      if (found && String(found[1]).trim() !== "") return found[1];
    }
    return "";
  };

  const toNum = (v: unknown): number => {
    if (typeof v === "number") return v;
    const cleaned = String(v ?? "").replace(/[^0-9.-]/g, "");
    const n = parseFloat(cleaned);
    return Number.isFinite(n) ? n : 0;
  };

  for (const row of rows) {
    const rawDate = getField(row, ["txndate", "transactiondate", "valuedate", "date"]);
    const rawDesc = String(
      getField(row, ["narration", "description", "particulars", "merchant", "remarks", "details"])
    ).trim();
    const rawRef = String(getField(row, ["chqrefno", "refno", "utr", "reference", "txnid"])).trim();
    const rawCat = String(getField(row, ["category"])).trim();
    const rawDebit = toNum(getField(row, ["withdrawal", "debit", "dramount", "paid"]));
    const rawCredit = toNum(getField(row, ["deposit", "credit", "cramount", "received"]));
    const rawAmount = toNum(getField(row, ["amount"]));
    const rawType = String(getField(row, ["type", "drcr"])).toLowerCase();

    let amount = 0;
    let type: "expense" | "income" = "expense";
    if (rawDebit > 0) {
      amount = Math.abs(rawDebit);
      type = "expense";
    } else if (rawCredit > 0) {
      amount = Math.abs(rawCredit);
      type = "income";
    } else if (rawAmount !== 0) {
      amount = Math.abs(rawAmount);
      type =
        rawAmount > 0 && (rawType.includes("cr") || rawType.includes("income") || rawType.includes("deposit"))
          ? "income"
          : rawAmount < 0 || rawType.includes("dr") || rawType.includes("expense")
          ? "expense"
          : "expense";
    }

    if (!amount || amount <= 0) continue;

    let dateIso = new Date().toISOString();
    if (rawDate instanceof Date && !Number.isNaN(rawDate.getTime())) {
      dateIso = rawDate.toISOString();
    } else if (rawDate) {
      const parsed = new Date(String(rawDate));
      if (!Number.isNaN(parsed.getTime())) dateIso = parsed.toISOString();
    }

    const merchant = rawDesc
      .replace(/^UPI[-/\s]*/i, "")
      .split(/[/-]/)[0]
      .trim()
      .slice(0, 42) || "Imported Entry";

    const paymentMethod = detectPaymentMethod(rawDesc);
    const suggested = suggestCategory(merchant, rawDesc, type, existingHistory);
    const nowIso = new Date().toISOString();

    results.push({
      id: makeId("tx"),
      accountId: defaultAccountId,
      type,
      amount,
      category: (rawCat || suggested) as ExpenseCategory | IncomeSource,
      merchant,
      description: rawDesc || merchant,
      notes: "",
      paymentMethod,
      tags: ["imported"],
      date: dateIso,
      source: "imported",
      status: "confirmed",
      isReimbursable: false,
      reimbursed: false,
      isRecurring: false,
      externalRef: rawRef || undefined,
      dedupeHash: computeDedupeHash(amount, type, merchant, dateIso, rawRef || undefined),
      rawPreview: rawDesc.slice(0, 200),
      suggestedCategory: suggested,
      isSample: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    });
  }

  return results;
}
