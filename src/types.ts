export interface LibraryDocument {
  id: string;
  name: string;
  author: string;
  size: number;
  type: "pdf" | "text";
  uploadedAt: string;
  isSample: boolean;
  isLoaded?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
}

export interface BookTheme {
  titleColor: string;
  bgColor: string;
  borderColor: string;
}
