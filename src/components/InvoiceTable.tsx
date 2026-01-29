import { Trash2 } from "lucide-react";
import { InvoiceData } from "@/types/invoice";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface InvoiceTableProps {
  invoices: InvoiceData[];
  onDelete: (id: string) => void;
}

export const InvoiceTable = ({ invoices, onDelete }: InvoiceTableProps) => {
  const formatAmount = (amount: number | null) => {
    if (amount === null) return "-";
    return amount.toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  return (
    <div className="glass-card rounded-xl overflow-hidden animate-fade-in">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="text-muted-foreground font-semibold">Company</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Date</TableHead>
              <TableHead className="text-muted-foreground font-semibold">TRN Number</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Invoice No.</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Description</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Before VAT</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">VAT</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Total</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice) => (
              <TableRow key={invoice.id} className="border-border hover:bg-muted/30">
                <TableCell className="text-sm max-w-32 truncate" title={invoice.companyName || ""}>
                  {invoice.companyName || "-"}
                </TableCell>
                <TableCell className="mono-text text-sm">{invoice.date || "-"}</TableCell>
                <TableCell className="mono-text text-sm">{invoice.trnNumber || "-"}</TableCell>
                <TableCell className="mono-text text-sm">{invoice.invoiceNumber || "-"}</TableCell>
                <TableCell className="text-sm max-w-40 truncate" title={invoice.description || ""}>
                  {invoice.description || "-"}
                </TableCell>
                <TableCell className="mono-text text-sm text-right">{formatAmount(invoice.amountBeforeVat)}</TableCell>
                <TableCell className="mono-text text-sm text-right">{formatAmount(invoice.vatAmount)}</TableCell>
                <TableCell className="mono-text text-sm text-right font-medium text-primary">
                  {formatAmount(invoice.totalAmount)}
                </TableCell>
                <TableCell>
                  <button
                    onClick={() => onDelete(invoice.id)}
                    className="p-1.5 rounded-md hover:bg-destructive/20 text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      
      {/* Totals row */}
      <div className="border-t border-border bg-muted/20 p-4">
        <div className="flex justify-end gap-8">
          <div className="text-right">
            <p className="text-xs text-muted-foreground mb-1">Total Before VAT</p>
            <p className="mono-text font-semibold">
              {formatAmount(invoices.reduce((sum, inv) => sum + (inv.amountBeforeVat || 0), 0))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground mb-1">Total VAT</p>
            <p className="mono-text font-semibold">
              {formatAmount(invoices.reduce((sum, inv) => sum + (inv.vatAmount || 0), 0))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground mb-1">Grand Total</p>
            <p className="mono-text font-semibold text-primary">
              {formatAmount(invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0))}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
