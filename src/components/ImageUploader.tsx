import { useState, useRef, useCallback } from "react";
import { Upload, X, Image as ImageIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageUploaderProps {
  onImageSelect: (imageBase64: string) => void;
  selectedImage: string | null;
  onClear: () => void;
}

export const ImageUploader = ({ onImageSelect, selectedImage, onClear }: ImageUploaderProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      onImageSelect(base64);
    };
    reader.readAsDataURL(file);
  }, [onImageSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragging(false);
  }, []);

  const handleClick = () => {
    fileInputRef.current?.click();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  if (selectedImage) {
    return (
      <div className="relative group animate-fade-in">
        <div className="glass-card rounded-xl overflow-hidden">
          <img
            src={selectedImage}
            alt="Selected"
            className="w-full h-auto max-h-80 object-contain"
          />
        </div>
        <button
          onClick={onClear}
          className="absolute top-3 right-3 p-2 rounded-lg bg-background/80 backdrop-blur-sm border border-border hover:bg-destructive hover:border-destructive transition-all duration-200 group"
        >
          <X className="w-4 h-4 text-muted-foreground group-hover:text-destructive-foreground" />
        </button>
      </div>
    );
  }

  return (
    <div
      onClick={handleClick}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      className={cn(
        "upload-zone glass-card rounded-xl border-2 border-dashed cursor-pointer",
        "min-h-64 flex flex-col items-center justify-center gap-4 p-8",
        isDragging && "dragover"
      )}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleInputChange}
        className="hidden"
      />
      
      <div className={cn(
        "p-4 rounded-full transition-all duration-300",
        "bg-primary/10 border border-primary/20",
        isDragging && "bg-primary/20 border-primary/40 scale-110"
      )}>
        {isDragging ? (
          <ImageIcon className="w-8 h-8 text-primary" />
        ) : (
          <Upload className="w-8 h-8 text-primary" />
        )}
      </div>
      
      <div className="text-center space-y-2">
        <p className="text-foreground font-medium">
          {isDragging ? "Drop your image here" : "Drop an image or click to upload"}
        </p>
        <p className="text-sm text-muted-foreground">
          Supports PNG, JPG, WEBP, and more
        </p>
      </div>
    </div>
  );
};
