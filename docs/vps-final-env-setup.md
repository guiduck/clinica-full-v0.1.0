# Configuração final da VPS e callbacks Twilio

> Atualização operacional de 02/12/2026: o usuário confirmou que a VPS usa `/srv/projects/clinica-full-v0.1.0/apps/web/.env`. Os arquivos `.env.twilio.vps` e `.env.vps.merge` mencionados abaixo são auxiliares locais. Para a revisão de UX/vínculo e atualização com backup, seguir `docs/vps-update-2026-12-02.md`; os checkpoints abaixo são históricos.

Atualização de 11/11/2026. Este documento orienta a atualização; não foi executado deploy nem alterada a configuração da Twilio.

## Resultado da verificação atual

- O Auth Token fornecido autentica com sucesso na Twilio: HTTP 200.
- A consulta do remetente próprio de produção retornou **OFFLINE**.
- O webhook de entrada, o método POST e o callback de status retornados pela API não correspondem à configuração de produção esperada. Os campos precisam ser conferidos/configurados no console.
- Desenvolvimento ainda seleciona o Sandbox; o trecho privado de produção seleciona o remetente próprio. Não copiar o remetente do Sandbox sobre a configuração de produção.
- R2 passou no teste real de escrita/leitura/remoção temporária. Credenciais R2 e OpenAI estão preenchidas; uso real da OpenAI e entrega de e-mail ainda não foram homologados.

## De onde vêm as URLs

As URLs são endpoints do nosso aplicativo. Não são geradas nem fornecidas pela Twilio.

| Variável | Uso | Valor de produção |
| --- | --- | --- |
| `TWILIO_WEBHOOK_URL` | A Twilio entrega mensagens recebidas do WhatsApp ao aplicativo | `https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp` |
| `TWILIO_STATUS_CALLBACK_URL` | A Twilio informa estados de envio/entrega/leitura ou falha | `https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp` |

O app utiliza a mesma rota para os dois tipos de evento. As duas variáveis devem ter o mesmo valor, sem barra adicional no final, sem query string e sem redirecionamento. A validação usa a URL externa exata e o Auth Token. `TWILIO_VALIDATE_SIGNATURE=true` deve permanecer habilitado.

Usar essa URL direciona as mensagens à **VPS**. Ela não encaminha mensagens ao computador de desenvolvimento. Para recebimento local continua sendo necessário um túnel HTTPS ou um endereço público separado; a escolha atual é configurar produção.

## Onde configurar na Twilio

1. Abra o Console Twilio e selecione a conta do Account SID configurado.
2. Vá a **Messaging → Senders → WhatsApp Senders**. Na interface nova, o caminho pode aparecer como **Numbers & senders**; abra o remetente WhatsApp próprio.
3. Abra **Edit/Configure → Endpoint Configuration / Messaging Endpoint Configuration**.
4. Em **Webhook URL for incoming messages**, cole a URL de produção da tabela.
5. Escolha **HTTP POST** para o método de mensagens recebidas.
6. Em **Status callback URL**, cole a mesma URL; escolha **POST** se houver seletor de método.
7. Salve. Não é necessário criar um Studio Flow ou usar a URL de outro sistema.
8. Confira a pendência que mantém o remetente **OFFLINE**, inclusive aprovação/ativação Meta/Twilio. O preenchimento das URLs não comprova nem garante a ativação do número. O piloto com o remetente próprio depende de **ONLINE**.
9. Em configurações de Messaging, habilite **Enforce HTTP Auth on Media URLs** para o download protegido dos áudios. Confira também a aprovação dos Content SIDs usados fora da janela de atendimento.

Referências: [recebimento de WhatsApp e configuração de webhooks](https://www.twilio.com/docs/whatsapp/api), [Senders API e estados do remetente](https://www.twilio.com/docs/whatsapp/api/senders), [segurança do webhook](https://www.twilio.com/docs/usage/webhooks/webhooks-security).

## Arquivo privado preparado

`apps/web/.env.vps.merge` é um trecho pronto para **mesclar** na VPS. Está ignorado pelo Git e contém credenciais reais já fornecidas, sem imprimi-las em chat/log. Não commitar ou publicar esse arquivo.

Inclui:

- Account SID/Auth Token, remetente próprio, dois callbacks de produção, validação e sete Content SIDs;
- o mesmo endpoint/bucket/prefixo e as mesmas credenciais R2 validadas localmente;
- chave OpenAI e modelos configurados;
- driver R2 e as três URLs públicas com o domínio de produção;
- comentário identificando os campos jurídicos ainda necessários.

Não inclui senhas de PostgreSQL, chave clínica ou SESSION_SECRET locais. Preserve os valores que a VPS já usa. Não substitua o `.env` da VPS inteiro pelo fragmento ou pelo `.env.local`.

## O que preencher na VPS

No diretório já registrado no projeto:

```bash
cd /srv/projects/clinica-full-v0.1.0/apps/web
nano .env
```

Copie os valores do trecho privado para as variáveis correspondentes, substituindo entradas antigas em vez de deixar duplicatas.

As URLs ficam:

```dotenv
TWILIO_WEBHOOK_URL="https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp"
TWILIO_STATUS_CALLBACK_URL="https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp"
TWILIO_VALIDATE_SIGNATURE="true"
NEXT_PUBLIC_APP_URL="https://clinica-full.gfig.space"
NEXT_PUBLIC_API_BASE_URL="https://clinica-full.gfig.space"
NEXT_PUBLIC_SITE_URL="https://clinica-full.gfig.space"
DOCUMENT_STORAGE_DRIVER="r2"
```

Durante os testes, os dados públicos do responsável podem ficar vazios. Desde 02/12/2026 sua ausência gera aviso administrativo não bloqueante; preencher com dados reais quando forem definidos, sem usar texto de exemplo:

```dotenv
LEGAL_OPERATOR_NAME=""
LEGAL_OPERATOR_DOCUMENT=""
LEGAL_PRIVACY_EMAIL=""
LEGAL_OPERATOR_ADDRESS=""
```

Se a VPS ainda não possui `REDIS_PASSWORD`, gere uma senha com `openssl rand -hex 24` e salve em `REDIS_PASSWORD`. Se já existe, preserve-a. `REDIS_URL` e `DATABASE_URL` internas são montadas pelo Compose; não copie os endereços localhost/portas do desenvolvimento.

Preserve `POSTGRES_*`, `SESSION_SECRET`, `SESSION_COOKIE_NAME`, `SENSITIVE_DATA_ENCRYPTION_KEY`, configurações Google/e-mail e a senha Redis existentes. A chave clínica precisa ser a mesma para web e worker; o Compose atualizado já a repassa. Não gere uma nova chave clínica apenas para preencher o arquivo.

Não copie `FFMPEG_PATH` do Windows. A imagem do worker instala FFmpeg no Linux. `TRUST_PROXY_IP_HEADER` pode ficar vazio até conferir a configuração de proxy da VPS. Não preencher `x-real-ip` por suposição; o proxy precisa remover/substituir o cabeçalho do cliente para que o IP registrado seja confiável.

## Aplicar depois que o código novo estiver na VPS

O guia atualizado é `docs/vps-update-2026-12-02.md`: inclui acesso administrativo e o script de backup/build/migration/recriação. `--check` apenas confere; sem essa opção o script aplica a atualização. Identificação jurídica ausente não interrompe a execução atual.

Alterar somente o `.env` não instala o assistente e os documentos novos. As alterações locais precisam primeiro estar publicadas/disponíveis no checkout da VPS. Nenhum commit/push/deploy foi feito nesta configuração.

Faça backup do banco e do `.env` existente antes de aplicar migrations. Exemplo, em uma sessão SSH Linux, no diretório `apps/web`:

```bash
umask 077
mkdir -p /root/backups/clinica-full
cp -p .env "/root/backups/clinica-full/env-$(date +%Y%m%d-%H%M%S).backup"
docker compose -f docker-compose.prod.yml --env-file .env exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > "/root/backups/clinica-full/database-$(date +%Y%m%d-%H%M%S).dump"
```

Confirme que o backup terminou sem erro. Com o código atualizado e ambiente mesclado:

```bash
docker compose -f docker-compose.prod.yml --env-file .env config --quiet
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker compose -f docker-compose.prod.yml --env-file .env ps -a
docker compose -f docker-compose.prod.yml --env-file .env logs --tail=80 migrate worker
curl -fsS https://clinica-full.gfig.space/api/health
```

O `migrate` deve terminar com código 0 e web/worker/postgres/redis devem estar em execução, com os healthchecks aplicáveis saudáveis. Não basta `restart`: recriar os containers é necessário para carregar variáveis e código novos.

Teste da proteção do endpoint, sem assinatura Twilio:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp
```

**403 é o resultado esperado nesse teste**, porque a chamada não possui assinatura. Uma chamada legítima da Twilio deve passar pela validação. Erros de URL diferente, barra final ou token incorreto podem causar 403 também nas chamadas legítimas.

Após o remetente ficar ONLINE, vincular o telefone do próprio profissional em Configurações → Mensagens automáticas e homologar MENU, texto, áudio, correção e confirmação. O registro deve aparecer somente depois do código de confirmação vigente. Não usar esse teste de configuração para enviar mensagens a pacientes sem autorização.
