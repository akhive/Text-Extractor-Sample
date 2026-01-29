import { useState } from "react";
import { Trash2, Check, X } from "lucide-react";
import { InvoiceData } from "@/types/invoice";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";

interface InvoiceTableProps {
  invoices: InvoiceData[];
  onDelete: (id: string) => void;
  onUpdate: (id: string, updates: Partial<InvoiceData>) => void;
}

type EditableField = keyof Omit<InvoiceData, "id">;

interface EditingState {
  id: string;
  field: EditableField;
  value: string;
}

export const InvoiceTable = ({ invoices, onDelete, onUpdate }: InvoiceTableProps) => {
  const [editing, setEditing] = useState<EditingState | null>(null);

  const formatAmount = (amount: number | null) => {
    if (amount === null) return "-";
    return amount.toLocaleString("en-AE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const startEditing = (id: string, field: EditableField, currentValue: string | number | null) => {
    setEditing({
      id,
      field,
      value: currentValue?.toString() || "",
    });
  };

  const saveEdit = () => {
    if (!editing) return;

    const { id, field, value } = editing;
    let parsedValue: string | number | null = value.trim() || null;

    // Parse numeric fields
    if (["amountBeforeVat", "vatAmount", "totalAmount"].includes(field)) {
      parsedValue = value ? parseFloat(value) || null : null;
    }

    onUpdate(id, { [field]: parsedValue });
    setEditing(null);
  };

  const cancelEdit = () => {
    setEditing(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      saveEdit();
    } else if (e.key === "Escape") {
      cancelEdit();
    }
  };

  const renderEditableCell = (
    invoice: InvoiceData,
    field: EditableField,
    displayValue: string,
    className: string = ""
  ) => {
    const isEditing = editing?.id === invoice.id && editing?.field === field;

    if (isEditing) {
      return (
        <div className="flex items-center gap-1">
          <Input
            value={editing.value}
            onChange={(e) => setEditing({ ...editing, value: e.target.value })}
            onKeyDown={handleKeyDown}
            className="h-7 text-sm px-2 py-1"
            autoFocus
          />
          <button
            onClick={saveEdit}
            className="p-1 rounded hover:bg-primary/20 text-primary"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={cancelEdit}
            className="p-1 rounded hover:bg-destructive/20 text-destructive"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      );
    }

    return (
      <span
        onClick={() => startEditing(invoice.id, field, invoice[field])}
        className={`cursor-pointer hover:bg-muted/50 px-1 py-0.5 rounded transition-colors ${className}`}
        title="Click to edit"
      >
        {displayValue}
      </span>
    );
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
                <TableCell className="text-sm max-w-32">
                  {renderEditableCell(invoice, "companyName", invoice.companyName || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm">
                  {renderEditableCell(invoice, "date", invoice.date || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm">
                  {renderEditableCell(invoice, "trnNumber", invoice.trnNumber || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm">
                  {renderEditableCell(invoice, "invoiceNumber", invoice.invoiceNumber || "-")}
                </TableCell>
                <TableCell className="text-sm max-w-40">
                  {renderEditableCell(invoice, "description", invoice.description || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm text-right">
                  {renderEditableCell(invoice, "amountBeforeVat", formatAmount(invoice.amountBeforeVat))}
                </TableCell>
                <TableCell className="mono-text text-sm text-right">
                  {renderEditableCell(invoice, "vatAmount", formatAmount(invoice.vatAmount))}
                </TableCell>
                <TableCell className="mono-text text-sm text-right font-medium text-primary">
                  {renderEditableCell(invoice, "totalAmount", formatAmount(invoice.totalAmount))}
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
