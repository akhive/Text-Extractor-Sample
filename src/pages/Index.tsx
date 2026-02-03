import { useState } from "react";
import { Loader2, Sparkles, ScanText, FileSpreadsheet, Plus, LogOut, Calculator } from "lucide-react";
import { ImageUploader } from "@/components/ImageUploader";
import { InvoiceTable } from "@/components/InvoiceTable";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { InvoiceData } from "@/types/invoice";
import { exportToExcel } from "@/utils/exportToExcel";
import { Button } from "@/components/ui/button";

const Index = () => {
  const { signOut, user } = useAuth();
  const [selectedImages, setSelectedImages] = useState<string[]>([]);
  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractionProgress, setExtractionProgress] = useState({ current: 0, total: 0 });

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out successfully");
  };

  const handleImagesSelect = (newImages: string[]) => {
    setSelectedImages((prev) => [...prev, ...newImages]);
  };

  const handleClear = () => {
    setSelectedImages([]);
  };

  const handleRemoveImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  const extractSingleInvoice = async (imageBase64: string): Promise<InvoiceData | null> => {
    try {
      const { data, error } = await supabase.functions.invoke("extract-text", {
        body: { imageBase64 },
      });

      if (error) throw error;
      if (data.error) {
        toast.error(data.error);
        return null;
      }

      return {
        id: crypto.randomUUID(),
        ...data.invoiceData,
      };
    } catch (error) {
      console.error("Extraction error:", error);
      return null;
    }
  };

  const handleExtract = async () => {
    if (selectedImages.length === 0) return;

    setIsExtracting(true);
    setExtractionProgress({ current: 0, total: selectedImages.length });
    
    const extractedInvoices: InvoiceData[] = [];
    
    for (let i = 0; i < selectedImages.length; i++) {
      setExtractionProgress({ current: i + 1, total: selectedImages.length });
      const invoice = await extractSingleInvoice(selectedImages[i]);
      if (invoice) {
        extractedInvoices.push(invoice);
      }
    }

    if (extractedInvoices.length > 0) {
      setInvoices((prev) => [...prev, ...extractedInvoices]);
      toast.success(`Successfully extracted ${extractedInvoices.length} invoice${extractedInvoices.length > 1 ? "s" : ""}!`);
    } else {
      toast.error("Failed to extract any invoice data.");
    }

    setSelectedImages([]);
    setIsExtracting(false);
    setExtractionProgress({ current: 0, total: 0 });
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

  const handleFixVat = () => {
    let fixedCount = 0;
    setInvoices((prev) =>
      prev.map((inv) => {
        const totalAmount = inv.totalAmount;
        const existingVat = inv.vatAmount;
        
        // Skip if VAT is explicitly 0 (tax-exempt invoices)
        // Recalculate for invoices with missing VAT (null) OR incorrect VAT values (> 0)
        if (totalAmount !== null && totalAmount > 0 && existingVat !== 0) {
          // VAT = Total * 5 / 105, rounded down to 2 decimals
          const calculatedVatAmount = Math.floor((totalAmount * 5 / 105) * 100) / 100;
          const calculatedNetAmount = Math.round((totalAmount - calculatedVatAmount) * 100) / 100;
          fixedCount++;
          return {
            ...inv,
            amountBeforeVat: calculatedNetAmount,
            vatAmount: calculatedVatAmount,
          };
        }
        return inv;
      })
    );
    if (fixedCount > 0) {
      toast.success(`VAT recalculated for ${fixedCount} invoice${fixedCount > 1 ? "s" : ""}`);
    } else {
      toast.info("No invoices to fix (all are tax-exempt or missing total)");
    }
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
        <div className="flex justify-end mb-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSignOut}
            className="text-muted-foreground hover:text-foreground"
          >
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out
          </Button>
        </div>

        {/* Header */}
        <div className="text-center mb-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">AI-Powered Invoice OCR</span>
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
                  onClick={handleFixVat}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg font-medium bg-accent text-accent-foreground hover:bg-accent/80 transition-all duration-200"
                >
                  <Calculator className="w-4 h-4" />
                  Fix VAT
                </button>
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
    </div>
  );
};

export default Index;
