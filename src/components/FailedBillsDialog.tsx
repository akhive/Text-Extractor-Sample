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
              The following bills could not be extracted. You can preview them or retry extraction.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 mt-4">
            {failedBills.map((bill, i) => (
              <div
                key={i}
                className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/20"
              >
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
                  onClick={() => setPreviewImage(bill.imageBase64)}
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
              onClick={() => onRetry(failedBills)}
              disabled={isRetrying}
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
