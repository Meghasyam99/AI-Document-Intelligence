import hashlib
import os
import re
import shutil
from collections import OrderedDict
from functools import lru_cache
from operator import itemgetter
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np
from django.conf import settings

from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_core.messages import AIMessage, HumanMessage
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables import RunnableLambda

from langchain_community.vectorstores import FAISS

_VECTORSTORE_CACHE: "OrderedDict[Tuple[str, int], FAISS]" = OrderedDict()
_MAX_CACHED_STORES = 16


def load_documents(file_paths: List[Path]):
    """Load documents from different file types, preserving PDF page numbers."""
    from pypdf import PdfReader
    import docx2txt

    documents: List[Document] = []

    for path in file_paths:
        suffix = path.suffix.lower()

        if suffix == ".pdf":
            reader = PdfReader(str(path))
            for page_idx, page in enumerate(reader.pages, start=1):
                page_text = (page.extract_text() or "").strip()
                if not page_text:
                    continue
                documents.append(
                    Document(
                        page_content=page_text,
                        metadata={"source": path.name, "page": page_idx},
                    )
                )
            continue

        if suffix in [".txt", ".md"]:
            text = path.read_text(encoding="utf-8")
        elif suffix in [".docx", ".doc"]:
            text = docx2txt.process(str(path))
        else:
            raise ValueError(f"Unsupported file type: {suffix}")

        text = text.strip()
        if not text:
            continue

        documents.append(
            Document(
                page_content=text,
                metadata={"source": path.name},
            )
        )

    return documents


class LightweightHashEmbeddings(Embeddings):
    """Low-memory deterministic embeddings using signed token/bigram hashing.

    Avoids loading PyTorch/SentenceTransformers so the backend runs comfortably
    within 512 MB RAM containers (e.g. Render free tier).
    """

    def __init__(self, dims: int = 384) -> None:
        self.dims = dims

    def _embed_text(self, text: str) -> List[float]:
        vec = np.zeros(self.dims, dtype=np.float32)
        tokens = re.findall(r"[a-z0-9]+", (text or "").lower())
        if not tokens:
            return vec.tolist()
        features = list(tokens) + [f"{tokens[i]}_{tokens[i + 1]}" for i in range(len(tokens) - 1)]
        for feat in features:
            digest = hashlib.blake2b(feat.encode("utf-8"), digest_size=8).digest()
            idx = int.from_bytes(digest[:4], "little") % self.dims
            sign = 1.0 if (digest[4] & 1) == 0 else -1.0
            vec[idx] += sign
        norm = float(np.linalg.norm(vec))
        if norm > 0:
            vec /= norm
        return vec.tolist()

    def embed_documents(self, texts: List[str]) -> List[List[float]]:
        return [self._embed_text(t) for t in texts]

    def embed_query(self, text: str) -> List[float]:
        return self._embed_text(text)


@lru_cache(maxsize=2)
def get_embeddings(model_hint: Optional[str] = None):
    """Return cached embeddings instance (lightweight by default for low-RAM hosts)."""
    if os.environ.get("USE_SENTENCE_TRANSFORMERS", "").strip().lower() == "true":
        from langchain_community.embeddings import HuggingFaceEmbeddings

        return HuggingFaceEmbeddings(
            model_name=model_hint or "sentence-transformers/all-MiniLM-L6-v2"
        )
    return LightweightHashEmbeddings(dims=384)


def invalidate_vectorstore_cache(store_path: Path) -> None:
    """Remove any cached FAISS store entries for a given path."""
    target = str(store_path)
    for key in [k for k in _VECTORSTORE_CACHE if k[0] == target]:
        _VECTORSTORE_CACHE.pop(key, None)


def build_vectorstore(file_paths: List[Path], user_id: int, agent_id) -> Tuple[FAISS, Path]:
    """Build FAISS vectorstore from documents for a specific user/agent."""
    documents = load_documents(file_paths)
    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=200)
    split_docs = splitter.split_documents(documents)
    embeddings = get_embeddings()
    vectorstore = FAISS.from_documents(split_docs, embeddings)

    root = Path(settings.VECTORSTORE_ROOT)
    root.mkdir(parents=True, exist_ok=True)
    store_path = root / f"user-{user_id}" / f"agent-{agent_id}"
    invalidate_vectorstore_cache(store_path)
    if store_path.exists():
        shutil.rmtree(store_path, ignore_errors=True)
    store_path.mkdir(parents=True, exist_ok=True)
    vectorstore.save_local(str(store_path))
    return vectorstore, store_path


def load_vectorstore(store_path: Path) -> FAISS:
    """Load FAISS vectorstore from disk with mtime-aware caching."""
    index_file = store_path / "index.faiss"
    mtime = index_file.stat().st_mtime_ns if index_file.exists() else 0
    cache_key = (str(store_path), mtime)

    cached = _VECTORSTORE_CACHE.get(cache_key)
    if cached is not None:
        _VECTORSTORE_CACHE.move_to_end(cache_key)
        return cached

    invalidate_vectorstore_cache(store_path)
    embeddings = get_embeddings()
    store = FAISS.load_local(
        str(store_path),
        embeddings,
        allow_dangerous_deserialization=True,
    )
    _VECTORSTORE_CACHE[cache_key] = store
    if len(_VECTORSTORE_CACHE) > _MAX_CACHED_STORES:
        _VECTORSTORE_CACHE.popitem(last=False)
    return store


DEPRECATED_GOOGLE_MODELS = {
    "gemini-2.5-flash": "gemini-3.5-flash-lite",
    "gemini-2.5-pro": "gemini-3.8-flash",
    "gemini-pro": "gemini-3.5-flash-lite",
}


_BASE_MODEL_CATALOG = [
    {"id": "gemini-3.5-flash-lite", "provider": "google", "label": "Google Gemini 3.5 Flash-Lite"},
    {"id": "gemini-3.8-flash", "provider": "google", "label": "Google Gemini 3.8 Flash"},
    {"id": "gpt-4o", "provider": "openai", "label": "OpenAI GPT-4o"},
    {"id": "gpt-4o-mini", "provider": "openai", "label": "OpenAI GPT-4o Mini"},
    {"id": "gpt-4.1", "provider": "openai", "label": "OpenAI GPT-4.1"},
    {"id": "claude-3-5-haiku-latest", "provider": "anthropic", "label": "Anthropic Claude 3.5 Haiku"},
    {"id": "llama-3.3-70b-versatile", "provider": "groq", "label": "Groq Llama 3.3 70B"},
    {
        "id": "huggingface/mistralai/Mixtral-8x7B-Instruct-v0.1",
        "provider": "huggingface",
        "label": "HuggingFace Inference",
    },
    {"id": "ollama/llama3", "provider": "ollama", "label": "Ollama Llama3 (local)"},
]

DEFAULT_KEY_ENV_VARS: Dict[str, Tuple[str, ...]] = {
    "google": ("DEFAULT_GOOGLE_API_KEY", "GOOGLE_API_KEY", "GEMINI_API_KEY"),
    "openai": ("DEFAULT_OPENAI_API_KEY", "OPENAI_API_KEY"),
    "anthropic": ("DEFAULT_ANTHROPIC_API_KEY", "ANTHROPIC_API_KEY"),
    "groq": ("DEFAULT_GROQ_API_KEY", "GROQ_API_KEY"),
    "huggingface": ("DEFAULT_HUGGINGFACE_API_KEY", "HUGGINGFACEHUB_API_TOKEN"),
}


def infer_provider(model: str) -> Optional[str]:
    """Resolve provider from the model catalog or common model ID prefixes."""
    for item in _BASE_MODEL_CATALOG:
        if item["id"] == model:
            return item["provider"]

    lower = model.lower()
    if lower.startswith("gemini-"):
        return "google"
    if lower.startswith(("gpt-", "o1", "o3", "o4")):
        return "openai"
    if lower.startswith("claude-"):
        return "anthropic"
    if lower.startswith(("llama", "mixtral", "gemma")):
        return "groq"
    if lower.startswith("huggingface/"):
        return "huggingface"
    if lower.startswith("ollama/"):
        return "ollama"
    return None


_infer_provider = infer_provider


def get_default_api_key(model_or_provider: str) -> str:
    """Return the server-configured default API key for a model or provider, if any."""
    if not model_or_provider:
        return ""
    provider = model_or_provider if model_or_provider in DEFAULT_KEY_ENV_VARS or model_or_provider == "ollama" else infer_provider(model_or_provider)
    if not provider:
        return ""
    for env_var in DEFAULT_KEY_ENV_VARS.get(provider, ()):
        value = os.environ.get(env_var, "").strip()
        if value:
            return value
    return ""


def has_default_api_key(model_or_provider: str) -> bool:
    """Return True if the model/provider works without a user-supplied API key."""
    provider = model_or_provider if model_or_provider in DEFAULT_KEY_ENV_VARS or model_or_provider == "ollama" else infer_provider(model_or_provider)
    if provider == "ollama":
        return True
    return bool(get_default_api_key(model_or_provider))


def model_catalog():
    """Return a list of available models along with default-key availability."""
    return [
        {**item, "has_default_key": has_default_api_key(item["provider"])}
        for item in _BASE_MODEL_CATALOG
    ]


def get_chat_model(model: str, api_key: str, temperature: float, max_tokens: int):
    """Return the selected chat model instance."""
    provider = _infer_provider(model)

    if provider == "openai":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(
            api_key=api_key,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(
            api_key=api_key,
            model=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    if provider == "google":
        from langchain_google_genai import ChatGoogleGenerativeAI

        resolved_model = DEPRECATED_GOOGLE_MODELS.get(model, model)
        return ChatGoogleGenerativeAI(
            model=resolved_model,
            google_api_key=api_key,
            temperature=temperature,
            max_output_tokens=max_tokens,
        )

    if provider == "groq":
        from langchain_groq import ChatGroq

        return ChatGroq(
            groq_api_key=api_key,
            model_name=model,
            temperature=temperature,
            max_tokens=max_tokens,
        )

    if provider == "huggingface":
        from langchain_huggingface import ChatHuggingFace, HuggingFaceEndpoint

        # HuggingFace chat models require an underlying text-generation endpoint
        endpoint = HuggingFaceEndpoint(
            repo_id=model,
            huggingfacehub_api_token=api_key,
            temperature=temperature,
            max_new_tokens=max_tokens,
        )
        return ChatHuggingFace(llm=endpoint)

    if provider == "ollama":
        from langchain_ollama import ChatOllama

        # Ollama runs locally; api_key may be unused
        return ChatOllama(model=model.split("/", 1)[-1], temperature=temperature)

    raise ValueError(f"Unsupported model: {model}")


def _format_docs(docs: List[Document]) -> str:
    formatted = []
    for doc in docs:
        source = Path(str(doc.metadata.get("source", "document"))).name
        page = doc.metadata.get("page")
        header = f"[{source}, p. {page}]" if page else f"[{source}]"
        formatted.append(f"{header}\n{doc.page_content}")
    return "\n\n".join(formatted)


def _serialize_sources(docs: List[Document]) -> List[Dict[str, object]]:
    sources: List[Dict[str, object]] = []
    for doc in docs:
        source = Path(str(doc.metadata.get("source", "document"))).name
        page = doc.metadata.get("page")
        snippet = doc.page_content.strip().replace("\n", " ")
        if len(snippet) > 240:
            snippet = snippet[:237].rstrip() + "..."
        sources.append({"source": source, "page": page, "snippet": snippet})
    return sources


def _to_langchain_history(history: Optional[List[Tuple[str, str]]]):
    messages = []
    for role, content in history or []:
        if role == "user":
            messages.append(HumanMessage(content=content))
        elif role == "assistant":
            messages.append(AIMessage(content=content))
    return messages


def _build_prompt(system_prompt: str) -> ChatPromptTemplate:
    return ChatPromptTemplate.from_messages(
        [
            (
                "system",
                system_prompt
                or "You are a helpful assistant. Use the given context to answer the user's question.",
            ),
            MessagesPlaceholder(variable_name="history", optional=True),
            (
                "human",
                "Here is the relevant context:\n\n{context}\n\n"
                "Question: {question}",
            ),
        ]
    )


def build_qa_chain(
    model: str,
    api_key: str,
    temperature: float,
    max_tokens: int,
    store_path: Path,
    system_prompt: str,
    top_k: int = 4,
):
    """Build a retrieval QA runnable chain with the given model and vectorstore."""
    if not api_key and infer_provider(model) != "ollama":
        raise ValueError("API key is required to build the chat model.")

    vectorstore = load_vectorstore(store_path)
    retriever = vectorstore.as_retriever(search_kwargs={"k": top_k})
    llm = get_chat_model(model, api_key, temperature, max_tokens)
    prompt = _build_prompt(system_prompt)

    return (
        {
            "question": itemgetter("query"),
            "context": itemgetter("query") | retriever | RunnableLambda(_format_docs),
            "history": lambda x: _to_langchain_history(x.get("history")),
        }
        | prompt
        | llm
        | StrOutputParser()
    )


def answer_with_sources(
    *,
    model: str,
    api_key: str,
    temperature: float,
    max_tokens: int,
    store_path: Path,
    system_prompt: str,
    query: str,
    top_k: int = 4,
    history: Optional[List[Tuple[str, str]]] = None,
) -> Tuple[str, List[Dict[str, object]]]:
    """Run RAG retrieval once and return both the generated answer and source citations."""
    if not api_key and infer_provider(model) != "ollama":
        raise ValueError("API key is required to build the chat model.")

    vectorstore = load_vectorstore(store_path)
    retriever = vectorstore.as_retriever(search_kwargs={"k": top_k})
    docs = retriever.invoke(query)

    llm = get_chat_model(model, api_key, temperature, max_tokens)
    prompt = _build_prompt(system_prompt)
    chain = prompt | llm | StrOutputParser()

    answer = chain.invoke(
        {
            "question": query,
            "context": _format_docs(docs),
            "history": _to_langchain_history(history),
        }
    )
    return answer, _serialize_sources(docs)
