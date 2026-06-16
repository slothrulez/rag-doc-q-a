import React, { useState, useEffect } from "react";
import { LibraryDocument, ChatMessage } from "./types";
import DocumentShelf from "./components/DocumentShelf";
import ChatEngine from "./components/ChatEngine";
import { 
  Sparkles, 
  HelpCircle, 
  Compass, 
  Settings, 
  BookOpen, 
  User, 
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  FileCheck
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [documents, setDocuments] = useState<LibraryDocument[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [conversations, setConversations] = useState<{ [docId: string]: ChatMessage[] }>({});
  
  const [isQuerying, setIsQuerying] = useState(false);
  const [loadingDocId, setLoadingDocId] = useState<string | null>(null);
  const [shelfLoaded, setShelfLoaded] = useState(false);
  const [backendHealthy, setBackendHealthy] = useState(true);

  // 1. Fetch available volumes on initiation
  const fetchDocuments = async (autoSelectNewId?: string) => {
    try {
      const response = await fetch("/api/documents");
      if (response.ok) {
        const data = await response.json();
        setDocuments(data.documents);
        
        // Auto select first loaded or uploaded doc if none is active
        if (data.documents.length > 0) {
          if (autoSelectNewId) {
            setSelectedDocId(autoSelectNewId);
          } else if (!selectedDocId) {
            // Find first active loaded sample or custom upload
            const active = data.documents.find((d: LibraryDocument) => !d.isSample || d.isLoaded);
            if (active) {
              setSelectedDocId(active.id);
            }
          }
        }
      } else {
        console.warn("Failed fetching volumes from shelf directory.");
      }
    } catch (err) {
      console.error("Backend shelf connection error:", err);
      setBackendHealthy(false);
    } finally {
      setShelfLoaded(true);
    }
  };

  useEffect(() => {
    fetchDocuments();
    // Verify server health configuration
    fetch("/api/health")
      .then(res => res.json())
      .then(data => {
        setBackendHealthy(data.status === "healthy");
      })
      .catch(() => setBackendHealthy(false));

    // Restore conversation thread blocks from browser localStorage
    const savedChats = localStorage.getItem("rag_novel_chat_threads");
    if (savedChats) {
      try {
        setConversations(JSON.parse(savedChats));
      } catch (e) {
        console.error("Failed parsing cached chats from local memory", e);
      }
    }
  }, []);

  // Sync active chats to localStorage
  const saveChatsToCache = (newChats: { [docId: string]: ChatMessage[] }) => {
    setConversations(newChats);
    localStorage.setItem("rag_novel_chat_threads", JSON.stringify(newChats));
  };

  // 2. Load presets from Project Gutenberg classics
  const handleLoadSampleBook = async (id: string) => {
    setLoadingDocId(id);
    try {
      const res = await fetch(`/api/documents/load-sample/${id}`, {
        method: "POST"
      });
      if (res.ok) {
        await fetchDocuments(id);
      } else {
        alert("Failed to acquire classic archive. Falling back.");
      }
    } catch (err) {
      console.error("Sample acquisition fetch failed", err);
    } finally {
      setLoadingDocId(null);
    }
  };

  // 3. Handle upload of custom base64-encoded PDF/text
  const handleUploadCustomDoc = async (name: string, base64: string, size: number) => {
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, data: base64, type: name.toLowerCase().endsWith(".pdf") ? "pdf" : "text" })
      });
      if (res.ok) {
        const data = await res.json();
        await fetchDocuments(data.document.id);
      } else {
        alert("Cloud desk rejected upload. Please try a smaller notebook.");
      }
    } catch (err) {
      console.error("Custom uploading endpoint error", err);
    }
  };

  // 4. Delete document
  const handleDeleteDoc = async (id: string) => {
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: "DELETE"
      });
      if (res.ok) {
        // Clear references
        if (selectedDocId === id) {
          setSelectedDocId(null);
        }
        // Clear chat thread
        const updatedChats = { ...conversations };
        delete updatedChats[id];
        saveChatsToCache(updatedChats);

        await fetchDocuments();
      }
    } catch (err) {
      console.error("Failed to delete document from cloud shelf", err);
    }
  };

  // 5. Send message query to Gemini API via backend proxy
  const handleSendQuery = async (text: string) => {
    if (!selectedDocId) return;

    const currentDocChat = conversations[selectedDocId] || [];
    const userMsg: ChatMessage = {
      id: "msg-" + Math.random().toString(36).substring(2, 9),
      role: "user",
      content: text,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    // Update screen instantly for responsiveness
    const updatedWithUser = [...currentDocChat, userMsg];
    const newChatsConfig = { ...conversations, [selectedDocId]: updatedWithUser };
    saveChatsToCache(newChatsConfig);

    setIsQuerying(true);

    try {
      const response = await fetch(`/api/documents/${selectedDocId}/query`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          chatHistory: currentDocChat.slice(-10) // feed recent context memory up to 10 queries
        })
      });

      if (response.ok) {
        const data = await response.json();
        
        const assistantMsg: ChatMessage = {
          id: "msg-" + Math.random().toString(36).substring(2, 9),
          role: "assistant",
          content: data.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };

        const updatedWithAssistant = [...updatedWithUser, assistantMsg];
        saveChatsToCache({ ...conversations, [selectedDocId]: updatedWithAssistant });
      } else {
        const errData = await response.json();
        const errorMsg: ChatMessage = {
          id: "msg-err-" + Date.now(),
          role: "assistant",
          content: `**Error:** Failed query response. ${errData?.error || "Check backend engine."}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        saveChatsToCache({ ...conversations, [selectedDocId]: [...updatedWithUser, errorMsg] });
      }
    } catch (err) {
      console.error("Query consultation communication failed", err);
      const networkErrMsg: ChatMessage = {
        id: "msg-net-err-" + Date.now(),
        role: "assistant",
        content: `**Network Error:** Could not contact the document processor server. Ensure connection is stable.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      saveChatsToCache({ ...conversations, [selectedDocId]: [...updatedWithUser, networkErrMsg] });
    } finally {
      setIsQuerying(false);
    }
  };

  const handleClearThread = () => {
    if (!selectedDocId) return;
    const updatedChats = { ...conversations, [selectedDocId]: [] };
    saveChatsToCache(updatedChats);
  };

  const activeDoc = documents.find(d => d.id === selectedDocId) || null;
  const activeChat = selectedDocId ? conversations[selectedDocId] || [] : [];

  return (
    <div id="application-layout" className="h-screen w-full flex flex-col bg-[#fcfcf9] text-neutral-900 overflow-hidden font-sans">
      
      {/* Top curation minimalist banner */}
      <header className="sticky top-0 z-50 h-14 w-full flex items-center justify-between px-6 bg-white border-b border-neutral-200">
        <div className="flex items-center gap-2">
          {/* Custom golden vector badge */}
          <div className="w-5 h-5 rounded bg-amber-700/10 flex items-center justify-center border border-amber-800/10">
            <Sparkles className="w-3.5 h-3.5 text-amber-800" />
          </div>
          <span className="text-xs font-mono font-bold uppercase text-neutral-800 tracking-wider">
            Literary Workspace
          </span>
          <span className="text-[9px] font-mono font-semibold uppercase text-neutral-400 bg-neutral-100 px-1.5 py-0.5 rounded border border-neutral-200/50">
            Full-Context RAG
          </span>
        </div>

        {/* Dynamic status indicators */}
        <div className="flex items-center gap-4 text-xs font-mono text-neutral-600">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded bg-[#f4f1ea] border border-neutral-200">
            <FileCheck className="w-3.5 h-3.5 text-[#111]" />
            <span>OCR Enginer Native</span>
          </div>
          
          <div className="flex items-center gap-1.5">
            <div className={`w-2 h-2 rounded-full ${backendHealthy ? "bg-emerald-500 animate-pulse" : "bg-red-500"}`} />
            <span className="uppercase text-[10px] tracking-wider text-neutral-500 font-bold">
              {backendHealthy ? "Process Sync" : "No Service"}
            </span>
          </div>
        </div>
      </header>

      {/* Main split work bench content grid */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        <div className="w-full md:w-[320px] lg:w-[360px] h-1/2 md:h-full shrink-0 border-b md:border-b-0">
          <DocumentShelf
            documents={documents}
            selectedDocId={selectedDocId}
            onSelect={(doc) => setSelectedDocId(doc.id)}
            onUpload={handleUploadCustomDoc}
            onDelete={handleDeleteDoc}
            onLoadSample={handleLoadSampleBook}
            loadingDocId={loadingDocId}
          />
        </div>

        <div className="flex-1 h-1/2 md:h-full">
          <ChatEngine
            document={activeDoc}
            messages={activeChat}
            onSendMessage={handleSendQuery}
            isQuerying={isQuerying}
            onClearThread={handleClearThread}
          />
        </div>
      </div>
      
    </div>
  );
}
