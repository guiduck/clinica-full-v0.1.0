# Piloto WhatsApp e diagnóstico da VPS

Atualizado em 03/12/2026. Consultas abaixo são somente de leitura: nenhuma mensagem foi enviada, callback alterado ou deploy realizado pelo agente.

## Diagnóstico real do vínculo — 03/12/2026

Consulta autenticada somente de leitura confirmou o sender próprio `whatsapp:+15673812105` ONLINE. A mensagem de vínculo relatada pelo operador está no Messages API como `inbound/received`, sem erro, recebida em 03/12 às 14:11 (America/Sao_Paulo). O texto corresponde ao comando relatado e a origem corresponde à identidade do telefone informado no app, mas o ID WhatsApp recebido omite o nono dígito. A comparação exata anterior recusaria o vínculo mesmo depois de configurar o webhook. Não registrar código de vínculo, corpo bruto, telefone pessoal ou credenciais na documentação.

O sender ainda retorna `webhook.callback_url` vazio, `callback_method` nulo e `status_callback_url` vazio. O número salvo como `+1 (567) 381-2105` é o mesmo destino `+15673812105`; não acrescentar +55, zero ou operadora. O próximo passo é preencher e SALVAR os callbacks no sender correto, reabrir para conferir, publicar a correção local de identidade móvel brasileira e então gerar novo código e enviar pelo próprio WhatsApp. Não reenviar/reprocessar o comando anterior nem habilitar vínculo manualmente. Health público HTTP200 e POST sem assinatura HTTP403; isso não comprova o encaminhamento de um webhook legítimo. Nenhum callback foi alterado, mensagem enviada ou container remoto modificado pelo agente nesta consulta.

### Correção local do nono dígito

O assistente agora compara aliases restritos de celular brasileiro (mesmo país/DDD/assinante, nono dígito 9 opcional no ID legado), preservando o endereço exato recebido do provedor para respostas. Não modifica telefones de pacientes ou números internacionais. Ativação serializa a identidade, repete a checagem de ocupação entre contas e mantém código vigente/assinatura Twilio como pré-condições. Comandos posteriores também toleram a representação legada; identidades ambíguas são recusadas. O modal explica que +1 e código de área não são erro e que não se deve acrescentar +55/operadora ao destino.

Validação desta correção: 31 testes em cinco arquivos, typecheck e ESLint focado aprovados. `cd apps/web && npx tsx scripts/smoke-whatsapp-pairing.ts` passou em PostgreSQL local: vínculo com ID legado, resposta para o ID recebido, DDD diferente recusado, código expirado, deduplicação e duas contas concorrentes sem dupla ativação. As fixtures foram removidas; não houve mensagem/envio/inferência. O script recusa produção/banco remoto. Não foi executado novo build Docker nesta correção; o updater recompilará na VPS depois da publicação. Não há migration ou variável nova para esse ajuste.

## Estado verificado anteriormente em 02/12

- Twilio autenticou com HTTP 200. Remetente `whatsapp:+15673812105`: **ONLINE**.
- Os sete Content SIDs do fragmento privado de produção retornaram **approved**. A cópia adicional de aniversário das capturas não é necessária.
- **Bloqueio atual:** no remetente próprio, `callback_url` está vazio, `callback_method` é nulo e `status_callback_url` está vazio. Aprovação do número e dos templates não preenche esses endpoints.
- OpenAI: consulta autenticada do modelo `gpt-transcribe` retornou HTTP 200. Isso não comprova saldo, inferência, transcrição ou a chave atualmente carregada na VPS.
- Os logs de novembro confirmaram `5eb2274`, 12 migrations e worker `start-worker.ts`. Em dezembro houve HTTP 500 em `/financeiro` e `/pacientes/:id`, com previsibilidade funcionando. Na reprodução Linux, Sharp falhou por `libvips-cpp.so.8.18.3` ausente no standalone. O tracing e o gate nativo do Docker foram corrigidos nesta rodada; requerem publicar/recompilar na VPS e conferir as páginas.
- A imagem Linux corrigida passou na conversão PNG e no smoke autenticado de Financeiro, Previsibilidade, paciente e Segurança por HTTP 200 com conteúdo principal. Suíte: 253 testes. O site público respondeu health 200 e recusou webhook sem assinatura com 403.

## 1. Conectar a Twilio ao aplicativo

No Console Twilio: Messaging → Senders → WhatsApp Senders → **Edit Sender** do número `+15673812105` → configuração de endpoints.

Preencher:

| Campo | Valor |
| --- | --- |
| Webhook URL for incoming messages | `https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp` |
| Método de entrada | `POST` |
| Status callback URL | `https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp` |
| Método de status, quando disponível | `POST` |

Salvar e reabrir para conferir. Não configurar somente o Sandbox e não usar a página `/mensagens` como webhook. Habilitar autenticação HTTP das URLs de mídia para o áudio protegido.

Na VPS, conferir as linhas existentes sem criar duplicatas:

```bash
cd /srv/projects/clinica-full-v0.1.0/apps/web
nano .env
```

```dotenv
TWILIO_WHATSAPP_FROM="whatsapp:+15673812105"
TWILIO_WEBHOOK_URL="https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp"
TWILIO_STATUS_CALLBACK_URL="https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp"
TWILIO_VALIDATE_SIGNATURE="true"
OPENAI_EXTRACTION_MODEL="gpt-4.1-mini"
OPENAI_TRANSCRIPTION_MODEL="gpt-transcribe"
```

Manter `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `OPENAI_API_KEY` e as sete variáveis `TWILIO_TEMPLATE_*` com os valores privados já fornecidos. Aprovação no console não comprova que o `.env` da VPS recebeu todos os SIDs. Preservar banco, Redis, sessão e chave sensível; não copiar o `.env.local` do Windows inteiro.

Depois de editar somente o ambiente, sem recompilar:

```bash
docker compose -f docker-compose.prod.yml --env-file .env config --quiet
# Continuar somente se a validação acima terminar sem erro.
docker compose -f docker-compose.prod.yml --env-file .env up -d --no-deps --force-recreate web worker
docker compose -f docker-compose.prod.yml --env-file .env ps -a
```

Uma chamada POST sem assinatura deve retornar 403. Isso comprova a proteção, não a entrega de um webhook legítimo:

```bash
curl -s -o /dev/null -w '%{http_code}\n' -X POST \
  https://clinica-full.gfig.space/api/webhooks/twilio/whatsapp
```

## 2. Vincular o WhatsApp do terapeuta

1. Entrar no app e abrir `/configuracoes?tab=mensagens`.
2. Em **Seu assistente no WhatsApp**, informar o WhatsApp pessoal do terapeuta com DDD, sem DDI 55, e ler/aceitar o processamento administrativo por IA.
3. Clicar **Vincular meu WhatsApp**. Pelo número pessoal informado, enviar `VINCULAR <código mostrado>` ao número Twilio `+15673812105`. O código é individual e expira em 10 minutos.
4. Aguardar a resposta do robô e clicar **Verificar vínculo**. Deve aparecer o número vinculado.
5. Enviar `MENU`. O bot deve oferecer 1 paciente, 2 receita e 3 despesa.

O terapeuta usa seu WhatsApp pessoal para conversar com o número da Twilio. Não precisa usar seu próprio número como destinatário de mensagens enviadas por ele mesmo na Twilio. O vínculo identifica a conta proprietária dos registros.

## 3. Testar texto, áudio e confirmação

Usar dados fictícios e apenas um telefone controlado pelo operador. Pacientes de teste não ganham consentimento de mensagens automaticamente.

### Despesa por áudio

1. Enviar `3`.
2. Gravar um áudio de 10–20 segundos: “Despesa de teste de material de escritório, doze reais e cinquenta centavos, paga hoje.” Limites: 2 minutos, 10 MB, um áudio por mensagem.
3. O robô deve responder **Entendi do áudio** e mostrar descrição, R$ 12,50, data e situação antes de salvar.
4. Conferir no app que o lançamento ainda não existe. Enviar `sim`: não deve salvar; deve pedir o comando com código.
5. Enviar “Corrija o valor para treze reais e cinquenta centavos”. Deve surgir um novo resumo e código. O código anterior não pode salvar.
6. Digitar exatamente `CONFIRMAR <código novo>`. Conferir um único lançamento de R$ 13,50 no Financeiro. Uma confirmação falada por áudio não autoriza gravar.

### Receita por texto

Enviar `MENU`, depois `2`, e “Receita de teste, recebimento de cinquenta reais por Pix hoje”. Revisar e confirmar o código atual. Conferir uma receita de R$ 50,00, sem associação presumida a paciente. O protótipo extrai descrição, valor, datas, categoria e situação; não deduz vínculo ao paciente nem garante extração do meio de pagamento.

### Cadastro de paciente

Enviar `MENU`, depois `1`, e “Cadastrar Paciente de teste WhatsApp, telefone [seu telefone de teste com DDD]”. Opcionalmente informar e-mail, CPF válido e nascimento. Não usar telefone já cadastrado, CPF inventado inválido ou contato de terceiro. Revisar o resumo e confirmar o código. Conferir um único paciente na lista.

### Cancelamento

Iniciar outra operação, enviar os dados e responder `CANCELAR` ao resumo. Conferir que nada foi salvo. Não apagar as filas ou repetir cadastros se a resposta demorar; verificar primeiro o app.

## 4. Testar templates separadamente

O assistente responde à conversa iniciada pelo terapeuta dentro da janela de atendimento. Os sete templates são usados nas mensagens programadas e automações a pacientes; não substituem o vínculo do assistente.

Criar/usar somente um paciente de teste com telefone do operador e consentimento WhatsApp explícito. Em Mensagens → Programar mensagem, escolher um template aprovado e programar um envio novo para alguns minutos à frente. Verificar estado e recebimento real. Falhas antigas não são reenviadas automaticamente após corrigir o ambiente e não comprovam que a configuração atual falha.

Com a atualização desta rodada, rejeições novas mostram o código numérico Twilio. Não exibem a mensagem bruta do provedor. `sent` não comprova leitura; conferir callbacks `delivered`/`read` quando enviados pelo WhatsApp e o telefone de teste.

## 5. Se não responder ou aparecer HTTP 500

Reproduzir a falha e coletar:

```bash
cd /srv/projects/clinica-full-v0.1.0/apps/web
docker compose -f docker-compose.prod.yml --env-file .env logs --since=10m --tail=120 web worker
```

No app, expandir **Processamentos recentes** do assistente. `pending` é fila; `done`/Processado não comprova entrega ao telefone; `uncertain` exige conferir recebimento antes de repetir uma operação.

Na Twilio, conferir Monitor/Logs de mensagens e os eventos do webhook. Ausência de webhook recebido exige conferir configuração do remetente, domínio/proxy e método. HTTP 403 em chamada legítima exige conferir token e URL pública exata; não desabilitar a validação como solução. HTTP 5xx exige o log do app. Se chegar ao worker e falhar no áudio, conferir FFmpeg e configuração/acesso/cobrança da OpenAI.

Não gerar nova `SENSITIVE_DATA_ENCRYPTION_KEY`, executar `docker compose down -v`, limpar Redis ou apagar registros para tentar corrigir um erro de leitura. Se o log indicar falha ao decifrar registros, recuperar a chave original com o backup correspondente.

## Login de conta Google

Entrar com Google não cria uma senha do aplicativo. Usar **Esqueci a senha / Definir senha do aplicativo**, informar o mesmo e-mail, receber o código e definir a senha. Isso mantém a conta e o vínculo Google existentes. O login público continua sem revelar se determinado e-mail existe ou utiliza Google.

## Referências

- [Twilio: Content API e consulta de aprovações](https://www.twilio.com/docs/content/content-api-resources)
- [Twilio: webhooks WhatsApp](https://www.twilio.com/docs/whatsapp/api)
- [Twilio: erro de remetente 63007](https://www.twilio.com/docs/api/errors/63007)
- [OpenAI: transcrição de arquivos](https://developers.openai.com/api/docs/guides/speech-to-text)
