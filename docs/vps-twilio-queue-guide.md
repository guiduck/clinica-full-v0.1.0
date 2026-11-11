# Guia rápido — fila, worker e Twilio WhatsApp na VPS

> Complemento atual: token validado (HTTP 200), remetente próprio OFFLINE e callbacks ainda diferentes do esperado. Para esta atualização, use `docs/vps-final-env-setup.md` e o fragmento privado `.env.vps.merge`; preserve o `.env` existente. A URL é fornecida pelo nosso app e cadastrada no sender Twilio, não gerada pelo console.

> Atualização de 11/11/2026: o worker também consome a fila do assistente do terapeuta e precisa de `OPENAI_API_KEY`, modelos e da mesma `SENSITIVE_DATA_ENCRYPTION_KEY` usada pelo web. Inclui FFmpeg. O roteiro atualizado, as pendências reais e as diferenças entre ambiente local e VPS estão em `docs/release-documents-whatsapp.md`. Não sobrescrever a chave clínica de produção com o `.env.local`.

## Arquitetura implantada

O PostgreSQL é a fonte durável das mensagens. BullMQ/Redis agenda e distribui os jobs; o `worker` envia para Resend/SendGrid ou Twilio, atualiza tentativas/status e grava a conversa. `web`, `worker`, `redis` e `postgres` rodam em containers separados no mesmo Compose e na mesma VPS. Não é necessário outro servidor no piloto.

## 1. Atualizar o `.env` sem apagar segredos existentes

Na VPS:

```bash
ssh root@216.158.236.156
cd /srv/projects/clinica-full-v0.1.0/apps/web
nano .env
```

Acrescente/ajuste:

```dotenv
REDIS_PASSWORD=GERE_UM_HEX_FORTE
MESSAGE_WORKER_CONCURRENCY=5

TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=SEU_AUTH_TOKEN
TWILIO_WHATSAPP_FROM=whatsapp:+14155238886
TWILIO_WEBHOOK_URL=https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp
TWILIO_STATUS_CALLBACK_URL=https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp
TWILIO_VALIDATE_SIGNATURE=true

TWILIO_TEMPLATE_PATIENT_WELCOME=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TEMPLATE_APPOINTMENT_CONFIRMATION=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TEMPLATE_APPOINTMENT_REMINDER=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TEMPLATE_APPOINTMENT_RESCHEDULED=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TEMPLATE_APPOINTMENT_CANCELED=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TEMPLATE_BIRTHDAY_GREETING=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_TEMPLATE_PERSONAL_MESSAGE=HXxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Gere a senha do Redis localmente na VPS com `openssl rand -hex 24`. Não coloque o valor em chat, Git ou logs. `REDIS_URL` é montada internamente pelo Compose; não precisa ser escrita no `.env` da VPS.

## 2. Configurar o Twilio Sandbox

1. Na Twilio, abra **Messaging > Try it out > Send a WhatsApp message** (ou o Sandbox no Console legado).
2. Copie `Account SID` e `Auth Token` para o `.env`.
3. Mantenha `TWILIO_WHATSAPP_FROM=whatsapp:+14155238886` no Sandbox.
4. Em **When a message comes in**, use `https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp` com método `POST`.
5. Em **Status callback URL**, use a mesma URL com método `POST`.
6. No WhatsApp de cada telefone de teste, envie `join <código do sandbox>` ao número mostrado pela Twilio.

O Sandbox é somente para teste: usa número compartilhado, aceita apenas participantes, tem limite de uma mensagem a cada três segundos e a associação expira após três dias. Não aceita templates personalizados, mesmo que estejam cadastrados na sua conta. Fora da janela de 24 horas, use somente os modelos pré-aprovados de demonstração do Sandbox. Na janela, a API da Twilio aceita Body livre, mas nosso fluxo de agendamento não faz essa conversão: ele bloqueia os modelos personalizados no Sandbox. Recebimento/inbox pode ser validado pelo webhook. Para testar os sete modelos do app, é necessário o remetente próprio Online e aprovação business-initiated.

## 3. Fazer backup e atualizar

```bash
cd /srv/projects/clinica-full-v0.1.0
git status --short
git pull --ff-only origin master
cd apps/web

set -a
. ./.env
set +a
mkdir -p /root/backups/clinica-full
docker compose -f docker-compose.prod.yml --env-file .env exec -T postgres \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc \
  > "/root/backups/clinica-full-$(date +%F-%H%M).dump"

docker compose -f docker-compose.prod.yml --env-file .env config --quiet
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

O serviço `migrate` aplica também `20261021000100_whatsapp_content_templates` antes de iniciar `web` e `worker`.

## 4. Verificar

```bash
docker compose -f docker-compose.prod.yml --env-file .env ps -a
docker compose -f docker-compose.prod.yml --env-file .env logs --tail=150 migrate web worker redis
curl -fsS http://127.0.0.1:3101/api/health
curl -fsS https://clinica-full.gfig.space/api/health
```

Esperado: `postgres` e `redis` saudáveis, `web` e `worker` em execução, `migrate` finalizado com código 0. No app, programe uma mensagem e confirme que ela sai de **Programadas** e aparece em **Conversas**. Responda pelo WhatsApp e confirme a mensagem inbound e a notificação no sino.

## Números próprios de cada profissional

Não somos obrigados tecnicamente a manter um único número global. A Twilio aceita números Twilio ou números externos registrados como WhatsApp Sender. Para um SaaS, o caminho correto é onboarding de cada cliente como sender/conta (normalmente via programa de Tech Provider/Embedded Signup e, conforme o desenho comercial, subcontas). Isso exige verificação Meta, armazenamento de credenciais/sender por profissional, templates e roteamento por tenant.

Para o piloto atual, um sender global é mais simples. A inbox associa respostas ao último envio feito ao paciente; isso é suficiente para validação, mas fica ambíguo se o mesmo telefone de paciente conversar com dois profissionais. Antes de escala comercial, evoluir para sender próprio por profissional conforme `docs/next-spec-whatsapp-senders-per-professional.md`.

Referências oficiais: [Twilio Sandbox](https://www.twilio.com/docs/whatsapp/sandbox), [WhatsApp Self Sign-up](https://www.twilio.com/docs/whatsapp/self-sign-up), [subcontas Twilio](https://www.twilio.com/docs/iam/api/subaccounts).

## Configuração atual — 06/11/2026

O usuário forneceu Account SID e sete Content SIDs. Foram preenchidos no desenvolvimento em `apps/web/.env` e `apps/web/.env.local`, preservando as demais configurações. `.env.local` tem precedência no Next.js. A lista do console não comprova aprovação: abrir cada modelo e conferir status de aprovação WhatsApp/business-initiated. O modelo `copy_clinica_full_aniversario_v1` rejeitado não foi usado; o aniversário configurado é `clinica_full_aniversario_v1`, com o texto original do catálogo.

### Falta obter na Twilio

1. Na conta/projeto Clinica Full, abrir Account Dashboard → Account Info → Auth Token → Show/copiar. Colar o valor somente no arquivo local/VPS, em `TWILIO_AUTH_TOKEN`. Não é API Key SID SK e não precisa comprar chave ou Messaging Service. O token não foi fornecido nas imagens.
2. Para produção, conferir WhatsApp Senders: `+15673812105` precisa estar Online. O campo `TWILIO_WHATSAPP_FROM` usa `whatsapp:+15673812105` somente depois dessa ativação. No desenvolvimento foi selecionado o Sandbox `whatsapp:+14155238886`, que bloqueia nossos templates personalizados.
3. Conferir cada Content SID HX na conta que corresponde ao Account SID e o status de aprovação de cada modelo. Manter nomes/textos/ordem iguais ao catálogo. Templates não são aprovados apenas por mostrar selo verde de user-initiated.
4. Configurar URL pública para entrada/status: a Twilio não acessa localhost. Usar a URL da VPS publicada, ou um túnel HTTPS para o Next.js local. A configuração de assinatura usa o mesmo Auth Token e a URL externa exata, inclusive caminho e query string.

### Desenvolvimento e webhooks

As URLs locais Twilio foram deixadas vazias quando não havia valor existente. Para desenvolver com inbox, obter um túnel HTTPS e preencher `TWILIO_WEBHOOK_URL` e `TWILIO_STATUS_CALLBACK_URL` com `https://SEU-TUNEL/api/webhooks/twilio/whatsapp`. Na Twilio, em Sandbox settings, substituir o demo-reply em When a message comes in e preencher Status callback URL com essa mesma URL, ambos POST, e salvar. Manter `TWILIO_VALIDATE_SIGNATURE=true`. Sem callback público, envio não ganha atualizações de entrega no banco local; o app não inventa entrega.

No terminal de `apps/web`:

```bash
docker compose up -d postgres redis
npm run dev
# Em outro terminal, Node 22+; carrega as duas camadas como no Next:
node --env-file=.env --env-file=.env.local --import tsx src/workers/message-worker.ts
```

Aplicar migrations existentes no banco escolhido antes de testar a fila. O token permanece vazio: sem ele não há envio automático nem validação de webhook. Sandbox recebe somente de participantes inscritos; enviar nova mensagem ao número compartilhado abre a janela de teste. A fila do app usa exclusivamente nossos templates personalizados e permanece indisponível no Sandbox.

### VPS: mesmo contrato de variáveis

`apps/web/.env.twilio.vps` foi preparado e é ignorado pelo Git. Ele contém Account SID/HX reais fornecidos, URLs públicas da VPS, remetente próprio e token vazio. Mesclar seu conteúdo ao `.env` da VPS, preservando PostgreSQL, Redis, sessão, Google, e-mail e R2; não substituir o arquivo inteiro. Preencher o Auth Token diretamente na VPS. Não copiar REDIS_URL local: Compose constrói a URL interna.

Após código atualizado e migrations aplicadas:

```bash
docker compose -f docker-compose.prod.yml --env-file .env config --quiet
docker compose -f docker-compose.prod.yml --env-file .env up -d --build --force-recreate web worker
```

No remetente próprio, configurar entrada e status para `https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp`, POST. Abertura de `wa.me` é independente da Twilio, usa a conta WhatsApp do navegador/dispositivo e não gera confirmação automática de envio.
