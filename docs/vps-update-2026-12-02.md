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

Banco, Redis, sessão, R2, e-mail e chave clínica devem manter os valores já configurados. OpenAI já foi confirmada presente nos dois containers. Não rotacionar `SENSITIVE_DATA_ENCRYPTION_KEY`.

O teste executado pelo usuário parou na pré-validação jurídica; não chegou a reconstruir/recriar os containers. Esta revisão corrige esse bloqueio: identificação jurídica ausente gera **AVISO**, sem impedir testes ou atualização. Não é preciso inventar CPF/CNPJ ou constituir empresa para executar a homologação técnica.

Adicionar ao `.env` existente, substituindo linhas repetidas se houver:

```dotenv
ADMIN_USERNAME="admin"
ADMIN_PASSWORD="admin123"
ADMIN_EMAILS="guiduck02@gmail.com,fullclinica@gmail.com"
```

Essas são as credenciais de teste solicitadas. O login fica em `/admin/login`; o painel, em `/admin`. Senha vazia desativa o login administrativo por usuário. A senha não tem valor padrão no código. Os dois e-mails só recebem acesso após autenticação e verificação da conta; podem usar o Google já configurado. Os demais usuários não acessam o painel. O admin local utiliza internamente `admin@ia-prova.local`, sem depender de entrega de e-mail para esse endereço. O painel avisa sobre a senha de demonstração e os dados jurídicos pendentes.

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
OPENAI_CLINICAL_SUMMARY_MODEL="gpt-4.1-mini"
```

Preservar `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` e `OPENAI_API_KEY` privados existentes. Os SIDs públicos acima correspondem aos sete templates consultados como approved nesta conta; uma conta Twilio diferente exige seus próprios SIDs.

`LEGAL_OPERATOR_NAME`, `LEGAL_OPERATOR_DOCUMENT` e `LEGAL_PRIVACY_EMAIL` podem ficar vazios durante os testes. O painel administrativo e as páginas públicas indicam a identificação pendente; isso não causa erro técnico nem bloqueia deploy. Preencher com os dados reais quando forem definidos (o responsável pode informar CPF; CNPJ não é obrigatório pelo aplicativo). O diagnóstico de configuração não certifica conformidade jurídica. O Auth Token apareceu completo em uma captura: foi recomendada rotação no console e atualização desse mesmo `.env` antes de recriar web/worker, sem compartilhar o segredo.

No console Twilio, salvar/atualizar o próprio remetente depois de preencher incoming webhook e status callback com a URL acima, método POST. A captura mostrou os campos preenchidos, mas uma consulta posterior ainda retornou URLs vazias; conferir que a alteração foi salva. A troca do `.env` e o salvamento no console são configurações independentes.

## Publicar o código local

A revisão desta rodada permanece local até estes comandos serem executados. No computador, dentro do repositório:

```bash
git status --short
git add .gitignore apps/web deploy docs
git diff --cached --stat
git commit -m "feat: session transcripts and reviewed follow-up summaries"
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

Esse diagnóstico lê o ambiente efetivo de web/worker e informa presença/formato de chaves, remetente próprio, SIDs, URLs, consistência entre serviços e FFmpeg/FFprobe/R2 no worker. Mostra o caminho do `.env` registrado pelo Compose. Não modifica arquivos nem consulta provedores. Pode indicar pendências antigas antes da recriação dos containers, mesmo que o arquivo já tenha sido editado.

Conferir o arquivo que será aplicado, sem fazer build/deploy:

```bash
bash deploy/update-vps.sh --check
```

Corrigir as linhas indicadas como PENDENTE antes de prosseguir. **AVISO jurídico não interrompe a atualização.** O script compara também usuário/senha/nome do PostgreSQL e chave clínica com os containers existentes e recusa mudanças nesses valores. Não inventa credenciais, não imprime valores, não recria `.env` ausente e não altera a chave clínica. Se houver divergência, recuperar o valor original em vez de gerar outro. `--check` apenas confere: não reconstrói nem reinicia nenhum serviço.

Aplicar:

```bash
bash deploy/update-vps.sh
```

O script usa o `.env` confirmado, valida configuração, cria backup privado do ambiente e PostgreSQL, confere o dump, compila as imagens uma por vez e só então recria os serviços. Se o build falhar, o app que já estava executando permanece no lugar. O build do web converte uma imagem com Sharp no runner final; se libvips faltar, a compilação é interrompida antes da troca do web. **Há três migrations desde o corte de 12: `20261202000100_admin_observability`, `20261202000200_verified_admin_identity` e `20261202000300_clinical_session_ai` (15 no total)**; o serviço migrate aplica automaticamente antes de web/worker. Criam papel administrativo, livro de uso de IA, verificações/heartbeat, limite de tentativas e comprovação de posse do e-mail, sem remover registros existentes. A última adiciona transcrições, permissões, jobs/resumos e versões de evoluções; humor passa a aceitar não informado. Contas Google já vinculadas preservam a comprovação; cadastro com verificação desativada não concede acesso administrativo por e-mail.

Backups ficam em `/root/backups/clinica-full/<timestamp>/` para o usuário root. O script nunca executa `down -v`, remove volumes ou limpa filas. Se falhar depois de aplicar migrations em uma atualização futura, não restaurar automaticamente um dump nem fazer rollback parcial: conferir o erro e os backups primeiro.

Ao final ele mostra estado dos serviços, consulta health e repete o diagnóstico do ambiente efetivo. Presença/configuração não comprova entrega nos provedores nem substitui os testes do navegador.

## Validar após publicar

1. Abrir `/financeiro`, `/financeiro/previsibilidade` e um paciente. O log remoto confirmou `ERR_DLOPEN_FAILED` por `libvips-cpp.so.8.18.3` ausente; a imagem corrigida precisa estar em execução.
2. Em `/configuracoes?tab=mensagens`, abrir o novo modal e seguir Entender → Seu número → Enviar e verificar. Só o terapeuta que deseja usar o assistente precisa vincular seu telefone uma vez; o paciente não realiza esse fluxo.
3. Depois da confirmação real, enviar MENU e testar texto/áudio, correção, cancelamento e código de confirmação, conforme `docs/whatsapp-production-pilot.md`.
4. Programar um template novo somente para telefone de teste controlado com consentimento. Falhas antigas não são reenviadas automaticamente.
5. Abrir `/admin/login`, entrar com a credencial configurada e usar **Atualizar verificações**. Conferir histórico, worker recente/FFmpeg, filas e acesso aos provedores. As sondagens não enviam mensagens, não escrevem no R2 e não fazem inferência paga. E-mail e Google mostram configuração, sem alegar comprovação de entrega/login.
6. Após testar texto/áudio pelo WhatsApp, conferir eventos de extração/transcrição e origem no painel. A estimativa USD usa consumo informado ou duração WAV identificada como estimada. Ausência de consumo/preço fica **Sem estimativa**, nunca custo zero inventado. O histórico começa após esta atualização e não reconstrói a fatura passada da OpenAI.

Se continuar falhando, reproduzir e coletar:

```bash
cd /srv/projects/clinica-full-v0.1.0/apps/web
docker compose -f docker-compose.prod.yml --env-file .env ps -a
docker compose -f docker-compose.prod.yml --env-file .env logs --since=5m --tail=80 web worker migrate
```

Ao compartilhar logs, remover dados pessoais e nunca colar o `.env` ou `docker inspect` completo. O diagnóstico Python já foi preparado para compartilhar apenas resultados seguros.

## Transcrições e IA após esta atualização

O modelo de resumo é opcional e já possui padrão `gpt-4.1-mini`; a API Key OpenAI existente é reutilizada. Não são necessários novo callback Twilio, escopo Google ou cadastro de empresa. Preserve as quatro credenciais R2 existentes: a configuração Compose agora as entrega também ao worker. Não coloque caminho Windows de FFmpeg/FFprobe no `.env` da VPS; a imagem Linux já inclui os dois executáveis.

1. Em um paciente fictício, agende uma sessão e abra **Transcrições e IA** (também há atalho na Agenda). Registre permissões específicas somente para material autorizado.
2. Cole texto fictício ou importe TXT/VTT/SRT, salve e recarregue. Isso funciona sem conectar o Google e não chama IA. Leia `/ajuda/transcricoes` para as alternativas de obtenção do material.
3. Se desejar testar áudio, use uma gravação curta autorizada de até 25 MB/90 min. Confirme o envio, acompanhe a fila, carregue o rascunho, corrija e salve explicitamente. A aplicação não captura a chamada do Meet. Resposta paga incerta exige novo pedido consciente, sem retry automático.
4. Gere um resumo da sessão, confira fontes, edite e confirme revisão. Depois gere a síntese do acompanhamento a partir da evolução ou resumo já revisado. Altere uma fonte e confira o aviso de versão desatualizada. Nunca teste usando dados de terceiros sem autorização.
5. Em `/admin`, confira origens **Áudio de sessão** / **Resumo do acompanhamento**, filas clínicas e heartbeat recente. Labels podem distinguir resumo da sessão e síntese longitudinal. Consumo desconhecido não é zero; painel é estimativa, não fatura.
6. Revogue as permissões em uma fixture e confira cancelamento dos pedidos pendentes, sem apagar registros revisados. O botão de remoção da transcrição elimina o texto das versões daquela sessão; backups e provedores têm retenção própria.

Upload HTTP 413 indica conferir limite do proxy: permitir pelo menos 30 MB para o corpo multipart. O limite funcional continua 25 MB por arquivo. A saúde HTTP 200 não comprova esse fluxo, inferência, entrega WhatsApp ou restauração.