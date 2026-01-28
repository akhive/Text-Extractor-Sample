import { useState } from "react";
import { Loader2, Sparkles, ScanText } from "lucide-react";
import { ImageUploader } from "@/components/ImageUploader";
import { ExtractedText } from "@/components/ExtractedText";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const Index = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [extractedText, setExtractedText] = useState<string | null>(null);
  const [isExtracting, setIsExtracting] = useState(false);

  const handleImageSelect = (imageBase64: string) => {
    setSelectedImage(imageBase64);
    setExtractedText(null);
  };

  const handleClear = () => {
    setSelectedImage(null);
    setExtractedText(null);
  };

  const handleExtract = async () => {
    if (!selectedImage) return;

    setIsExtracting(true);
    try {
      const { data, error } = await supabase.functions.invoke("extract-text", {
        body: { imageBase64: selectedImage },
      });

      if (error) {
        throw error;
      }

      if (data.error) {
        toast.error(data.error);
        return;
      }

      setExtractedText(data.text);
      toast.success("Text extracted successfully!");
    } catch (error) {
      console.error("Extraction error:", error);
      toast.error("Failed to extract text. Please try again.");
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Ambient background glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-primary/5 rounded-full blur-3xl animate-pulse-glow" />
        <div className="absolute bottom-1/4 right-1/4 w-80 h-80 bg-accent/5 rounded-full blur-3xl animate-pulse-glow" style={{ animationDelay: "1s" }} />
      </div>

      <div className="relative z-10 container max-w-2xl mx-auto px-4 py-12 md:py-20">
        {/* Header */}
        <div className="text-center mb-10 space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 border border-primary/20">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-sm font-medium text-primary">AI-Powered OCR</span>
          </div>
          
          <h1 className="text-4xl md:text-5xl font-bold text-gradient">
            Image to Text
          </h1>
          <p className="text-muted-foreground text-lg max-w-md mx-auto">
            Extract text from any image instantly using advanced AI vision
          </p>
        </div>

        {/* Main content */}
        <div className="space-y-6">
          <ImageUploader
            onImageSelect={handleImageSelect}
            selectedImage={selectedImage}
            onClear={handleClear}
          />

          {selectedImage && (
            <button
              onClick={handleExtract}
              disabled={isExtracting}
              className="w-full py-4 px-6 rounded-xl font-semibold text-primary-foreground bg-primary hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 flex items-center justify-center gap-3 glow-effect"
            >
              {isExtracting ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Extracting text...
                </>
              ) : (
                <>
                  <ScanText className="w-5 h-5" />
                  Extract Text
                </>
              )}
            </button>
          )}

          {extractedText && <ExtractedText text={extractedText} />}
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-muted-foreground mt-12">
          Powered by AI vision technology
        </p>
      </div>
    </div>
  );
};

export default Index;
