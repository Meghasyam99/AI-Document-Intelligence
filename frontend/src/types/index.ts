export type ModelOption = { id: string; provider: string; label: string; has_default_key?: boolean };

export type UploadedDocument = {
  id: number;
  name: string;
  file: string;
  created_at: string;
};

export type AgentSettings = {
  temperature: number;
  maxTokens: number;
  topK?: number;
  systemPrompt: string;
};

export type Agent = {
  id: string;
  name: string;
  model: string;
  temperature: number;
  max_tokens: number;
  top_k?: number;
  system_prompt: string;
  has_api_key?: boolean;
  uses_default_key?: boolean;
  api_key?: string;
  store_path: string;
  documents: UploadedDocument[];
  created_at: string;
  updated_at: string;
};

export type ChatSource = {
  source: string;
  page?: number | null;
  snippet: string;
};

export type ChatMessage = {
  id?: number;
  role: "user" | "assistant";
  content: string;
  sources?: ChatSource[];
  created_at?: string;
};
