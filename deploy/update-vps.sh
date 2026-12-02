#!/usr/bin/env bash
set -Eeuo pipefail
umask 077
STAGE=prevalidacao
trap 'echo "Atualização interrompida na etapa: $STAGE. Confira o erro acima antes de continuar; nenhum volume foi removido." >&2' ERR

ROOT=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
APP="$ROOT/apps/web"
ENV_FILE="$APP/.env"
CHECK_ONLY=false
while (($#)); do
  case "$1" in
    --env-file) ENV_FILE=${2:?Informe o caminho do ambiente existente}; shift 2 ;;
    --check) CHECK_ONLY=true; shift ;;
    --help) echo "Uso: bash deploy/update-vps.sh [--env-file /caminho/existente] [--check]"; exit 0 ;;
    *) echo "Opção desconhecida. Use --help." >&2; exit 1 ;;
  esac
done

if [[ ! -s "$ENV_FILE" ]]; then
  echo "PARE: o arquivo de ambiente não existe ou está vazio: $ENV_FILE" >&2
  echo "Execute python3 deploy/check-vps.py para conferir o diretório registrado no container." >&2
  echo "Não crie um ambiente vazio nem substitua a chave clínica." >&2
  exit 1
fi
ENV_FILE=$(realpath -- "$ENV_FILE")
python3 "$ROOT/deploy/check-vps.py" --config-only --preserve-existing --env-file "$ENV_FILE"
if $CHECK_ONLY; then
  echo "Pré-validação concluída. Nenhum backup, build ou deploy executado."
  exit 0
fi

cd "$APP"
COMPOSE=(docker compose --parallel 1 -f "$APP/docker-compose.prod.yml" --env-file "$ENV_FILE")
STAGE=backup
BACKUP_DIR="${CLINICA_BACKUP_DIR:-$HOME/backups/clinica-full}/$(date -u +%Y%m%d-%H%M%S)"
mkdir -p -- "$BACKUP_DIR"
cp -- "$ENV_FILE" "$BACKUP_DIR/env.backup"
chmod 600 "$BACKUP_DIR/env.backup"
"${COMPOSE[@]}" exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP_DIR/database.dump"
test -s "$BACKUP_DIR/database.dump"
"${COMPOSE[@]}" exec -T postgres pg_restore --list < "$BACKUP_DIR/database.dump" > /dev/null
echo "Backup conferido: $BACKUP_DIR"

# Build before recreating: a compilation error leaves the running app in place.
STAGE=build
"${COMPOSE[@]}" build
STAGE=aplicacao
"${COMPOSE[@]}" up -d
"${COMPOSE[@]}" ps -a
curl --fail --show-error --silent --retry 30 --retry-delay 2 --retry-all-errors --max-time 10 --retry-max-time 120 \
  https://clinica-full.gfig.space/api/health
printf '\n'
STAGE=verificacao
python3 "$ROOT/deploy/check-vps.py" --env-file "$ENV_FILE"
echo "Deploy aplicado e configuração conferida. Valide também vínculo, áudio e páginas privadas no navegador."
