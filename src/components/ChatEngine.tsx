import React, { useState, useRef, useEffect } from "react";
import { LibraryDocument, ChatMessage } from "../types";
import { 
  SendHorizontal, 
  HelpCircle, 
  BookMarked,
  Hourglass,
  Quote, 
  Clock,
  Sparkles,
  Clipboard,
  Check,
  RefreshCw,
  Bookmark,
  ArrowRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface ChatEngineProps {
  document: LibraryDocument | null;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
  isQuerying: boolean;
  onClearThread: () => void;
}

// Simple but powerful custom Markdown parsing to avoid library compile bugs
const ElegantNovelMarkdown: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.split("\n");
  
  return (
    <div className="space-y-4 font-sans text-neutral-800 leading-relaxed text-sm">
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        
        // Horizontal separators
        if (trimmed === "---") {
          return <hr key={idx} className="my-6 border-t border-neutral-300/40" />;
        }
        
        // Large headers
        if (trimmed.startsWith("###")) {
          return (
            <h4 key={idx} className="text-sm font-bold font-mono tracking-tight text-neutral-900 pt-3 uppercase">
              {trimmed.substring(3).trim()}
            </h4>
          );
        }
        if (trimmed.startsWith("##")) {
          return (
            <h3 key={idx} className="text-base font-semibold tracking-tight text-neutral-900 pt-4 font-sans">
              {trimmed.substring(2).trim()}
            </h3>
          );
        }
        if (trimmed.startsWith("#")) {
          return (
            <h2 key={idx} className="text-lg font-bold tracking-tight text-neutral-900 pt-5 pr-2 font-mono border-b border-neutral-200/50 pb-1.5">
              {trimmed.substring(1).trim()}
            </h2>
          );
        }

        // Bullet lists
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          const text = trimmed.substring(2);
          return (
            <ul key={idx} className="list-disc pl-5 space-y-1 my-1.5">
              <li>{parseBoldMarkers(text)}</li>
            </ul>
          );
        }

        // Quote citation block
        if (trimmed.startsWith("> ")) {
          return (
            <blockquote key={idx} className="border-l-2 border-amber-600 pl-4 py-1.5 my-3 italic text-neutral-600 bg-amber-500/5 rounded-r">
              {parseBoldMarkers(trimmed.substring(2))}
            </blockquote>
          );
        }

        // Regular paragraph or blank spacer
        if (!trimmed) {
          return <div key={idx} className="h-2" />;
        }

        return (
          <p key={idx} className="text-justify leading-relaxed text-neutral-800">
            {parseBoldMarkers(line)}
          </p>
        );
      })}
    </div>
  );
};

// Inline helper to resolve **bold text**
function parseBoldMarkers(text: string) {
  const regex = /\*\*(.*?)\*\*/g;
  const parts = [];
  let lastIndex = 0;
  let match;

  while ((regex.exec(text)) !== null) {
    // Need to reset regex exec to keep searching
  }
  
  // Re-run safely
  const matches = [...text.matchAll(/\*\*(.*?)\*\*/g)];
  if (matches.length === 0) {
    return text;
  }

  for (const item of matches) {
    const matchIndex = item.index ?? 0;
    // Add text before match
    if (matchIndex > lastIndex) {
      parts.push(text.substring(lastIndex, matchIndex));
    }
    // Add bold style
    parts.push(
      <strong key={matchIndex} className="font-bold text-neutral-900 font-sans">
        {item[1]}
      </strong>
    );
    lastIndex = matchIndex + item[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(text.substring(lastIndex));
  }

  return parts;
}

export default function ChatEngine({
  document,
  messages,
  onSendMessage,
  isQuerying,
  onClearThread
}: ChatEngineProps) {
  const [input, setInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Auto-scroll messages list to bottom
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isQuerying]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isQuerying || !document) return;
    onSendMessage(input.trim());
    setInput("");
  };

  const handleCopyClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Curated prompts that provide great interaction out-of-the-box
  const SUGGESTED_INQUIRIES = [
    "Summarize the primary thesis, key claims, or narrative of this document.",
    "What are the core technical, thematic, or analytical insights explored?",
    "Formulate an abstract structural breakdown or outline of this content.",
    "Extract any essential bullet points, key instructions, or critical conclusions.",
  ];

  // Visual background gradients corresponding to standard classics
  const getCoverArt = () => {
    if (!document) return "from-neutral-100 to-neutral-200 border-neutral-300";
    if (document.id === "sample-time-machine") {
      return "from-[#805035] via-[#4d3322] to-[#251810]";
    }
    if (document.id === "sample-transformer") {
      return "from-[#293d2b] via-[#1a2b1b] to-[#0c140c]";
    }
    if (document.id === "sample-appliance-manual") {
      return "from-[#35354d] via-[#212135] to-[#10101d]";
    }
    return "from-[#bea05c] via-[#857036] to-[#453716]";
  };

  return (
    <div id="chat-engine-container" className="flex flex-col h-full bg-[#f6f4ed] overflow-hidden">
      
      {/* Top action context header */}
      <div className="border-b border-[#111111]/8 px-6 py-4 flex items-center justify-between bg-white/40 backdrop-blur-md shrink-0">
        <div>
          {document ? (
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center w-7 h-7 rounded border border-neutral-800/10 bg-amber-500/5 text-amber-800">
                <BookMarked className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-xs font-semibold text-neutral-900 tracking-tight leading-none">
                  {document.name}
                </h2>
                <span className="text-[10px] font-mono text-neutral-500 uppercase tracking-widest mt-0.5 inline-block">
                  Current Reference
                </span>
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="w-2.5 h-2.5 rounded-full bg-neutral-300 animate-pulse" />
              <span className="text-xs font-mono text-neutral-500 uppercase tracking-wider">
                Waiting for Volume...
              </span>
            </div>
          )}
        </div>

        {/* Option to flush conversation logs for the active book */}
        {messages.length > 0 && (
          <button
            onClick={onClearThread}
            className="flex items-center gap-1 px-3 py-1.5 rounded-lg border border-neutral-200 hover:border-black bg-white hover:bg-neutral-50 text-neutral-600 hover:text-black font-mono text-[10px] uppercase tracking-wider transition-all duration-300 cursor-pointer shadow-sm"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Clear Notes
          </button>
        )}
      </div>

      {/* Primary chat scroll segment */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar">
        <AnimatePresence mode="wait">
          {!document ? (
            // State A: Empty bookcase (no book is loaded at all)
            <motion.div
              key="empty-bookshelf"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="h-full flex flex-col items-center justify-center p-8 text-center max-w-lg mx-auto space-y-5"
            >
              <div className="relative">
                <div className="w-16 h-16 rounded-full border border-neutral-200 bg-[#f4f1ea] flex items-center justify-center">
                  <BookMarked className="w-8 h-8 text-neutral-400 stroke-[1.25]" />
                </div>
                <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#111] text-white flex items-center justify-center text-[10px] font-bold shadow animate-bounce">
                  +
                </div>
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold tracking-tight uppercase text-neutral-900 font-sans">
                  The Active Shelf Is Empty
                </h3>
                <p className="text-xs text-neutral-500 leading-relaxed font-sans max-w-xs mx-auto">
                  Select an available sample or drop in any custom PDF/text files from your desk on the left to begin contextual search and analysis.
                </p>
              </div>
            </motion.div>
          ) : messages.length === 0 ? (
            // State B: Book selected, but conversation has not started
            <motion.div
              key={`introduction-${document.id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-xl mx-auto space-y-8 py-8"
            >
              {/* Magnficent curated classical book covers styled completely with gradients/flex */}
              <div className="flex flex-col items-center text-center">
                <motion.div
                  initial={{ y: 20, rotateY: -10 }}
                  animate={{ y: 0, rotateY: 0 }}
                  transition={{ duration: 0.6, type: "spring" }}
                  className={`w-36 h-52 rounded-xl bg-gradient-to-br ${getCoverArt()} shadow-2xl border-r-8 border-r-amber-500/10 border border-white/5 flex flex-col justify-between p-5 relative overflow-hidden`}
                  style={{ perspective: "1000px" }}
                >
                  {/* Spine edge details */}
                  <div className="absolute left-0 top-0 bottom-0 w-2.5 bg-black/20 shadow-inner" />
                  
                  {/* Elegant typography details of book cover */}
                  <div className="text-[9px] font-mono tracking-widest text-[#fbfbf9]/60 uppercase">
                    Vol. I
                  </div>
                  <div className="relative py-2">
                    <h2 className="text-[#ece2cc] font-serif text-sm font-semibold tracking-tight leading-snug line-clamp-3">
                      {document.name}
                    </h2>
                    <p className="text-amber-500/80 font-mono text-[9px] uppercase tracking-widest mt-1">
                      {document.author}
                    </p>
                  </div>
                  <div className="border-t border-[#fbfbf9]/15 pt-2 text-[8px] font-mono text-[#fbfbf9]/50 text-left uppercase tracking-wider">
                    Grounding Active
                  </div>
                </motion.div>

                {/* File size attributes details */}
                <div className="mt-5 space-y-1.5">
                  <h3 className="text-sm font-bold text-neutral-900">{document.name}</h3>
                  <div className="flex items-center justify-center gap-2 text-[10px] text-neutral-500 font-mono uppercase tracking-wider">
                    <span>{document.author}</span>
                    <span>•</span>
                    <span>{document.type} format</span>
                  </div>
                </div>
              </div>

              {/* Inquiry prompt list triggers */}
              <div className="space-y-3 bg-[#fbfbf9]/80 rounded-xl p-5 border border-[#111111]/5">
                <div className="flex items-center gap-1.5 text-neutral-700 font-mono text-[10px] uppercase tracking-wider font-semibold">
                  <HelpCircle className="w-3.5 h-3.5 text-neutral-500" />
                  Suggested Inquiries
                </div>
                
                <div className="grid gap-2 text-left">
                  {SUGGESTED_INQUIRIES.map((p, i) => (
                    <button
                      key={i}
                      onClick={() => setInput(p)}
                      className="group p-2.5 text-xs text-neutral-600 hover:text-neutral-900 rounded-lg hover:bg-neutral-200/50 border border-transparent hover:border-neutral-200/50 transition-all duration-300 text-left cursor-pointer flex items-center justify-between"
                    >
                      <span className="leading-snug pr-2">{p}</span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </button>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            // State C: Active conversation list
            <motion.div
              key="chat-thread"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-2xl mx-auto space-y-5"
            >
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                  >
                    <div
                      className={`max-w-[85%] rounded-2xl p-5 relative border shadow-sm ${
                        isUser
                          ? "bg-white border-[#111]/8 text-neutral-900 rounded-tr-none"
                          : "bg-[#e2dfd9]/30 border-neutral-300/40 text-neutral-900 rounded-tl-none"
                      }`}
                    >
                      {/* Copy, citation, metadata context menu info */}
                      <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-900/5 text-[9px] font-mono uppercase tracking-wider text-neutral-500">
                        <div className="flex items-center gap-1">
                          {isUser ? (
                            <span>Your Inquiry</span>
                          ) : (
                            <div className="flex items-center gap-1 font-semibold text-amber-900 bg-amber-500/5 border border-amber-900/10 px-1 py-0.2 rounded">
                              <Sparkles className="w-2.5 h-2.5 fill-amber-300" />
                              <span>Insight Answer</span>
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-neutral-400">{msg.timestamp}</span>
                          <button
                            onClick={() => handleCopyClipboard(msg.content, msg.id)}
                            className="bg-transparent text-neutral-400 hover:text-neutral-800 transition-colors cursor-pointer"
                            title="Copy reply text"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3 h-3 text-emerald-600" />
                            ) : (
                              <Clipboard className="w-3 h-3" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* Content block with light custom markdown text formatting renderer */}
                      {isUser ? (
                        <p className="text-sm font-sans leading-relaxed text-neutral-800 break-words whitespace-pre-wrap">
                          {msg.content}
                        </p>
                      ) : (
                        <ElegantNovelMarkdown content={msg.content} />
                      )}
                    </div>
                  </motion.div>
                );
              })}

              {/* Streaming loading indicator during API call */}
              {isQuerying && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-start gap-1 max-w-[85%]"
                >
                  <div className="bg-[#e4dfd7]/50 rounded-2xl rounded-tl-none p-5 border border-neutral-300/30 text-neutral-900 w-full">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-900/5 text-[9px] font-mono uppercase tracking-wider text-neutral-400">
                      <span className="flex items-center gap-1 font-semibold text-neutral-600">
                        <Clock className="w-2.5 h-2.5 animate-spin" />
                        Analyzing text data...
                      </span>
                    </div>
                    {/* Artistic loading dots mimicking literary search of pages */}
                    <div className="space-y-2 py-1">
                      <div className="h-2.5 bg-neutral-300/40 rounded w-[90%] animate-pulse" />
                      <div className="h-2.5 bg-neutral-300/40 rounded w-[95%] animate-pulse" />
                      <div className="h-2.5 bg-neutral-300/40 rounded w-[75%] animate-pulse" />
                    </div>
                  </div>
                </motion.div>
              )}

              <div ref={chatEndRef} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Lower chat input deck bar container */}
      <div className="p-4 border-t border-[#111111]/8 bg-white/50 backdrop-blur-md shrink-0">
        <div className="max-w-2xl mx-auto">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!document || isQuerying}
              placeholder={
                !document
                  ? "Select a volume cover on the left shelf to query..."
                  : isQuerying
                  ? "Gemini is analyzing the context chapter..."
                  : `Ask anything about "${document.name}"...`
              }
              className="w-full pl-4 pr-14 py-3.5 bg-white border border-[#111111]/8 rounded-xl shadow-sm hover:border-[#111]/20 focus:border-[#111]/30 text-sm focus:outline-none transition-all duration-300 placeholder-neutral-400 disabled:bg-[#f3f0e8] disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={!document || isQuerying || !input.trim()}
              className="absolute right-2 p-2 rounded-lg bg-[#111111] hover:bg-neutral-800 text-white disabled:bg-neutral-300 disabled:text-neutral-500 transition-all duration-300 cursor-pointer shadow flex items-center justify-center"
            >
              <SendHorizontal className="w-4 h-4" />
            </button>
          </form>

          {document && (
            <div className="mt-2 flex items-center justify-between text-[10px] text-neutral-500 font-mono px-1.5 uppercase tracking-wider select-none">
              <span className="flex items-center gap-1">
                <Bookmark className="w-3 h-3 text-amber-700" />
                Context: {document.name}
              </span>
              <span>Gemini 3.5 Flash Model active</span>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}
