import shutil
from pathlib import Path

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.files.base import ContentFile
from django.shortcuts import get_object_or_404
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import UserRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from .langchain_utils import (
    answer_with_sources,
    build_vectorstore,
    get_default_api_key,
    infer_provider,
    invalidate_vectorstore_cache,
    model_catalog,
)
from .models import Agent, ChatMessage, UploadedDocument
from .serializers import (
    AgentCreateSerializer,
    AgentSerializer,
    AgentUpdateSerializer,
    ChatMessageSerializer,
    ChatRequestSerializer,
    RegisterSerializer,
    UploadedDocumentSerializer,
)

User = get_user_model()


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": {"id": user.id, "username": user.username, "email": user.email},
                "access": str(refresh.access_token),
                "refresh": str(refresh),
            },
            status=status.HTTP_201_CREATED,
        )


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({"id": user.id, "username": user.username, "email": user.email})


class DocumentViewSet(viewsets.ModelViewSet):
    serializer_class = UploadedDocumentSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser]

    def get_queryset(self):
        return UploadedDocument.objects.filter(owner=self.request.user).order_by("-created_at")

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user, name=serializer.validated_data["file"].name)


class AgentViewSet(viewsets.ModelViewSet):
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return Agent.objects.filter(owner=self.request.user).prefetch_related("documents")

    def get_serializer_class(self):
        if self.action == "create":
            return AgentCreateSerializer
        if self.action in ["partial_update", "update"]:
            return AgentUpdateSerializer
        return AgentSerializer

    def list(self, request, *args, **kwargs):
        serializer = AgentSerializer(self.get_queryset(), many=True)
        return Response(serializer.data)

    def retrieve(self, request, *args, **kwargs):
        agent = self.get_object()
        serializer = AgentSerializer(agent)
        return Response(serializer.data)

    def create(self, request, *args, **kwargs):
        serializer = AgentCreateSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        docs = list(
            UploadedDocument.objects.filter(id__in=serializer.validated_data["document_ids"], owner=request.user)
        )
        agent = Agent(
            owner=request.user,
            name=serializer.validated_data["name"],
            model=serializer.validated_data["model"],
            temperature=serializer.validated_data["temperature"],
            max_tokens=serializer.validated_data["max_tokens"],
            top_k=serializer.validated_data.get("top_k", 4),
            system_prompt=serializer.validated_data.get("system_prompt", ""),
            store_path="",  # set after vectorstore build
        )
        raw_key = serializer.validated_data.get("api_key", "").strip()
        if raw_key:
            agent.set_api_key(raw_key)
        agent.save()
        agent.documents.set(docs)
        file_paths = [Path(doc.file.path) for doc in docs]
        _, store_path = build_vectorstore(file_paths, user_id=request.user.id, agent_id=agent.id)
        agent.store_path = str(store_path)
        agent.save(update_fields=["store_path"])
        return Response(AgentSerializer(agent).data, status=status.HTTP_201_CREATED)

    def partial_update(self, request, *args, **kwargs):
        agent = self.get_object()
        serializer = AgentUpdateSerializer(data=request.data, partial=True, context={"request": request})
        serializer.is_valid(raise_exception=True)

        data = serializer.validated_data
        docs_changed = False

        if "name" in data:
            agent.name = data["name"]
        if "model" in data:
            agent.model = data["model"]
        if "temperature" in data:
            agent.temperature = data["temperature"]
        if "max_tokens" in data:
            agent.max_tokens = data["max_tokens"]
        if "top_k" in data:
            agent.top_k = data["top_k"]
        if "system_prompt" in data:
            agent.system_prompt = data["system_prompt"]
        if "api_key" in data and data["api_key"].strip():
            agent.set_api_key(data["api_key"])

        if "document_ids" in data:
            docs = list(UploadedDocument.objects.filter(id__in=data["document_ids"], owner=request.user))
            agent.documents.set(docs)
            docs_changed = True

        if docs_changed:
            file_paths = [Path(doc.file.path) for doc in agent.documents.all()]
            # Rebuild vectorstore because docs changed
            self._safe_remove_store(agent.store_path)
            if file_paths:
                _, store_path = build_vectorstore(file_paths, user_id=request.user.id, agent_id=agent.id)
                agent.store_path = str(store_path)
            else:
                agent.store_path = ""

        agent.save()
        return Response(AgentSerializer(agent).data)

    def destroy(self, request, *args, **kwargs):
        agent = self.get_object()
        store_path = agent.store_path
        agent.delete()
        self._safe_remove_store(store_path)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def rebuild(self, request, pk=None):
        agent = self.get_object()
        docs = list(agent.documents.all())
        if not docs:
            return Response({"detail": "Agent has no documents."}, status=status.HTTP_400_BAD_REQUEST)

        file_paths = [Path(doc.file.path) for doc in docs]
        self._safe_remove_store(agent.store_path)
        _, store_path = build_vectorstore(file_paths, user_id=request.user.id, agent_id=agent.id)
        agent.store_path = str(store_path)
        agent.save(update_fields=["store_path"])
        return Response(AgentSerializer(agent).data)

    @action(detail=True, methods=["post"])
    def reset_kb(self, request, pk=None):
        """
        Clears the agent's knowledge base and unlinks all documents.
        """
        agent = self.get_object()
        self._safe_remove_store(agent.store_path)
        agent.store_path = ""
        agent.documents.clear()
        agent.save(update_fields=["store_path"])
        return Response(AgentSerializer(agent).data)

    @action(detail=True, methods=["get", "delete"])
    def history(self, request, pk=None):
        """Fetch or clear persisted chat history for an agent."""
        agent = self.get_object()
        qs = ChatMessage.objects.filter(owner=request.user, agent=agent)
        if request.method == "DELETE":
            qs.delete()
            return Response(status=status.HTTP_204_NO_CONTENT)
        return Response(ChatMessageSerializer(qs, many=True).data)

    @staticmethod
    def _safe_remove_store(path_str: str):
        if not path_str:
            return
        path = Path(path_str)
        invalidate_vectorstore_cache(path)
        if path.exists() and path.is_dir():
            shutil.rmtree(path, ignore_errors=True)


class DefaultKeyChatThrottle(UserRateThrottle):
    """Rate-limit chat requests that rely on the server's default API key."""

    scope = "chat_default_key"

    def allow_request(self, request, view):
        data = request.data if isinstance(request.data, dict) else {}
        if (data.get("api_key") or "").strip():
            return True
        agent_id = data.get("agent_id")
        if agent_id and request.user and request.user.is_authenticated:
            agent = Agent.objects.filter(id=agent_id, owner=request.user).only("api_key").first()
            if agent and agent.get_api_key():
                return True
        return super().allow_request(request, view)


class ChatView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_classes = [DefaultKeyChatThrottle]

    def post(self, request):
        serializer = ChatRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        agent = get_object_or_404(Agent, id=data["agent_id"], owner=request.user)
        provided_key = data.get("api_key")
        api_key = provided_key or agent.get_api_key() or get_default_api_key(agent.model)
        if not api_key and infer_provider(agent.model) != "ollama":
            return Response(
                {"detail": "Agent is missing an API key and no site default key is configured for this model."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not agent.store_path:
            return Response({"detail": "Agent has no vectorstore."}, status=status.HTTP_400_BAD_REQUEST)
        # optionally persist a newly provided key
        if provided_key and provided_key != agent.get_api_key():
            agent.set_api_key(provided_key)
            agent.save(update_fields=["api_key"])

        recent_messages = list(
            ChatMessage.objects.filter(owner=request.user, agent=agent).order_by("-created_at", "-id")[:10]
        )
        history_pairs = [(m.role, m.content) for m in reversed(recent_messages)]

        try:
            answer, sources = answer_with_sources(
                model=agent.model,
                api_key=api_key,
                temperature=agent.temperature,
                max_tokens=agent.max_tokens,
                store_path=Path(agent.store_path),
                system_prompt=agent.system_prompt,
                query=data["message"],
                top_k=agent.top_k,
                history=history_pairs,
            )
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        ChatMessage.objects.create(
            owner=request.user,
            agent=agent,
            role="user",
            content=data["message"],
        )
        ChatMessage.objects.create(
            owner=request.user,
            agent=agent,
            role="assistant",
            content=answer,
            sources=sources,
        )

        return Response(
            {
                "answer": answer,
                "sources": sources,
                "agent_id": str(agent.id),
                "vectorstore": agent.store_path,
            }
        )


class ModelListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(model_catalog())


class LoginView(TokenObtainPairView):
    permission_classes = [AllowAny]


class RefreshView(TokenRefreshView):
    permission_classes = [AllowAny]


DEMO_SAMPLE_DOC_CONTENT = b"""PrepDoc AI - Fresher Interview & Architecture Guide

1. How This RAG Application Works
PrepDoc AI is a Retrieval-Augmented Generation (RAG) web application built with Django REST Framework, LangChain, FAISS, and React (TypeScript + Tailwind CSS).
- Document Ingestion: Users upload PDF, DOCX, TXT, or Markdown files. Text is split into overlapping chunks with RecursiveCharacterTextSplitter.
- Vector Indexing: Chunks are embedded with SentenceTransformers (all-MiniLM-L6-v2) and stored in an isolated per-agent FAISS vector store.
- Grounded Retrieval: When a user asks a question, the top-k most relevant chunks are retrieved and passed to the selected LLM (Gemini, OpenAI, Anthropic, Groq, HuggingFace, or Ollama) along with conversation history.
- Source Citations: Every answer includes the exact source filename, page number (for PDFs), and text snippet so users can verify the response.

2. Key Fresher Interview Talking Points
- Security: User-supplied API keys are encrypted at rest using Fernet derived from Django's SECRET_KEY, and never returned in API responses.
- Site Default Key + Rate Limiting: Visitors can try the app immediately using a server-side default API key stored in backend/.env, protected by DRF per-user rate throttling.
- Data Isolation: Every document, agent, vector store, and chat history is strictly scoped to its authenticated owner.
"""


class DemoLoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        user, created = User.objects.get_or_create(
            username="demo_reviewer",
            defaults={"email": "demo@prepdoc.ai"},
        )
        if created:
            user.set_unusable_password()
            user.save()

        doc = UploadedDocument.objects.filter(owner=user).first()
        if not doc:
            doc = UploadedDocument.objects.create(
                owner=user,
                name="Fresher_Interview_Prep_Guide.txt",
                file=ContentFile(DEMO_SAMPLE_DOC_CONTENT, name="Fresher_Interview_Prep_Guide.txt"),
            )

        agent = Agent.objects.filter(owner=user).first()
        if not agent:
            agent = Agent.objects.create(
                owner=user,
                name="Interview Prep Assistant",
                model="gemini-3.5-flash-lite",
                temperature=0.2,
                max_tokens=512,
                top_k=4,
                system_prompt=(
                    "You are an interview and study copilot for freshers. "
                    "Answer clearly using the uploaded documents and cite the relevant points."
                ),
                store_path="",
            )
            agent.documents.set([doc])
            _, store_path = build_vectorstore(
                [Path(doc.file.path)], user_id=user.id, agent_id=agent.id
            )
            agent.store_path = str(store_path)
            agent.save(update_fields=["store_path"])

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": {"id": user.id, "username": user.username, "email": user.email},
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "demo_agent_id": str(agent.id),
            },
            status=status.HTTP_200_OK,
        )
