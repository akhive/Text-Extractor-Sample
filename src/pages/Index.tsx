import { useState } from "react";
import { Loader2, Sparkles, ScanText, FileSpreadsheet, Plus, AlertTriangle } from "lucide-react";
import { ImageUploader } from "@/components/ImageUploader";
import { InvoiceTable } from "@/components/InvoiceTable";
import { FailedBillsDialog, FailedBill } from "@/components/FailedBillsDialog";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { InvoiceData } from "@/types/invoice";
import { exportToExcel } from "@/utils/exportToExcel";
import { Button } from "@/components/ui/button";

const Index = () => {
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState({ current: 0, total: 0 });
  const [failedBills, setFailedBills] = useState<FailedBill[]>([]);
  const [showFailedDialog, setShowFailedDialog] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);

  const handleImagesSelect = (newImages: string[]) => {
    setSelectedImages((prev) => [...prev, ...newImages]);
  };

  const handleClear = () => {
    setSelectedImages([]);
  };

  const handleRemoveImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const extractSingleInvoice = async (imageBase64: string, retries = 3): Promise<InvoiceData | null> => {
    for (let attempt = 0; attempt < retries; attempt++) {
      try {
        const { data, error } = await supabase.functions.invoke("extract-text", {
          body: { imageBase64 },
        });

        // supabase.functions.invoke returns error for non-2xx responses
        if (error) {
          const errorMsg = error?.message || String(error);
          const isRateLimit = errorMsg.includes("429") || errorMsg.toLowerCase().includes("rate limit");
          if (isRateLimit && attempt < retries - 1) {
            const delay = Math.pow(2, attempt + 2) * 2000; // 8s, 16s, 32s
            console.log(`Rate limited (error), retrying in ${delay / 1000}s (attempt ${attempt + 1}/${retries})`);
            toast.info(`Rate limited, retrying in ${Math.round(delay / 1000)}s...`);
            await new Promise((r) => setTimeout(r, delay));
            continue;
          }
          throw error;
        }

        // Check for rate limit in successful response body
        if (data?.error && typeof data.error === "string" && data.error.toLowerCase().includes("rate limit")) {
          if (attempt < retries - 1) {
            const delay = Math.pow(2, attempt + 2) * 2000;
            console.log(`Rate limited (data), retrying in ${delay / 1000}s (attempt ${attempt + 1}/${retries})`);
            toast.info(`Rate limited, retrying in ${Math.round(delay / 1000)}s...`);
            await new Promise((r) => setTimeout(r, delay));
            continue;
          }
          toast.error("Rate limit exceeded. Please wait a moment and try again.");
          return null;
        }

        if (data?.error) {
          toast.error(data.error);
          return null;
        }

        return {
          id: crypto.randomUUID(),
          ...data.invoiceData,
        };
      } catch (error) {
        console.error("Extraction error:", error);
        if (attempt === retries - 1) return null;
        // Wait before retry on unexpected errors too
        await new Promise((r) => setTimeout(r, 3000));
      }
    }
    toast.error("Failed after multiple retries. Please try again later.");
    return null;
  };

  const handleExtract = async () => {
    if (selectedImages.length === 0) return;

    setIsExtracting(true);
    setExtractionProgress({ current: 0, total: selectedImages.length });
    
    const extractedInvoices: InvoiceData[] = [];
    const newFailedBills: FailedBill[] = [];
    
    for (let i = 0; i < selectedImages.length; i++) {
      setExtractionProgress({ current: i + 1, total: selectedImages.length });
      const invoice = await extractSingleInvoice(selectedImages[i]);
      if (invoice) {
        extractedInvoices.push(invoice);
      } else {
        newFailedBills.push({
          imageBase64: selectedImages[i],
          index: i + 1,
          error: "Extraction failed or rate limited",
        });
      }
      // 5-second delay between requests to avoid AI gateway rate limiting
      if (i < selectedImages.length - 1) {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }

    if (extractedInvoices.length > 0) {
      setInvoices((prev) => [...prev, ...extractedInvoices]);
      toast.success(`Successfully extracted ${extractedInvoices.length} invoice${extractedInvoices.length > 1 ? "s" : ""}!`);
    }

    if (newFailedBills.length > 0) {
      setFailedBills((prev) => [...prev, ...newFailedBills]);
      toast.error(`${newFailedBills.length} bill${newFailedBills.length > 1 ? "s" : ""} failed to extract.`);
      setShowFailedDialog(true);
    } else if (extractedInvoices.length === 0) {
      toast.error("Failed to extract any invoice data.");
    }

    setSelectedImages([]);
    setIsExtracting(false);
    setExtractionProgress({ current: 0, total: 0 });
  };

  const handleRetryFailed = async (bills: FailedBill[]) => {
    setIsRetrying(true);
    const extractedInvoices: InvoiceData[] = [];
    const stillFailed: FailedBill[] = [];

    for (let i = 0; i < bills.length; i++) {
      const invoice = await extractSingleInvoice(bills[i].imageBase64);
      if (invoice) {
        extractedInvoices.push(invoice);
      } else {
        stillFailed.push(bills[i]);
      }
      if (i < bills.length - 1) {
        await new Promise((r) => setTimeout(r, 5000));
      }
    }

    if (extractedInvoices.length > 0) {
      setInvoices((prev) => [...prev, ...extractedInvoices]);
      toast.success(`Retry: extracted ${extractedInvoices.length} invoice${extractedInvoices.length > 1 ? "s" : ""}!`);
    }

    setFailedBills(stillFailed);
    setIsRetrying(false);

    if (stillFailed.length === 0) {
      setShowFailedDialog(false);
      toast.success("All failed bills recovered!");
    } else {
      toast.error(`${stillFailed.length} bill${stillFailed.length > 1 ? "s" : ""} still failed.`);
    }
  };

  const handleDeleteInvoice = (id: string) => {
    setInvoices((prev) => prev.filter((inv) => inv.id !== id));
    toast.success("Invoice removed");
  };

  const handleBulkDeleteInvoices = (ids: string[]) => {
    setInvoices((prev) => prev.filter((inv) => !ids.includes(inv.id)));
    toast.success(`${ids.length} invoice${ids.length > 1 ? "s" : ""} removed`);
  };

  const handleUpdateInvoice = (id: string, updates: Partial<InvoiceData>) => {
    setInvoices((prev) =>
      prev.map((inv) => (inv.id === id ? { ...inv, ...updates } : inv))
    );
  };



  const handleExport = async () => {
    if (invoices.length === 0) {
      toast.error("No invoices to export");
      return;
    }
    try {
      await exportToExcel(invoices);
      toast.success("Excel file downloaded!");
    } catch (error) {
      console.error("Export error:", error);
      toast.error("Failed to export to Excel");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Ambient background glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse-glow" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/5 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: "1s" }} />
      </div>

      <div className="relative z-10 container max-w-6xl mx-auto px-4 py-12 md:py-16">
        {/* Top bar with sign out */}
        <div className="flex justify-end items-center gap-2 mb-4">
          {failedBills.length > 0 && (
            <Button
              variant="destructive"
              size="sm"
              onClick={() => setShowFailedDialog(true)}
              className="flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4" />
              {failedBills.length} Failed Bill{failedBills.length > 1 ? "s" : ""}
            </Button>
          )}
        </div>

        {/* Header */}
        <div className="text-center mb-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">Powered by Akbuilts</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-bold text-gradient">
            Tax Invoice Extractor
          </h1>
          <p className="text-muted-foreground text-lg max-w-md mx-auto">
            Upload invoices and extract key data automatically. Export to Excel when ready.
          </p>
        </div>

        {/* Main content */}
        <div className="grid lg:grid-cols-2 gap-8">
          {/* Left: Upload section */}
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
                <Plus className="w-5 h-5 text-primary" />
                Add Invoice
              </h2>
            </div>

            <ImageUploader
              onImagesSelect={handleImagesSelect}
              selectedImages={selectedImages}
              onClear={handleClear}
              onRemoveImage={handleRemoveImage}
            />

            {selectedImages.length > 0 && (
              <>
              <button
                onClick={handleExtract}
                disabled={isExtracting}
                className="w-full py-4 px-6 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-3 glow-effect"
              >
                {isExtracting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Extracting {extractionProgress.current}/{extractionProgress.total}...
                  </>
                ) : (
                  <>
                    <ScanText className="w-5 h-5" />
                    Extract {selectedImages.length} Invoice{selectedImages.length > 1 ? "s" : ""}
                  </>
                )}
              </button>
              </>
            )}

            {isExtracting && (
              <div className="glass-card rounded-xl p-5 space-y-4 animate-fade-in">
                <div className="relative h-24 rounded-lg overflow-hidden bg-secondary/60 border border-border">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ScanText className="w-8 h-8 text-primary/60" />
                  </div>
                  {/* scanning line */}
                  <div className="absolute left-0 right-0 h-px bg-accent shadow-[0_0_12px_2px_hsl(var(--accent))] animate-scan-line" />
                  {/* shimmer sweep */}
                  <div className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-primary/15 to-transparent animate-shimmer" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-foreground flex items-center gap-1">
                      Reading invoice {extractionProgress.current} of {extractionProgress.total}
                      <span className="inline-flex gap-0.5 ml-1">
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            className="w-1 h-1 rounded-full bg-primary animate-bounce-dot"
                            style={{ animationDelay: `${i * 0.15}s` }}
                          />
                        ))}
                      </span>
                    </span>
                    <span className="text-muted-foreground mono-text">
                      {Math.round((extractionProgress.current / Math.max(extractionProgress.total, 1)) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-primary to-accent transition-all duration-500 ease-out"
                      style={{
                        width: `${(extractionProgress.current / Math.max(extractionProgress.total, 1)) * 100}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Pausing briefly between bills to stay within AI limits.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Right: Info cards */}
          <div className="space-y-4">
            <div className="glass-card rounded-xl p-6">
              <h3 className="font-semibold text-foreground mb-3">Extracted Fields</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  Invoice Date
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  TRN Number (Tax Registration)
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  Invoice Number
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  Description of Items/Services
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  Amount Before VAT
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  VAT Amount
                </li>
                <li className="flex items-center gap-2">
                  <span className="w-2 h-2 bg-primary rounded-full"></span>
                  Total Amount
                </li>
              </ul>
            </div>

            <div className="glass-card rounded-xl p-6">
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold text-foreground">Invoices Added</h3>
                <span className="text-2xl font-bold text-primary">{invoices.length}</span>
              </div>
              <p className="text-sm text-muted-foreground">
                Keep adding invoices, then export all at once to Excel.
              </p>
            </div>
          </div>
        </div>

        {/* Invoices Table */}
        {invoices.length > 0 && (
          <div className="mt-10 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-foreground">Extracted Invoices</h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleExport}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium bg-secondary border border-border text-secondary-foreground hover:bg-secondary/80 transition-all duration-200"
                >
                  <FileSpreadsheet className="w-4 h-4" />
                  Export to Excel
                </button>
              </div>
            </div>

            <InvoiceTable invoices={invoices} onDelete={handleDeleteInvoice} onBulkDelete={handleBulkDeleteInvoices} onUpdate={handleUpdateInvoice} />
          </div>
        )}

        {/* Footer */}
        <p className="text-center text-sm text-muted-foreground mt-12">
          Powered by AI vision technology
        </p>
      </div>

      <FailedBillsDialog
        failedBills={failedBills}
        open={showFailedDialog}
        onOpenChange={setShowFailedDialog}
        onRetry={handleRetryFailed}
        isRetrying={isRetrying}
      />
    </div>
  );
};

export default Index;
