export interface InvoiceData {
  id: string;
  companyName: string | null;
  date: string | null;
  trnNumber: string | null;
  invoiceNumber: string | null;
  description: string | null;
  amountBeforeVat: number | null;
  vatAmount: number | null;
  totalAmount: number | null;
}
