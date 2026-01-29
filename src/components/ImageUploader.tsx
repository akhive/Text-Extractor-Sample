import { useState, useRef, useCallback } from "react";
import { Upload, X, Image as ImageIcon, Images } from "lucide-react";
import { cn } from "@/lib/utils";

interface ImageUploaderProps {
  onImagesSelect: (imagesBase64: string[]) => void;
  selectedImages: string[];
  onClear: () => void;
  onRemoveImage: (index: number) => void;
}

export const ImageUploader = ({ onImagesSelect, selectedImages, onClear, onRemoveImage }: ImageUploaderProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback((files: FileList) => {
    const imageFiles = Array.from(files).filter(file => file.type.startsWith("image/"));
    if (imageFiles.length === 0) return;

    const promises = imageFiles.map(file => {
      return new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          resolve(e.target?.result as string);
        };
        reader.readAsDataURL(file);
      });
    });

    Promise.all(promises).then(base64Images => {
      onImagesSelect(base64Images);
    });
  }, [onImagesSelect]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  }, [handleFiles]);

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
    if (e.target.files) {
      handleFiles(e.target.files);
    }
  };

  if (selectedImages.length > 0) {
    return (
      <div className="space-y-4 animate-fade-in">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {selectedImages.map((image, index) => (
            <div key={index} className="relative group glass-card rounded-lg overflow-hidden aspect-square">
              <img
                src={image}
                alt={`Invoice ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                onClick={() => onRemoveImage(index)}
                className="absolute top-2 right-2 p-1.5 rounded-md bg-background/80 backdrop-blur-sm border border-border hover:bg-destructive hover:border-destructive transition-all duration-200 opacity-0 group-hover:opacity-100"
              >
                <X className="w-3 h-3 text-muted-foreground group-hover:text-destructive-foreground" />
              </button>
              <div className="absolute bottom-2 left-2 px-2 py-1 rounded bg-background/80 backdrop-blur-sm text-xs font-medium">
                #{index + 1}
              </div>
            </div>
          ))}
          
          {/* Add more button */}
          <button
            onClick={handleClick}
            className="glass-card rounded-lg border-2 border-dashed border-border hover:border-primary/50 aspect-square flex flex-col items-center justify-center gap-2 transition-all duration-200"
          >
            <Upload className="w-6 h-6 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Add more</span>
          </button>
        </div>
        
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            {selectedImages.length} invoice{selectedImages.length > 1 ? "s" : ""} selected
          </span>
          <button
            onClick={onClear}
            className="text-sm text-destructive hover:underline"
          >
            Clear all
          </button>
        </div>
        
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          multiple
          onChange={handleInputChange}
          className="hidden"
        />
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
        multiple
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
          <Images className="w-8 h-8 text-primary" />
        )}
      </div>
      
      <div className="text-center space-y-2">
        <p className="text-foreground font-medium">
          {isDragging ? "Drop your images here" : "Drop images or click to upload"}
        </p>
        <p className="text-sm text-muted-foreground">
          Upload multiple invoices at once
        </p>
      </div>
    </div>
  );
};
