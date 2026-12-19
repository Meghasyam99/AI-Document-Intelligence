from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .langchain_utils import has_default_api_key
from .models import Agent, ChatMessage, UploadedDocument

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])

    class Meta:
        model = User
        fields = ("id", "username", "email", "password")
        extra_kwargs = {"email": {"required": False, "allow_blank": True}}

    def validate_username(self, value):
        if User.objects.filter(username=value).exists():
            raise serializers.ValidationError("Username already taken.")
        return value

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["username"],
            email=validated_data.get("email") or "",
            password=validated_data["password"],
        )


class UploadedDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = UploadedDocument
        fields = ["id", "name", "file", "created_at"]
        read_only_fields = ["id", "created_at", "name"]


class AgentSerializer(serializers.ModelSerializer):
    documents = UploadedDocumentSerializer(many=True, read_only=True)
    has_api_key = serializers.SerializerMethodField()
    uses_default_key = serializers.SerializerMethodField()

    class Meta:
        model = Agent
        fields = [
            "id",
            "name",
            "model",
            "temperature",
            "max_tokens",
            "top_k",
            "system_prompt",
            "has_api_key",
            "uses_default_key",
            "store_path",
            "documents",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "store_path",
            "documents",
            "has_api_key",
            "uses_default_key",
            "created_at",
            "updated_at",
        ]

    def get_has_api_key(self, obj: Agent) -> bool:
        return bool(obj.get_api_key())

    def get_uses_default_key(self, obj: Agent) -> bool:
        return not bool(obj.get_api_key()) and has_default_api_key(obj.model)


class AgentCreateSerializer(serializers.Serializer):
    name = serializers.CharField()
    model = serializers.CharField(default="gemini-3.5-flash-lite")
    temperature = serializers.FloatField(default=0.2)
    max_tokens = serializers.IntegerField(default=512)
    top_k = serializers.IntegerField(default=4, min_value=1, max_value=20, required=False)
    system_prompt = serializers.CharField(allow_blank=True, required=False, default="")
    api_key = serializers.CharField(write_only=True, required=False, allow_blank=True, default="")
    document_ids = serializers.ListField(
        child=serializers.IntegerField(), allow_empty=False, required=True
    )

    def validate(self, attrs):
        raw_key = (attrs.get("api_key") or "").strip()
        model = attrs.get("model", "")
        if not raw_key and not has_default_api_key(model):
            raise serializers.ValidationError(
                {"api_key": "An API key is required for this model because no site default key is configured."}
            )
        attrs["api_key"] = raw_key
        return attrs

    def validate_document_ids(self, value):
        request = self.context["request"]
        docs = UploadedDocument.objects.filter(id__in=value, owner=request.user)
        if docs.count() != len(set(value)):
            raise serializers.ValidationError("One or more documents do not belong to you.")
        return value


class AgentUpdateSerializer(serializers.Serializer):
    name = serializers.CharField(required=False)
    model = serializers.CharField(required=False)
    temperature = serializers.FloatField(required=False)
    max_tokens = serializers.IntegerField(required=False)
    top_k = serializers.IntegerField(required=False, min_value=1, max_value=20)
    system_prompt = serializers.CharField(required=False, allow_blank=True)
    api_key = serializers.CharField(required=False, allow_blank=True)
    document_ids = serializers.ListField(
        child=serializers.IntegerField(), allow_empty=True, required=False
    )

    def validate_document_ids(self, value):
        request = self.context["request"]
        docs = UploadedDocument.objects.filter(id__in=value, owner=request.user)
        if docs.count() != len(set(value)):
            raise serializers.ValidationError("One or more documents do not belong to you.")
        return value


class ChatMessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ChatMessage
        fields = ["id", "role", "content", "sources", "created_at"]
        read_only_fields = fields


class ChatRequestSerializer(serializers.Serializer):
    agent_id = serializers.UUIDField()
    message = serializers.CharField()
    api_key = serializers.CharField(required=False, allow_blank=False)
