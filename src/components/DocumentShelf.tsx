import React, { useRef, useState } from "react";
import { LibraryDocument } from "../types";
import { 
  Plus, 
  Trash2, 
  BookOpen, 
  FileText, 
  Sparkles, 
  Check, 
  ArrowRight,
  UploadCloud,
  FileUp,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface DocumentShelfProps {
  documents: LibraryDocument[];
  selectedDocId: string | null;
  onSelect: (doc: LibraryDocument) => void;
  onUpload: (name: string, base64: string, size: number) => void;
  onDelete: (id: string) => void;
  onLoadSample: (id: string) => Promise<void>;
  loadingDocId: string | null;
}

export default function DocumentShelf({
  documents,
  selectedDocId,
  onSelect,
  onUpload,
  onDelete,
  onLoadSample,
  loadingDocId
}: DocumentShelfProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [uploadeError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Helper to format file sizes
  const formatBytes = (bytes: number, decimals = 1) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = decimals < 0 ? 0 : decimals;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  // Convert uploaded file to base64
  const processFile = (file: File) => {
    if (!file) return;
    
    // Check type - allow text and pdf
    const fileType = file.type;
    const fileExtension = file.name.slice(((file.name.lastIndexOf(".") - 1) >>> 0) + 2).toLowerCase();
    
    if (fileExtension !== "pdf" && fileType !== "application/pdf" && !fileType.startsWith("text/") && fileExtension !== "txt") {
      setUploadError("Please upload a PDF document or simple text file (.txt).");
      return;
    }

    if (file.size > 25 * 1024 * 1024) {
      setUploadError("The file exceeds our 25MB shelf capacity.");
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target?.result as string;
      onUpload(file.name, base64, file.size);
      setIsUploading(false);
    };
    reader.onerror = () => {
      setUploadError("Failed to read the document file.");
      setIsUploading(false);
    };
    reader.readAsDataURL(file);
  };

  // Drag over handlers
  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  // Drop handlers
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  // Custom aesthetic book styling depending on the classic titles
  const getBookSpineStyle = (doc: LibraryDocument) => {
    const isSelected = selectedDocId === doc.id;
    if (doc.id === "sample-time-machine") {
      return {
        themeBg: isSelected ? "bg-[#3c3024] text-[#ece2cc]" : "bg-[#f3efeb] text-[#4d3d30] hover:bg-[#eae1d8]",
        spineAccent: "border-l-4 border-amber-800",
        coverStyle: "from-[#664b38] to-[#422f22]"
      };
    }
    if (doc.id === "sample-metamorphosis") {
      return {
        themeBg: isSelected ? "bg-[#1f2d25] text-[#dcebe1]" : "bg-[#f3efeb] text-[#1c2d22] hover:bg-[#eae1d8]",
        spineAccent: "border-l-4 border-emerald-950",
        coverStyle: "from-[#203126] to-[#122018]"
      };
    }
    if (doc.id === "sample-frankenstein") {
      return {
        themeBg: isSelected ? "bg-[#252538] text-[#e3e3f0]" : "bg-[#f3efeb] text-[#1f1f3a] hover:bg-[#eae1d8]",
        spineAccent: "border-l-4 border-indigo-950",
        coverStyle: "from-[#1d1d2b] to-[#111119]"
      };
    }
    // Custom user uploads cover style
    return {
      themeBg: isSelected ? "bg-[#111] text-white" : "bg-white text-neutral-800 hover:bg-[#eae5db] hover:shadow-sm",
      spineAccent: doc.type === "pdf" ? "border-l-4 border-amber-600" : "border-l-4 border-sky-600",
      coverStyle: doc.type === "pdf" ? "from-[#bc9850] to-[#8d6e32]" : "from-[#4c84a5] to-[#20516b]"
    };
  };

  return (
    <div id="document-shelf-container" className="flex flex-col h-full bg-[#fbfbf9]/95 backdrop-blur-sm border-r border-[#111111]/8 overflow-hidden">
      
      {/* Visual Identity Logo & Headline */}
      <div className="p-6 border-b border-[#111111]/8">
        <div className="flex items-center gap-2">
          {/* Custom vector logo resembling structured documents */}
          <div className="w-8 h-8 rounded-full border border-[#111]/12 flex items-center justify-center bg-[#f4f1ea]">
            <FileText className="w-4 h-4 text-[#111]/80" />
          </div>
          <div>
            <h1 className="text-sm font-semibold tracking-tight uppercase font-sans text-neutral-900">
              Active Context Shelf
            </h1>
            <p className="text-[10px] font-mono uppercase text-neutral-500 tracking-wider">
              Generic Document Analyzer
            </p>
          </div>
        </div>
      </div>

      {/* Book Workspace - Scrollable */}
      <div className="flex-1 overflow-y-auto p-5 space-y-7 custom-scrollbar">
        
        {/* Upload Interface Section */}
        <div id="upload-wrapper" className="space-y-2">
          <h2 className="text-xs font-mono uppercase tracking-wider text-neutral-500 font-bold px-1">
            Analyze New File
          </h2>
          
          <div
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer group relative border-2 border-dashed rounded-xl p-6 transition-all duration-300 flex flex-col items-center justify-center text-center outline-none ${
              isDragActive 
                ? "border-amber-700 bg-amber-500/5 shadow-inner scale-[0.99]" 
                : "border-neutral-300 hover:border-neutral-900 bg-[#f4f1ea]/50 hover:bg-[#f4f1ea]/80"
            }`}
          >
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept=".pdf,.txt,text/plain,application/pdf"
              className="hidden"
            />
            
            {isUploading ? (
              <div className="flex flex-col items-center space-y-2 py-2">
                <div className="w-6 h-6 border-2 border-neutral-800 border-t-transparent rounded-full animate-spin"></div>
                <p className="text-xs font-mono text-neutral-600">Reading binary streams...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center border border-[#111111]/6 group-hover:scale-105 transition-transform duration-200 shadow-sm">
                  <FileUp className="w-5 h-5 text-neutral-700" />
                </div>
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-neutral-800">
                    Drop your PDF or document here
                  </p>
                  <p className="text-[10px] text-neutral-500 font-mono">
                    PDF or text formats (Max 25MB)
                  </p>
                </div>
                <div className="text-[10px] uppercase font-mono tracking-wider font-semibold text-neutral-600 bg-white/80 px-2 py-0.5 rounded border border-[#111111]/5">
                  Browse Desk Files
                </div>
              </div>
            )}
          </div>

          {/* Feedback error logs strictly formatted as clean warnings */}
          {uploadeError && (
            <div className="flex items-start gap-2 p-2 rounded-lg bg-red-50 text-red-800 text-[11px] font-sans border border-red-200">
              <span className="font-bold font-mono">WARNING:</span>
              <p className="flex-1 leading-normal">{uploadeError}</p>
              <button 
                onClick={(e) => { e.stopPropagation(); setUploadError(null); }} 
                className="text-red-500 hover:text-red-900 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Tactile Shelf Spine Shelf Display */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-mono uppercase tracking-wider text-neutral-500 font-bold">
              Your Active Context
            </h2>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-neutral-200/60 text-neutral-700">
              {documents.length} Volume{documents.length !== 1 ? "s" : ""}
            </span>
          </div>

          <div className="space-y-2">
            <AnimatePresence initial={false}>
              {documents.map((doc) => {
                const styles = getBookSpineStyle(doc);
                const isSelected = selectedDocId === doc.id;
                const isLoading = loadingDocId === doc.id;

                return (
                  <motion.div
                    key={doc.id}
                    layoutId={`doc-item-${doc.id}`}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                    className="relative group"
                  >
                    <div
                      onClick={() => {
                        if (doc.isSample && !doc.isLoaded) {
                          onLoadSample(doc.id);
                        } else {
                          onSelect(doc);
                        }
                      }}
                      className={`relative w-full flex items-center justify-between p-3.5 rounded-xl border transition-all duration-300 select-none ${styles.themeBg} ${
                        isSelected 
                          ? "border-[#111]/30 shadow-md ring-1 ring-neutral-400/20 translate-x-[2px]" 
                          : "border-[#111]/8 hover:border-[#111]/15"
                      } cursor-pointer`}
                    >
                      {/* Bookshelf spine decoration */}
                      <div className="flex items-center gap-3">
                        <div className={`w-2.5 h-10 rounded-sm self-stretch bg-gradient-to-b ${styles.coverStyle} shadow-inner shrink-0`} />
                        <div className="text-left">
                          <h3 className="text-xs font-semibold tracking-tight line-clamp-1">
                            {doc.name}
                          </h3>
                          <div className="flex items-center gap-2 mt-0.5">
                            <span className="text-[10px] font-mono opacity-80">
                              {doc.author}
                            </span>
                            <span className="inline-block w-1 h-1 rounded-full bg-neutral-400 opacity-60" />
                            <span className="text-[9px] font-mono uppercase tracking-wider bg-black/5 px-1 py-0.2 rounded border border-black/5">
                              {doc.type}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Action trigger states */}
                      <div className="flex items-center gap-1.5 shrink-0 z-10" onClick={(e) => e.stopPropagation()}>
                        {doc.isSample && !doc.isLoaded ? (
                          <button
                            onClick={() => onLoadSample(doc.id)}
                            disabled={isLoading}
                            className="bg-neutral-800 hover:bg-neutral-900 text-white font-mono text-[9px] uppercase tracking-wider px-2 py-0.5 rounded cursor-pointer transition-colors shadow-sm disabled:opacity-50"
                          >
                            {isLoading ? "Acquiring..." : "Acquire"}
                          </button>
                        ) : (
                          <>
                            {doc.size > 0 && (
                              <span className="text-[10px] font-mono opacity-60 mr-1">
                                {formatBytes(doc.size)}
                              </span>
                            )}
                            
                            {/* Selected verification circle */}
                            {isSelected && (
                              <div className="w-4 h-4 rounded-full bg-neutral-900 flex items-center justify-center col text-white">
                                <Check className="w-2.5 h-2.5" />
                              </div>
                            )}

                            {/* Avoid deleting built-in sample cards */}
                            {!doc.isSample && (
                              <button
                                onClick={() => onDelete(doc.id)}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-red-600 hover:bg-red-50 hover:text-red-800 transition-all cursor-pointer"
                                title="Remove volume"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>

      </div>

      {/* Tactile Wood Plank desk boundary decorative accent in alignment with Cosmos mood */}
      <div className="p-5 bg-[#eae4db] border-t border-[#111111]/12 flex flex-col space-y-1.5">
        <div className="flex justify-between items-center text-[10px] font-mono text-[#4d4a43] uppercase tracking-wide">
          <span>Active Context Window</span>
          <span>Dual Mode</span>
        </div>
        <p className="text-[10px] font-sans leading-normal text-[#6b665c] text-justify">
          Upload any PDF document, research paper, or active text to activate contextual grounding. The query system will automatically analyze and extract answers from the active files using Groq.
        </p>
      </div>

    </div>
  );
}
