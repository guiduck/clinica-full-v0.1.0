#!/usr/bin/env python3
"""Read-only production diagnostics. Never prints environment values or raw errors."""
import argparse
import base64
import binascii
import json
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / "apps" / "web"
BASE = "https://clinica-full.gfig.space"
CALLBACK = BASE + "/api/webhooks/twilio/whatsapp"
TEMPLATES = ["PATIENT_WELCOME", "APPOINTMENT_CONFIRMATION", "APPOINTMENT_REMINDER", "APPOINTMENT_RESCHEDULED", "APPOINTMENT_CANCELED", "BIRTHDAY_GREETING", "PERSONAL_MESSAGE"]


def run_json(command):
    result = subprocess.run(command, capture_output=True, text=True, check=False, timeout=30)
    if result.returncode:
        raise ValueError("command failed")
    return json.loads(result.stdout)


def environment(container):
    return dict(item.split("=", 1) for item in container["Config"].get("Env", []) if "=" in item)


def key_valid(raw):
    if re.fullmatch(r"[a-fA-F0-9]{64}", raw):
        return True
    try:
        return len(base64.b64decode(raw, validate=True)) == 32
    except (ValueError, binascii.Error):
        return False


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", default=str(APP / ".env"))
    parser.add_argument("--config-only", action="store_true", help="Check Compose configuration without starting containers")
    parser.add_argument("--preserve-existing", action="store_true", help="Refuse changed database credentials or clinical encryption key during updates")
    args = parser.parse_args()
    env_file = Path(args.env_file).resolve()
    containers = None
    preserved_checks = []
    print("Arquivo solicitado:", env_file)
    print("Arquivo existente e não vazio:", "SIM" if env_file.is_file() and env_file.stat().st_size else "NÃO")
    if args.config_only:
        if not env_file.is_file() or not env_file.stat().st_size:
            print("PARE: localize o ambiente original. Nenhum arquivo foi criado.")
            return 1
        data = run_json(["docker", "compose", "-f", str(APP / "docker-compose.prod.yml"), "--env-file", str(env_file), "config", "--format", "json"])
        web = data["services"]["web"]["environment"]
        worker = data["services"]["worker"]["environment"]
        for service, fields in [("postgres", ["POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD"]), ("redis", ["REDIS_PASSWORD"])]:
            if not all(data["services"][service]["environment"].get(key) for key in fields):
                print("PENDENTE — credenciais de", service)
                return 1
        if args.preserve_existing:
            previous = run_json(["docker", "inspect", "clinica-agil-postgres-1", "clinica-agil-web-1"])
            previous_postgres, previous_web = (environment(container) for container in previous)
            for key in ["POSTGRES_DB", "POSTGRES_USER", "POSTGRES_PASSWORD"]:
                preserved_checks.append(("Preservação: " + key, data["services"]["postgres"]["environment"].get(key) == previous_postgres.get(key)))
            preserved_checks.append(("Preservação: chave clínica original", bool(previous_web.get("SENSITIVE_DATA_ENCRYPTION_KEY")) and (web.get("SENSITIVE_DATA_ENCRYPTION_KEY") or "").strip() == previous_web["SENSITIVE_DATA_ENCRYPTION_KEY"].strip()))
    else:
        containers = run_json(["docker", "inspect", "clinica-agil-web-1", "clinica-agil-worker-1"])
        labels = containers[0]["Config"].get("Labels", {})
        print("Diretório registrado pelo Compose:", labels.get("com.docker.compose.project.working_dir", "não registrado"))
        print("Arquivo registrado pelo Compose:", labels.get("com.docker.compose.project.environment_file") or "não registrado; confira o diretório acima")
        web, worker = (environment(container) for container in containers)

    pending = 0
    warnings = 0

    def check(label, ok):
        nonlocal pending
        print(("OK" if ok else "PENDENTE") + " — " + label)
        pending += not ok

    def warn(label, ok):
        nonlocal warnings
        print(("OK" if ok else "AVISO") + " — " + label)
        warnings += not ok

    for label, ok in preserved_checks:
        check(label, ok)

    if containers is not None:
        for service, container in zip(["web", "worker"], containers):
            check(service + ": container em execução", container.get("State", {}).get("Running") is True)
        ffmpeg = subprocess.run(["docker", "exec", "clinica-agil-worker-1", "ffmpeg", "-version"], capture_output=True, check=False, timeout=10)
        check("worker: FFmpeg disponível", ffmpeg.returncode == 0)
        ffprobe = subprocess.run(["docker", "exec", "clinica-agil-worker-1", "ffprobe", "-version"], capture_output=True, check=False, timeout=10)
        check("worker: FFprobe disponível", ffprobe.returncode == 0)

    for service, values in [("web", web), ("worker", worker)]:
        for key in ["DATABASE_URL", "REDIS_URL", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "OPENAI_API_KEY"]:
            check(service + ": " + key, bool((values.get(key) or "").strip()))
        check(service + ": formato da chave sensível", key_valid(values.get("SENSITIVE_DATA_ENCRYPTION_KEY") or ""))
        check(service + ": remetente próprio", values.get("TWILIO_WHATSAPP_FROM") == "whatsapp:+15673812105")
        for suffix in TEMPLATES:
            name = "TWILIO_TEMPLATE_" + suffix
            check(service + ": " + name, bool(re.fullmatch(r"HX[a-fA-F0-9]{32}", values.get(name) or "")))
    for key in ["DATABASE_URL", "REDIS_URL", "SENSITIVE_DATA_ENCRYPTION_KEY", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_WHATSAPP_FROM", "OPENAI_API_KEY"]:
        check("web/worker: " + key + " coincide", bool(web.get(key)) and web.get(key) == worker.get(key))
    for key in ["SESSION_SECRET", "R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]:
        check("web: " + key, bool((web.get(key) or "").strip()))
    for key in ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"]:
        check("worker: " + key, bool((worker.get(key) or "").strip()))
        check("web/worker: " + key + " coincide", bool(web.get(key)) and web.get(key) == worker.get(key))
    legal_name = (web.get("LEGAL_OPERATOR_NAME") or "").strip()
    warn("web: responsável jurídico sem texto de exemplo", len(legal_name) > 2 and legal_name.casefold() not in ["nome completo ou razão social", "nome completo", "razão social", "seu nome", "seu nome ou razão social"])
    legal_document = re.sub(r"\D", "", web.get("LEGAL_OPERATOR_DOCUMENT") or "")
    warn("web: CPF/CNPJ do responsável preenchido", len(legal_document) in [11, 14])
    legal_email = (web.get("LEGAL_PRIVACY_EMAIL") or "").strip()
    warn("web: e-mail de privacidade sem exemplo", bool(re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", legal_email)) and not legal_email.lower().endswith(("@example.com", "@exemplo.com", "@seudominio.com", ".invalid")))
    for key in ["NEXT_PUBLIC_APP_URL", "NEXT_PUBLIC_API_BASE_URL", "NEXT_PUBLIC_SITE_URL"]:
        check("web: " + key, web.get(key) == BASE)
    for key in ["TWILIO_WEBHOOK_URL", "TWILIO_STATUS_CALLBACK_URL"]:
        check("web: " + key, web.get(key) == CALLBACK)
    check("worker: callback de status", worker.get("TWILIO_STATUS_CALLBACK_URL") == CALLBACK)
    check("web: assinatura Twilio habilitada", web.get("TWILIO_VALIDATE_SIGNATURE") == "true")
    check("web: armazenamento R2", web.get("DOCUMENT_STORAGE_DRIVER") == "r2")
    check("worker: armazenamento R2", worker.get("DOCUMENT_STORAGE_DRIVER") == "r2")
    email_key = {"resend": "RESEND_API_KEY", "sendgrid": "SENDGRID_API_KEY"}.get((web.get("EMAIL_PROVIDER") or "").lower())
    check("web: e-mail transacional", bool(email_key and web.get(email_key) and web.get("EMAIL_FROM")))
    print(f"{pending} pendência(s) técnica(s); {warnings} aviso(s) não bloqueante(s). Nenhum segredo foi exibido; nenhuma mensagem foi enviada.")
    print("Presença/configuração não comprova autenticação ou entrega nos provedores.")
    return 1 if pending else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError):
        print("Não foi possível consultar a configuração. Confira Docker, permissões e o caminho do arquivo; nenhum valor secreto foi exibido.")
        raise SystemExit(1)
