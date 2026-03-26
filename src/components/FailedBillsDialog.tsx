import { useState } from "react";
import { AlertTriangle, RotateCcw, X, Eye } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

export interface FailedBill {
  imageBase64: string;
  index: number; // original batch index (1-based)
  error?: string;
}

interface FailedBillsDialogProps {
  failedBills: FailedBill[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: (bills: FailedBill[]) => void;
  isRetrying: boolean;
}

export const FailedBillsDialog = ({
  failedBills,
  open,
  onOpenChange,
  onRetry,
  isRetrying,
}: FailedBillsDialogProps) => {
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const toggleSelect = (i: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  const toggleAll = () => {
    if (selected.size === failedBills.length) {
      setSelected(new Set());
    } else {
      setSelected(new Set(failedBills.map((_, i) => i)));
    }
  };

  const handleRetrySelected = () => {
    const billsToRetry = failedBills.filter((_, i) => selected.has(i));
    if (billsToRetry.length > 0) {
      onRetry(billsToRetry);
      setSelected(new Set());
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="w-5 h-5" />
              Failed Extractions ({failedBills.length})
            </DialogTitle>
            <DialogDescription>
              Select bills to retry, or retry all at once.
            </DialogDescription>
          </DialogHeader>

          <div className="flex items-center gap-2 mt-2">
            <Button variant="outline" size="sm" onClick={toggleAll} disabled={isRetrying}>
              {selected.size === failedBills.length ? "Deselect All" : "Select All"}
            </Button>
            {selected.size > 0 && (
              <span className="text-sm text-muted-foreground">{selected.size} selected</span>
            )}
          </div>

          <div className="space-y-3 mt-3">
            {failedBills.map((bill, i) => (
              <div
                key={i}
                onClick={() => !isRetrying && toggleSelect(i)}
                className={`flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                  selected.has(i)
                    ? "border-primary bg-primary/5"
                    : "border-border bg-muted/20 hover:bg-muted/40"
                }`}
              >
                <input
                  type="checkbox"
                  checked={selected.has(i)}
                  onChange={() => toggleSelect(i)}
                  disabled={isRetrying}
                  className="w-4 h-4 rounded accent-primary shrink-0"
                />
                <img
                  src={bill.imageBase64}
                  alt={`Failed bill #${bill.index}`}
                  className="w-14 h-14 object-cover rounded-md border border-border"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground">
                    Bill #{bill.index}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {bill.error || "Extraction failed"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => { e.stopPropagation(); setPreviewImage(bill.imageBase64); }}
                  title="Preview"
                >
                  <Eye className="w-4 h-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 mt-4">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
            <Button
              onClick={handleRetrySelected}
              disabled={isRetrying || selected.size === 0}
              className="flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${isRetrying ? "animate-spin" : ""}`} />
              {isRetrying ? "Retrying..." : `Retry Selected (${selected.size})`}
            </Button>
            <Button
              onClick={() => { onRetry(failedBills); setSelected(new Set()); }}
              disabled={isRetrying}
              variant="secondary"
              className="flex items-center gap-2"
            >
              <RotateCcw className={`w-4 h-4 ${isRetrying ? "animate-spin" : ""}`} />
              {isRetrying ? "Retrying..." : `Retry All (${failedBills.length})`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Image preview dialog */}
      <Dialog open={!!previewImage} onOpenChange={() => setPreviewImage(null)}>
        <DialogContent className="max-w-3xl p-2">
          <DialogHeader className="sr-only">
            <DialogTitle>Bill Preview</DialogTitle>
            <DialogDescription>Preview of the failed bill image</DialogDescription>
          </DialogHeader>
          {previewImage && (
            <img
              src={previewImage}
              alt="Bill preview"
              className="w-full h-auto max-h-[80vh] object-contain rounded"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
