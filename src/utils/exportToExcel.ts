import ExcelJS from "exceljs";
import { InvoiceData } from "@/types/invoice";

const formatDateToDDMMYYYY = (dateStr: string | null): string => {
  if (!dateStr) return "";
  
  const cleaned = dateStr.trim();
  
  // Try various date patterns and normalize to DD/MM/YYYY
  
  // Pattern: DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  let match = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    return `${day}/${month}/${match[3]}`;
  }
  
  // Pattern: DD/MM/YY or DD-MM-YY or DD.MM.YY
  match = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{2})$/);
  if (match) {
    const day = match[1].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    const year = parseInt(match[3]) > 50 ? `19${match[3]}` : `20${match[3]}`;
    return `${day}/${month}/${year}`;
  }
  
  // Pattern: YYYY/MM/DD or YYYY-MM-DD or YYYY.MM.DD
  match = cleaned.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})$/);
  if (match) {
    const day = match[3].padStart(2, "0");
    const month = match[2].padStart(2, "0");
    return `${day}/${month}/${match[1]}`;
  }
  
  // Pattern: MM/DD/YYYY (US format) - less common, try last
  match = cleaned.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (match && parseInt(match[1]) > 12) {
    // If first number > 12, it's likely DD/MM format (already handled above)
    // This branch handles ambiguous cases where month > 12 means it's actually day
  }
  
  // Fallback: try native Date parsing
  const date = new Date(cleaned);
  if (!isNaN(date.getTime())) {
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = date.getFullYear();
    return `${day}/${month}/${year}`;
  }
  
  // If all parsing fails, return original string
  return dateStr;
};

export const exportToExcel = async (invoices: InvoiceData[], filename: string = "invoices") => {
  // Create workbook and worksheet
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Invoices");

  // Define columns
  worksheet.columns = [
    { header: "NO.", key: "no", width: 6 },
    { header: "NAME", key: "companyName", width: 25 },
    { header: "DATE", key: "date", width: 12 },
    { header: "INV. NO.", key: "invoiceNumber", width: 15 },
    { header: "AMOUNT DHS.", key: "amountBeforeVat", width: 15 },
    { header: "VAT 5%", key: "vatAmount", width: 12 },
    { header: "TOTAL AMT DHS.", key: "totalAmount", width: 15 },
    { header: "PURPOSE", key: "description", width: 35 },
    { header: "TRN", key: "trnNumber", width: 20 },
    { header: "CALC. VAT", key: "calculatedVat", width: 12 },
    { header: "VARIATION", key: "variation", width: 12 },
  ];

  // Style header row
  worksheet.getRow(1).font = { bold: true };
  worksheet.getRow(1).fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFE0E0E0" },
  };

  // Add invoice data rows
  invoices.forEach((invoice, index) => {
    const calcVat = invoice.totalAmount !== null && invoice.totalAmount > 0
      ? Math.floor((invoice.totalAmount * 5 / 105) * 100) / 100
      : 0;
    const variation = invoice.totalAmount !== null && invoice.totalAmount > 0 && invoice.vatAmount !== null
      ? Math.round((calcVat - invoice.vatAmount) * 100) / 100
      : 0;
    worksheet.addRow({
      no: index + 1,
      companyName: (invoice.companyName || "").toUpperCase(),
      date: formatDateToDDMMYYYY(invoice.date),
      invoiceNumber: (invoice.invoiceNumber || "").toUpperCase(),
      amountBeforeVat: invoice.amountBeforeVat || 0,
      vatAmount: invoice.vatAmount || 0,
      totalAmount: invoice.totalAmount || 0,
      description: (invoice.description || "").toUpperCase(),
      trnNumber: (invoice.trnNumber || "").toUpperCase(),
      calculatedVat: calcVat,
      variation: variation,
    });
  });

  // Apply number format with commas to amount columns
  const numFmt = '#,##0.00';
  const numericColumns = ['amountBeforeVat', 'vatAmount', 'totalAmount', 'calculatedVat', 'variation'];
  worksheet.columns.forEach((col) => {
    if (numericColumns.includes(col.key as string)) {
      col.numFmt = numFmt;
    }
  });

  // Add totals row
  const totalCalcVat = invoices.reduce((sum, inv) => sum + (inv.totalAmount !== null && inv.totalAmount > 0 ? Math.floor((inv.totalAmount * 5 / 105) * 100) / 100 : 0), 0);
  const totalVariation = invoices.reduce((sum, inv) => {
    if (inv.totalAmount === null || inv.totalAmount <= 0 || inv.vatAmount === null) return sum;
    const cv = Math.floor((inv.totalAmount * 5 / 105) * 100) / 100;
    return sum + (cv - inv.vatAmount);
  }, 0);
  const totalsRow = worksheet.addRow({
    no: "",
    companyName: "",
    date: "",
    invoiceNumber: "TOTAL",
    amountBeforeVat: invoices.reduce((sum, inv) => sum + (inv.amountBeforeVat || 0), 0),
    vatAmount: invoices.reduce((sum, inv) => sum + (inv.vatAmount || 0), 0),
    totalAmount: invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0),
    description: "",
    trnNumber: "",
    calculatedVat: totalCalcVat,
    variation: Math.round(totalVariation * 100) / 100,
  });

  // Style totals row
  totalsRow.font = { bold: true };
  totalsRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FFF0F0F0" },
  };

  // Generate filename with date
  const date = new Date().toISOString().split("T")[0];
  const fullFilename = `${filename}_${date}.xlsx`;

  // Generate buffer and trigger download
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { 
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" 
  });
  
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fullFilename;
  link.click();
  window.URL.revokeObjectURL(url);
};
