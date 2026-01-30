import ExcelJS from "exceljs";
import { InvoiceData } from "@/types/invoice";

export const exportToExcel = async (invoices: InvoiceData[], filename: string = "invoices") => {
  // Create workbook and worksheet
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Invoices");

  // Define columns
  worksheet.columns = [
    { header: "S.No", key: "sno", width: 6 },
    { header: "Company Name", key: "companyName", width: 25 },
    { header: "Date", key: "date", width: 12 },
    { header: "TRN Number", key: "trnNumber", width: 18 },
    { header: "Invoice Number", key: "invoiceNumber", width: 15 },
    { header: "Description", key: "description", width: 35 },
    { header: "Amount Before VAT", key: "amountBeforeVat", width: 18 },
    { header: "VAT Amount", key: "vatAmount", width: 12 },
    { header: "Total Amount", key: "totalAmount", width: 15 },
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
      sno: index + 1,
      companyName: invoice.companyName || "",
      date: invoice.date || "",
      trnNumber: invoice.trnNumber || "",
      invoiceNumber: invoice.invoiceNumber || "",
      description: invoice.description || "",
      amountBeforeVat: invoice.amountBeforeVat || 0,
      vatAmount: invoice.vatAmount || 0,
      totalAmount: invoice.totalAmount || 0,
    });
  });

  // Add totals row
  const totalsRow = worksheet.addRow({
    sno: "",
    companyName: "",
    date: "",
    trnNumber: "",
    invoiceNumber: "",
    description: "TOTAL",
    amountBeforeVat: invoices.reduce((sum, inv) => sum + (inv.amountBeforeVat || 0), 0),
    vatAmount: invoices.reduce((sum, inv) => sum + (inv.vatAmount || 0), 0),
    totalAmount: invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0),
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
