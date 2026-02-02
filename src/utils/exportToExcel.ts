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
    { header: "No.", key: "no", width: 6 },
    { header: "Name", key: "companyName", width: 25 },
    { header: "Date", key: "date", width: 12 },
    { header: "Inv. No.", key: "invoiceNumber", width: 15 },
    { header: "Amount Dhs.", key: "amountBeforeVat", width: 15 },
    { header: "Vat 5%", key: "vatAmount", width: 12 },
    { header: "Total Amt Dhs.", key: "totalAmount", width: 15 },
    { header: "Purpose", key: "description", width: 35 },
    { header: "TRN", key: "trnNumber", width: 20 },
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
    worksheet.addRow({
      no: index + 1,
      companyName: invoice.companyName || "",
      date: formatDateToDDMMYYYY(invoice.date),
      invoiceNumber: invoice.invoiceNumber || "",
      amountBeforeVat: invoice.amountBeforeVat || 0,
      vatAmount: invoice.vatAmount || 0,
      totalAmount: invoice.totalAmount || 0,
      description: invoice.description || "",
      trnNumber: invoice.trnNumber || "",
    });
  });

  // Add totals row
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
