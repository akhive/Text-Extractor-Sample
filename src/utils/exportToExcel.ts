import * as XLSX from "xlsx";
import { InvoiceData } from "@/types/invoice";

export const exportToExcel = (invoices: InvoiceData[], filename: string = "invoices") => {
  // Prepare data for Excel
  const excelData = invoices.map((invoice, index) => ({
    "S.No": index + 1,
    "Company Name": invoice.companyName || "",
    "Date": invoice.date || "",
    "TRN Number": invoice.trnNumber || "",
    "Invoice Number": invoice.invoiceNumber || "",
    "Description": invoice.description || "",
    "Amount Before VAT": invoice.amountBeforeVat || 0,
    "VAT Amount": invoice.vatAmount || 0,
    "Total Amount": invoice.totalAmount || 0,
  }));

  // Add totals row
  const totalsRow = {
    "S.No": "" as string | number,
    "Company Name": "",
    "Date": "",
    "TRN Number": "",
    "Invoice Number": "",
    "Description": "TOTAL",
    "Amount Before VAT": invoices.reduce((sum, inv) => sum + (inv.amountBeforeVat || 0), 0),
    "VAT Amount": invoices.reduce((sum, inv) => sum + (inv.vatAmount || 0), 0),
    "Total Amount": invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0),
  };

  const allData: Array<typeof totalsRow> = [...excelData, totalsRow];

  // Create worksheet
  const ws = XLSX.utils.json_to_sheet(allData);

  // Set column widths
  ws["!cols"] = [
    { wch: 6 },  // S.No
    { wch: 25 }, // Company Name
    { wch: 12 }, // Date
    { wch: 18 }, // TRN Number
    { wch: 15 }, // Invoice Number
    { wch: 35 }, // Description
    { wch: 18 }, // Amount Before VAT
    { wch: 12 }, // VAT Amount
    { wch: 15 }, // Total Amount
  ];

  // Create workbook
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Invoices");

  // Generate filename with date
  const date = new Date().toISOString().split("T")[0];
  const fullFilename = `${filename}_${date}.xlsx`;

  // Download file
  XLSX.writeFile(wb, fullFilename);
};
