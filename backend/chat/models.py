import base64
import hashlib
import uuid

from cryptography.fernet import Fernet, InvalidToken
from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import models

User = get_user_model()
_ENC_PREFIX = "enc:"


def _get_fernet() -> Fernet:
    """Derive a deterministic Fernet key from Django SECRET_KEY."""
    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    return Fernet(base64.urlsafe_b64encode(digest))


class UploadedDocument(models.Model):
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="documents")
    name = models.CharField(max_length=255)
    file = models.FileField(upload_to="uploads/")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return self.name


class Agent(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="agents")
    name = models.CharField(max_length=255)
    model = models.CharField(max_length=255, default="gemini-3.5-flash-lite")
    temperature = models.FloatField(default=0.2)
    max_tokens = models.IntegerField(default=512)
    top_k = models.PositiveIntegerField(default=4)
    system_prompt = models.TextField(blank=True, default="")
    api_key = models.CharField(max_length=512, blank=True, default="")
    store_path = models.CharField(max_length=512)
    documents = models.ManyToManyField(UploadedDocument, related_name="agents", blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def set_api_key(self, raw_key: str) -> None:
        """Encrypt and store an API key."""
        cleaned = (raw_key or "").strip()
        if not cleaned:
            self.api_key = ""
            return
        token = _get_fernet().encrypt(cleaned.encode("utf-8")).decode("utf-8")
        self.api_key = f"{_ENC_PREFIX}{token}"

    def get_api_key(self) -> str:
        """Return the decrypted API key, supporting legacy plaintext rows."""
        stored = self.api_key or ""
        if not stored:
            return ""
        if not stored.startswith(_ENC_PREFIX):
            return stored
        token = stored[len(_ENC_PREFIX) :].encode("utf-8")
        try:
            return _get_fernet().decrypt(token).decode("utf-8")
        except InvalidToken:
            return ""

    def __str__(self) -> str:
        return self.name


class ChatMessage(models.Model):
    ROLE_CHOICES = [
        ("user", "User"),
        ("assistant", "Assistant"),
    ]

    owner = models.ForeignKey(User, on_delete=models.CASCADE, related_name="chat_messages")
    agent = models.ForeignKey(Agent, on_delete=models.CASCADE, related_name="messages")
    role = models.CharField(max_length=16, choices=ROLE_CHOICES)
    content = models.TextField()
    sources = models.JSONField(default=list, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"{self.agent.name} ({self.role})"
