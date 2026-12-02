# Atualização da VPS — 02/12/2026

## Ambiente existente confirmado

O `docker inspect` fornecido pelo usuário confirmou:

```text
Diretório Compose: /srv/projects/clinica-full-v0.1.0/apps/web
Arquivo de ambiente: /srv/projects/clinica-full-v0.1.0/apps/web/.env
```

O arquivo existe, tem 3.193 bytes, pertence a root e possui permissões 600, com data 11/11. Arquivos iniciados por ponto não aparecem no `ls` simples. Os nomes `.env.twilio.vps` e `.env.vps.merge` são auxiliares locais; não são o ambiente efetivo da VPS. Não criar outro arquivo nem copiar o ambiente local inteiro.

Para editar o arquivo certo na sessão SSH:

```bash
nano /srv/projects/clinica-full-v0.1.0/apps/web/.env
```

Salvar com Ctrl+O, Enter; sair com Ctrl+X. Substituir linhas existentes em vez de duplicar.

## Configuração a conferir

Banco, Redis, sessão, R2, e-mail, dados jurídicos e chave clínica devem manter os valores já configurados. OpenAI já foi confirmada presente nos dois containers em novembro. Não rotacionar `SENSITIVE_DATA_ENCRYPTION_KEY`.

Este é o bloco público dos modelos aprovados e do remetente próprio; não contém Auth Token nem API Key:

```dotenv
TWILIO_WHATSAPP_FROM="whatsapp:+15673812105"
TWILIO_WEBHOOK_URL="https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp"
TWILIO_STATUS_CALLBACK_URL="https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp"
TWILIO_VALIDATE_SIGNATURE="true"
TWILIO_TEMPLATE_PATIENT_WELCOME="HX5b7a758d1f7acee260a449bf44fed349"
TWILIO_TEMPLATE_APPOINTMENT_CONFIRMATION="HX54a1cf78c729050274f21a0072c65ea5"
TWILIO_TEMPLATE_APPOINTMENT_REMINDER="HX914e7953e34feb55957926cad51539d9"
TWILIO_TEMPLATE_APPOINTMENT_RESCHEDULED="HX80ad53a6e7752d5e56d14e018ea21b7a"
TWILIO_TEMPLATE_APPOINTMENT_CANCELED="HX459ea5bae5153b4778cb90e4b89505a5"
TWILIO_TEMPLATE_BIRTHDAY_GREETING="HX0ea897d2c5252437a953fd5accf63bbd"
TWILIO_TEMPLATE_PERSONAL_MESSAGE="HX4d6ce0076fa8242698cebf7e64f2ab5a"
OPENAI_EXTRACTION_MODEL="gpt-4.1-mini"
OPENAI_TRANSCRIPTION_MODEL="gpt-transcribe"
```

Preservar `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` e `OPENAI_API_KEY` privados existentes. Os SIDs públicos acima correspondem aos sete templates consultados como approved nesta conta; uma conta Twilio diferente exige seus próprios SIDs.

A captura de dezembro ainda tinha nome jurídico de exemplo. Preencher `LEGAL_OPERATOR_NAME`, `LEGAL_OPERATOR_DOCUMENT` (CPF/CNPJ do responsável) e `LEGAL_PRIVACY_EMAIL` com os dados reais do responsável pelo aplicativo. O diagnóstico agora distingue placeholders óbvios de dados preenchidos; não confundir isso com validação jurídica. O Auth Token apareceu completo em uma captura: foi recomendada rotação no console e atualização desse mesmo `.env` antes de recriar web/worker, sem compartilhar o segredo.

No console Twilio, salvar/atualizar o próprio remetente depois de preencher incoming webhook e status callback com a URL acima, método POST. A captura mostrou os campos preenchidos, mas uma consulta posterior ainda retornou URLs vazias; conferir que a alteração foi salva. A troca do `.env` e o salvamento no console são configurações independentes.

## Publicar o código local

A revisão desta rodada permanece local até estes comandos serem executados. No computador, dentro do repositório:

```bash
git status --short
git add apps/web deploy docs
git commit -m "fix: production packaging and guided WhatsApp onboarding"
git push origin master
```

Os arquivos privados de ambiente são ignorados. Conferir a lista preparada pelo Git antes de publicar se houver alterações próprias além desta rodada. Se o commit já tiver sido feito, basta o push correspondente.

## Atualizar na VPS

Conectar:

```bash
ssh root@216.158.236.156
```

Na VPS:

```bash
cd /srv/projects/clinica-full-v0.1.0
git pull --ff-only origin master
git log -1 --oneline
ls -la /srv/projects/clinica-full-v0.1.0/apps/web/.env
```

Se o Git recusar a atualização, resolver a divergência antes de continuar. Não apagar arquivos/volumes ou sobrescrever configurações para forçar o pull.

Conferir os containers atuais, sem exibir valores secretos:

```bash
python3 deploy/check-vps.py
```

Esse diagnóstico lê o ambiente efetivo de web/worker e informa presença/formato de chaves, remetente próprio, SIDs, URLs, consistência entre serviços e FFmpeg. Mostra o caminho do `.env` registrado pelo Compose. Não modifica arquivos nem consulta provedores. Pode indicar pendências antigas antes da recriação dos containers, mesmo que o arquivo já tenha sido editado.

Conferir o arquivo que será aplicado, sem fazer build/deploy:

```bash
bash deploy/update-vps.sh --check
```

Corrigir as linhas indicadas como PENDENTE antes de prosseguir. O script compara também usuário/senha/nome do PostgreSQL e chave clínica com os containers existentes e recusa mudanças nesses valores. Não inventa credenciais, não imprime valores, não recria `.env` ausente e não altera a chave clínica. Se houver divergência, recuperar o valor original em vez de gerar outro.

Aplicar:

```bash
bash deploy/update-vps.sh
```

O script usa o `.env` confirmado, valida configuração, cria backup privado do ambiente e PostgreSQL, confere o dump, compila as imagens uma por vez e só então recria os serviços. Se o build falhar, o app que já estava executando permanece no lugar. O build do web agora converte uma imagem com Sharp no runner final; se libvips faltar, a compilação é interrompida antes da troca do web. Não há migration nova nesta rodada.

Backups ficam em `/root/backups/clinica-full/<timestamp>/` para o usuário root. O script nunca executa `down -v`, remove volumes ou limpa filas. Se falhar depois de aplicar migrations em uma atualização futura, não restaurar automaticamente um dump nem fazer rollback parcial: conferir o erro e os backups primeiro.

Ao final ele mostra estado dos serviços, consulta health e repete o diagnóstico do ambiente efetivo. Presença/configuração não comprova entrega nos provedores nem substitui os testes do navegador.

## Validar após publicar

1. Abrir `/financeiro`, `/financeiro/previsibilidade` e um paciente. O log remoto confirmou `ERR_DLOPEN_FAILED` por `libvips-cpp.so.8.18.3` ausente; a imagem corrigida precisa estar em execução.
2. Em `/configuracoes?tab=mensagens`, abrir o novo modal e seguir Entender → Seu número → Enviar e verificar. Só o terapeuta que deseja usar o assistente precisa vincular seu telefone uma vez; o paciente não realiza esse fluxo.
3. Depois da confirmação real, enviar MENU e testar texto/áudio, correção, cancelamento e código de confirmação, conforme `docs/whatsapp-production-pilot.md`.
4. Programar um template novo somente para telefone de teste controlado com consentimento. Falhas antigas não são reenviadas automaticamente.

Se continuar falhando, reproduzir e coletar:

```bash
cd /srv/projects/clinica-full-v0.1.0/apps/web
docker compose -f docker-compose.prod.yml --env-file .env ps -a
docker compose -f docker-compose.prod.yml --env-file .env logs --since=5m --tail=80 web worker migrate
```

Ao compartilhar logs, remover dados pessoais e nunca colar o `.env` ou `docker inspect` completo. O diagnóstico Python já foi preparado para compartilhar apenas resultados seguros.
