import { useState } from "react";
import { Copy, Check, FileText } from "lucide-react";
import { cn } from "@/lib/utils";

interface ExtractedTextProps {
  text: string;
}

export const ExtractedText = ({ text }: ExtractedTextProps) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-3 animate-fade-in">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-medium text-foreground">Extracted Text</h3>
        </div>
        <button
          onClick={handleCopy}
          className={cn(
            "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium transition-all duration-200",
            "border",
            copied
              ? "bg-primary/20 border-primary/30 text-primary"
              : "bg-secondary border-border text-secondary-foreground hover:bg-secondary/80"
          )}
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5" />
              Copied!
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy
            </>
          )}
        </button>
      </div>
      
      <div className="glass-card rounded-xl p-4 max-h-80 overflow-y-auto">
        <pre className="mono-text text-sm text-foreground whitespace-pre-wrap break-words leading-relaxed">
          {text}
        </pre>
      </div>
    </div>
  );
};
