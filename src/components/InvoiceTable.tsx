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
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";

interface InvoiceTableProps {
  invoices: InvoiceData[];
  onDelete: (id: string) => void;
  onBulkDelete: (ids: string[]) => void;
  onUpdate: (id: string, updates: Partial<InvoiceData>) => void;
}

type EditableField = keyof Omit<InvoiceData, "id">;

interface EditingState {
  id: string;
  field: EditableField;
  value: string;
}

export const InvoiceTable = ({ invoices, onDelete, onBulkDelete, onUpdate }: InvoiceTableProps) => {
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const allSelected = invoices.length > 0 && selectedIds.size === invoices.length;
  const someSelected = selectedIds.size > 0 && selectedIds.size < invoices.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(invoices.map((inv) => inv.id)));
    }
  };

  const toggleSelect = (id: string) => {
    const newSelected = new Set(selectedIds);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedIds(newSelected);
  };

  const handleBulkDelete = () => {
    onBulkDelete(Array.from(selectedIds));
    setSelectedIds(new Set());
  };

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
      {/* Bulk actions bar */}
      {selectedIds.size > 0 && (
        <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-b border-border">
          <span className="text-sm text-muted-foreground">
            {selectedIds.size} invoice{selectedIds.size > 1 ? "s" : ""} selected
          </span>
          <Button
            variant="destructive"
            size="sm"
            onClick={handleBulkDelete}
            className="flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            Delete Selected
          </Button>
        </div>
      )}
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="border-border hover:bg-transparent">
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  ref={(el) => {
                    if (el) {
                      (el as HTMLButtonElement).dataset.state = someSelected ? "indeterminate" : allSelected ? "checked" : "unchecked";
                    }
                  }}
                  onCheckedChange={toggleSelectAll}
                  aria-label="Select all"
                />
              </TableHead>
              <TableHead className="text-muted-foreground font-semibold w-14">No.</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Name</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Date</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Inv. No.</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Amount Dhs.</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Vat 5%</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Total Amt Dhs.</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Calc. VAT</TableHead>
              <TableHead className="text-muted-foreground font-semibold text-right">Variation</TableHead>
              <TableHead className="text-muted-foreground font-semibold">Purpose</TableHead>
              <TableHead className="text-muted-foreground font-semibold">TRN</TableHead>
              <TableHead className="w-12"></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {invoices.map((invoice, index) => (
              <TableRow key={invoice.id} className="border-border hover:bg-muted/30">
                <TableCell>
                  <Checkbox
                    checked={selectedIds.has(invoice.id)}
                    onCheckedChange={() => toggleSelect(invoice.id)}
                    aria-label={`Select invoice ${index + 1}`}
                  />
                </TableCell>
                <TableCell className="mono-text text-sm font-medium">
                  {index + 1}
                </TableCell>
                <TableCell className="text-sm max-w-32">
                  {renderEditableCell(invoice, "companyName", invoice.companyName || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm">
                  {renderEditableCell(invoice, "date", invoice.date || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm">
                  {renderEditableCell(invoice, "invoiceNumber", invoice.invoiceNumber || "-")}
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
                <TableCell className="mono-text text-sm text-right">
                  {formatAmount(invoice.totalAmount !== null && invoice.totalAmount > 0 ? Math.floor((invoice.totalAmount * 5 / 105) * 100) / 100 : null)}
                </TableCell>
                <TableCell className="mono-text text-sm text-right">
                  {(() => {
                    if (invoice.totalAmount === null || invoice.totalAmount <= 0 || invoice.vatAmount === null) return "-";
                    const calcVat = Math.floor((invoice.totalAmount * 5 / 105) * 100) / 100;
                    const variation = Math.round((calcVat - invoice.vatAmount) * 100) / 100;
                    return <span className={variation !== 0 ? "text-destructive font-medium" : "text-muted-foreground"}>{variation >= 0 ? "" : ""}{formatAmount(variation)}</span>;
                  })()}
                </TableCell>
                <TableCell className="text-sm max-w-40">
                  {renderEditableCell(invoice, "description", invoice.description || "-")}
                </TableCell>
                <TableCell className="mono-text text-sm">
                  {renderEditableCell(invoice, "trnNumber", invoice.trnNumber || "-")}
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
            <p className="text-xs text-muted-foreground mb-1">Total Amount Dhs.</p>
            <p className="mono-text font-semibold">
              {formatAmount(invoices.reduce((sum, inv) => sum + (inv.amountBeforeVat || 0), 0))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground mb-1">Total Vat 5%</p>
            <p className="mono-text font-semibold">
              {formatAmount(invoices.reduce((sum, inv) => sum + (inv.vatAmount || 0), 0))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground mb-1">Total Calc. VAT</p>
            <p className="mono-text font-semibold">
              {formatAmount(invoices.reduce((sum, inv) => sum + (inv.totalAmount !== null && inv.totalAmount > 0 ? Math.floor((inv.totalAmount * 5 / 105) * 100) / 100 : 0), 0))}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground mb-1">Total Variation</p>
            <p className="mono-text font-semibold">
              {(() => {
                const totalVariation = invoices.reduce((sum, inv) => {
                  if (inv.totalAmount === null || inv.totalAmount <= 0 || inv.vatAmount === null) return sum;
                  const calcVat = Math.floor((inv.totalAmount * 5 / 105) * 100) / 100;
                  return sum + (calcVat - inv.vatAmount);
                }, 0);
                return <span className={Math.abs(totalVariation) > 0.001 ? "text-destructive" : ""}>{formatAmount(Math.round(totalVariation * 100) / 100)}</span>;
              })()}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
