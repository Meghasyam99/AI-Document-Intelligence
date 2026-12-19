import os
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .langchain_utils import DEPRECATED_GOOGLE_MODELS, model_catalog
from .models import Agent, ChatMessage

User = get_user_model()


class ChatWorkbenchTests(APITestCase):
    def setUp(self):
        self.user = User.objects.create_user(username="alice", password="secret-password-123")
        self.other = User.objects.create_user(username="bob", password="secret-password-123")
        self.client.force_authenticate(user=self.user)

    def test_models_catalog_uses_active_gemini_models(self):
        response = self.client.get("/api/models")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        ids = {item["id"] for item in response.json()}
        self.assertIn("gemini-3.5-flash-lite", ids)
        self.assertIn("gemini-3.8-flash", ids)
        self.assertNotIn("gemini-2.5-flash", ids)
        self.assertEqual(DEPRECATED_GOOGLE_MODELS["gemini-2.5-flash"], "gemini-3.5-flash-lite")

    def test_api_key_encryption_and_masking(self):
        agent = Agent(
            owner=self.user,
            name="Docs Bot",
            model="gemini-3.5-flash-lite",
            store_path="/tmp/fake-store",
        )
        agent.set_api_key("super-secret-key")
        agent.save()

        self.assertTrue(agent.api_key.startswith("enc:"))
        self.assertNotIn("super-secret-key", agent.api_key)
        self.assertEqual(agent.get_api_key(), "super-secret-key")

        res = self.client.get("/api/agents/")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        payload = res.json()[0]
        self.assertNotIn("api_key", payload)
        self.assertTrue(payload["has_api_key"])
        self.assertEqual(payload["top_k"], 4)

    def test_legacy_plaintext_key_remains_readable(self):
        agent = Agent.objects.create(
            owner=self.user,
            name="Legacy",
            model="gemini-3.5-flash-lite",
            api_key="legacy-plain-key",
            store_path="/tmp/legacy-store",
        )
        self.assertEqual(agent.get_api_key(), "legacy-plain-key")

    def test_partial_update_preserves_key_when_blank(self):
        agent = Agent(
            owner=self.user,
            name="Editable",
            model="gemini-3.5-flash-lite",
            store_path="/tmp/fake-store",
        )
        agent.set_api_key("original-key")
        agent.save()

        res = self.client.patch(
            f"/api/agents/{agent.id}/",
            {"name": "Renamed", "top_k": 7, "api_key": ""},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        agent.refresh_from_db()
        self.assertEqual(agent.name, "Renamed")
        self.assertEqual(agent.top_k, 7)
        self.assertEqual(agent.get_api_key(), "original-key")

    @patch("chat.views.answer_with_sources")
    def test_chat_persists_history_and_sources_with_isolation(self, mock_answer):
        mock_answer.return_value = (
            "Answer from docs",
            [{"source": "guide.pdf", "page": 2, "snippet": "Important snippet"}],
        )
        agent = Agent(
            owner=self.user,
            name="Reader",
            model="gemini-3.5-flash-lite",
            top_k=5,
            store_path="/tmp/fake-store",
        )
        agent.set_api_key("test-key")
        agent.save()

        res = self.client.post(
            "/api/chat",
            {"agent_id": str(agent.id), "message": "What does the guide say?"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertEqual(data["answer"], "Answer from docs")
        self.assertEqual(len(data["sources"]), 1)
        self.assertEqual(data["sources"][0]["page"], 2)

        # Second turn receives first turn in history
        self.client.post(
            "/api/chat",
            {"agent_id": str(agent.id), "message": "Tell me more"},
            format="json",
        )
        second_call_kwargs = mock_answer.call_args.kwargs
        self.assertEqual(second_call_kwargs["top_k"], 5)
        self.assertEqual(
            second_call_kwargs["history"],
            [("user", "What does the guide say?"), ("assistant", "Answer from docs")],
        )

        # History endpoint lists persisted messages
        hist_res = self.client.get(f"/api/agents/{agent.id}/history/")
        self.assertEqual(hist_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(hist_res.json()), 4)

        # Another user cannot read or delete this agent's history
        self.client.force_authenticate(user=self.other)
        forbidden = self.client.get(f"/api/agents/{agent.id}/history/")
        self.assertEqual(forbidden.status_code, status.HTTP_404_NOT_FOUND)

        # Owner can clear history
        self.client.force_authenticate(user=self.user)
        cleared = self.client.delete(f"/api/agents/{agent.id}/history/")
        self.assertEqual(cleared.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(ChatMessage.objects.filter(agent=agent).count(), 0)

    def test_models_catalog_reports_default_key_availability_without_exposing_secret(self):
        with patch.dict(os.environ, {"DEFAULT_GOOGLE_API_KEY": "server-gemini-secret"}, clear=False):
            os.environ.pop("DEFAULT_OPENAI_API_KEY", None)
            os.environ.pop("OPENAI_API_KEY", None)
            res = self.client.get("/api/models")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        body = res.json()
        by_id = {item["id"]: item for item in body}
        self.assertTrue(by_id["gemini-3.5-flash-lite"]["has_default_key"])
        self.assertFalse(by_id["gpt-4o"]["has_default_key"])
        self.assertNotIn("server-gemini-secret", str(body))

    @patch("chat.views.build_vectorstore", return_value=(None, "/tmp/default-key-store"))
    def test_create_agent_without_key_uses_default_only_when_configured(self, _mock_vs):
        from django.core.files.uploadedfile import SimpleUploadedFile
        from .models import UploadedDocument

        doc = UploadedDocument.objects.create(
            owner=self.user,
            name="notes.txt",
            file=SimpleUploadedFile("notes.txt", b"hello world"),
        )

        # Without a default key for OpenAI, creating without api_key fails
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("DEFAULT_OPENAI_API_KEY", None)
            os.environ.pop("OPENAI_API_KEY", None)
            bad_res = self.client.post(
                "/api/agents/",
                {"name": "OpenAI NoKey", "model": "gpt-4o", "document_ids": [doc.id]},
                format="json",
            )
            self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        # With a default key for Google, creating without api_key succeeds
        with patch.dict(os.environ, {"DEFAULT_GOOGLE_API_KEY": "server-gemini-secret"}, clear=False):
            ok_res = self.client.post(
                "/api/agents/",
                {"name": "Gemini DefaultKey", "model": "gemini-3.5-flash-lite", "document_ids": [doc.id]},
                format="json",
            )
            self.assertEqual(ok_res.status_code, status.HTTP_201_CREATED)
            data = ok_res.json()
            self.assertFalse(data["has_api_key"])
            self.assertTrue(data["uses_default_key"])

    @patch("chat.views.answer_with_sources")
    def test_chat_falls_back_to_server_default_api_key(self, mock_answer):
        mock_answer.return_value = ("Default key answer", [])
        agent = Agent.objects.create(
            owner=self.user,
            name="Site Default Bot",
            model="gemini-3.5-flash-lite",
            store_path="/tmp/fake-store",
        )
        with patch.dict(os.environ, {"DEFAULT_GOOGLE_API_KEY": "server-gemini-secret"}, clear=False):
            res = self.client.post(
                "/api/chat",
                {"agent_id": str(agent.id), "message": "Hello!"},
                format="json",
            )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.json()["answer"], "Default key answer")
        self.assertEqual(mock_answer.call_args.kwargs["api_key"], "server-gemini-secret")

    @patch("chat.views.build_vectorstore", return_value=(None, "/tmp/demo-store"))
    def test_demo_login_provisions_sample_doc_and_agent(self, _mock_vs):
        self.client.force_authenticate(user=None)
        res = self.client.post("/api/auth/demo")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        data = res.json()
        self.assertIn("access", data)
        self.assertIn("demo_agent_id", data)
        self.assertEqual(data["user"]["username"], "demo_reviewer")
        self.assertTrue(Agent.objects.filter(id=data["demo_agent_id"]).exists())
