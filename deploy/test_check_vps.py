"""Regression checks for deploy readiness using synthetic environments only."""
import contextlib
import importlib.util
import io
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec = importlib.util.spec_from_file_location("check_vps", Path(__file__).with_name("check-vps.py"))
check_vps = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check_vps)


class DeployReadinessTest(unittest.TestCase):
    def check(self, *, changed_key=False, missing_ai=False, missing_worker_storage=False):
        common = {
            "DATABASE_URL": "postgresql://synthetic", "REDIS_URL": "redis://synthetic",
            "SENSITIVE_DATA_ENCRYPTION_KEY": "a" * 64,
            "TWILIO_ACCOUNT_SID": "synthetic-account", "TWILIO_AUTH_TOKEN": "synthetic-secret",
            "TWILIO_WHATSAPP_FROM": "whatsapp:+15673812105", "OPENAI_API_KEY": "synthetic-ai",
            "TWILIO_STATUS_CALLBACK_URL": check_vps.CALLBACK,
        }
        common.update({"TWILIO_TEMPLATE_" + suffix: "HX" + "0" * 32 for suffix in check_vps.TEMPLATES})
        web = {**common, **{key: "synthetic" for key in ["SESSION_SECRET", "R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]},
               **{key: check_vps.BASE for key in ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_API_BASE_URL", "NEXT_PUBLIC_SITE_URL"]},
               "TWILIO_WEBHOOK_URL": check_vps.CALLBACK, "TWILIO_VALIDATE_SIGNATURE": "true",
               "DOCUMENT_STORAGE_DRIVER": "r2", "EMAIL_PROVIDER": "resend", "RESEND_API_KEY": "synthetic-email", "EMAIL_FROM": "test@example.invalid"}
        worker = {**common, **{key: web[key] for key in ["DOCUMENT_STORAGE_DRIVER", "R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]}}
        if missing_worker_storage:
            worker["R2_SECRET_ACCESS_KEY"] = ""
        if missing_ai:
            web["OPENAI_API_KEY"] = worker["OPENAI_API_KEY"] = ""
        postgres = {"POSTGRES_DB": "synthetic", "POSTGRES_USER": "synthetic", "POSTGRES_PASSWORD": "synthetic-db"}
        config = {"services": {key: {"environment": value} for key, value in {"web": web, "worker": worker, "postgres": postgres, "redis": {"REDIS_PASSWORD": "synthetic-redis"}}.items()}}
        previous_web = {**web, "SENSITIVE_DATA_ENCRYPTION_KEY": "b" * 64 if changed_key else web["SENSITIVE_DATA_ENCRYPTION_KEY"]}
        previous = [{"Config": {"Env": [f"{k}={v}" for k, v in values.items()]}} for values in [postgres, previous_web]]
        with tempfile.TemporaryDirectory() as directory:
            env_path = Path(directory) / ".env"
            env_path.write_text("# synthetic fixture\n", encoding="utf-8")
            output = io.StringIO()
            with patch.object(check_vps, "run_json", side_effect=[config, previous]), patch("sys.argv", ["check-vps.py", "--config-only", "--preserve-existing", "--env-file", str(env_path)]), contextlib.redirect_stdout(output):
                code = check_vps.main()
        self.assertNotIn("synthetic-secret", output.getvalue())
        self.assertNotIn("synthetic-ai", output.getvalue())
        return code, output.getvalue()

    def test_missing_legal_identity_only_warns(self):
        code, output = self.check()
        self.assertEqual(code, 0)
        self.assertIn("3 aviso(s) não bloqueante(s)", output)

    def test_changed_clinical_key_still_blocks(self):
        code, output = self.check(changed_key=True)
        self.assertEqual(code, 1)
        self.assertIn("PENDENTE — Preservação: chave clínica original", output)

    def test_missing_technical_credentials_still_blocks(self):
        code, output = self.check(missing_ai=True)
        self.assertEqual(code, 1)
        self.assertIn("PENDENTE — web: OPENAI_API_KEY", output)

    def test_audio_worker_without_storage_blocks(self):
        code, output = self.check(missing_worker_storage=True)
        self.assertEqual(code, 1)
        self.assertIn("PENDENTE — worker: R2_SECRET_ACCESS_KEY", output)


if __name__ == "__main__":
    unittest.main()
