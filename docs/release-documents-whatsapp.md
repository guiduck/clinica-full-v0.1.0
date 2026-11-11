# Documentos, assinatura e assistente WhatsApp — 11/11/2026

> Complemento de configuração: após o checkpoint de implementação abaixo, o usuário preencheu R2 e OpenAI no `.env`. Esses valores foram sincronizados com o `.env.local`, que os sobrescrevia com entradas vazias, e o driver ativo foi alterado para R2. O teste real `storage:check` passou, incluindo remoção do objeto temporário. As mesmas credenciais R2 serão usadas na VPS por escolha do usuário; preservar a chave clínica já existente na produção. OpenAI está configurada, com inferência real ainda não homologada. Restam token Twilio, URL de túnel HTTPS para mensagens locais e identificação jurídica. A URL de produção já existe em `.env.twilio.vps`. As referências abaixo a R2/OpenAI vazios descrevem o estado histórico anterior a este complemento.

## Estado e limites da entrega

Implementação local sobre o trabalho anterior ainda sem commit. Não houve deploy, envio real pela Twilio, transcrição real pela OpenAI, entrega de OTP real nem gravação real no R2 nesta rodada. O smoke usa PostgreSQL, Redis/BullMQ, criptografia, FFmpeg e arquivos reais; apenas as fronteiras HTTP dos provedores são simuladas. Não confundir esse resultado com homologação das contas externas.

O roteiro prioritário de documentos funciona localmente: gerar PDF, salvar, baixar, abrir texto-fonte cifrado, criar outra versão, manter a versão assinada, anexar PDF/imagem, arquivar sem apagar, gerar recibo de pagamento efetivado, solicitar assinatura, autenticar o paciente por OTP e incorporar desenho/evidências ao PDF.

## Configuração local

Executar em `apps/web`:

```powershell
docker compose up -d
npx prisma generate
npx prisma migrate deploy
npm run integrations:check
npm run dev
```

Em outro terminal na mesma pasta, iniciar `npm run worker:messages`. Para receber mensagens reais no desenvolvimento, expor a porta web por túnel HTTPS e configurar essa URL exata na Twilio e em `TWILIO_WEBHOOK_URL`; manter a validação de assinatura habilitada também no túnel. Reiniciar o worker após preencher/alterar credenciais.

O PostgreSQL deste projeto usa `127.0.0.1:5434`, pois a porta 5433 já estava ocupada pelo container `tratti-postgres`. Esse outro banco foi preservado. Redis usa `127.0.0.1:6380`. A variável opcional `POSTGRES_PORT` controla a porta publicada no Compose local.

O `.env.local` ignorado recebeu uma chave de criptografia nova porque ela estava ausente; nenhuma chave existente foi rotacionada. FFmpeg portátil fica em `.data/tools/ffmpeg.exe`, com `FFMPEG_PATH` no ambiente local. Não há instalação global. O worker Docker usa FFmpeg instalado pelo Alpine.

`DOCUMENT_STORAGE_DRIVER=local` é permitido somente fora de produção. Os arquivos são reais e privados, em `.data/private-files`, fora de `public/`, com autorização antes do download. Esse modo não cria buckets fictícios nem comprova funcionamento do R2. Em produção o Compose fixa `DOCUMENT_STORAGE_DRIVER=r2`.

Desenvolvimento usa `.next-dev`; build de produção usa `.next`. Isso permite revisar o app sem disputar os mesmos artefatos de tipos/build. `.data`, ambos os builds e evidências de QA são ignorados pelo Git e excluídos do contexto Docker.

```powershell
npm run smoke:release
npm run test -- --maxWorkers=1
npm run lint
npm run typecheck
npm run build
```

`smoke:release` recusa ambiente de produção, banco remoto e driver diferente de local. Cria contas e pacientes fictícios em domínio `.invalid`, testa OTP sem enviar e-mail, gera um OGG real e processa o assistente pela fila real. O mock de transcrição não comprova acurácia em português. Ao terminar, desvincula os números de teste e cancela seus envios pendentes, para que um worker posterior não tente enviá-los de verdade. Fixtures e sessão de revisão ficam em `.data/smoke-session.json`, nunca em logs. O PDF de QA fica em `output/pdf/contrato-assinado-validacao.pdf`.

## Documentos e assinatura

- `PatientDocument`: PDF/arquivo imutável, hash SHA-256, fonte AES-256-GCM, família `rootId`, número de versão e arquivamento.
- Nova edição parte da última versão; concorrência é limitada também pelo índice único família/versão. Em caso de falha do banco após upload, o objeto não confirmado é removido. Versões anteriores permanecem acessíveis.
- Minutas: declaração de comparecimento, laudo, encaminhamento, orientações, solicitação de avaliação/exame, contrato e consentimento. Campos entre colchetes precisam ser revisados antes de solicitar assinatura. A nomenclatura do comparecimento foi corrigida para declaração.
- Recibos são gerados exclusivamente a partir de receita efetivada do próprio paciente/profissional. Não são livremente editáveis nem substituem Receita Saúde/nota fiscal. São listados também no Financeiro por evento `receipt_issued`.
- Uploads PDF/PNG/JPG são preservados como arquivos; não possuem texto-fonte editável. Não recebem anexação de assinatura pelo aplicativo, evitando invalidar certificados digitais externos.
- `DocumentSignatureRequest`: um link aleatório de 256 bits, persistido apenas como hash, para uma versão exata. Link expira em 7 dias; renovar invalida o anterior. Revogação e assinatura são serializadas pelo documento.
- O e-mail e o nome são os previamente cadastrados do paciente. É necessário cadastrar nascimento e e-mail; o fluxo atual recusa menores conhecidos e não verifica representação legal.
- Antes da autenticação, a página pública não revela o texto do documento. OTP tem 6 dígitos, validade de 10 minutos, no máximo 5 tentativas por código, intervalo de 1 minuto entre envios e no máximo 5 envios por link. O código consumido não pode ser reutilizado. A sessão de assinatura é HttpOnly/SameSite=Strict e dura 10 minutos.
- O paciente lê o PDF, informa o nome correspondente, desenha e aceita o texto específico. O servidor verifica os bytes originais e recusa assinatura vazia/inválida. O PDF original permanece intacto; outro objeto contém a cópia assinada com página de evidências.
- Evidências: identidade/contato, autenticação por OTP, aceite literal e versão, UTC/horário de Brasília, IP quando disponível de proxy confiável, navegador, ID/versão, hash original e hash final. O hash final fica fora dos bytes do próprio PDF, evitando referência circular. A evidência cifrada pode ser exportada em JSON pelo proprietário.
- Eventos registram criação, solicitação/revogação, assinatura, download e arquivamento sem conteúdo clínico. O paciente pode baixar sua cópia enquanto o link e sua sessão verificada estão válidos; depois deve pedir outra via ao profissional.

Trata-se de **assinatura eletrônica simples**, sem assinatura criptográfica PAdES/ICP-Brasil, certificado do profissional ou carimbo do tempo certificado. O desenho/IP/horário isolados não garantem autoria nem aceitação jurídica. O aceite por OTP reforça a prova, mas não verifica documento de identidade ou capacidade civil. A assinatura do paciente em contrato/consentimento não substitui a autoria profissional de laudos e outros documentos psicológicos. Para esses casos, avaliar a assinatura/certificação exigida e conservar o arquivo assinado externamente.

## Assistente do terapeuta

Configurações → Mensagens automáticas → Seu assistente no WhatsApp. O profissional autenticado informa seu próprio telefone com DDD, aceita o uso específico de WhatsApp/IA e envia `VINCULAR <código>` daquele número ao remetente Twilio. Código de vínculo tem 80 bits e expira em 10 minutos. O número é único por conta e só fica habilitado após webhook autenticado recebido do telefone esperado. Desativar remove o vínculo e descarta rascunhos/envios pendentes.

O webhook reconhece o terapeuta antes do roteamento de pacientes; mantém a inbox existente para os demais remetentes. Aceita texto, inclusive payload de botão, ou um único áudio suportado. Imagens/documentos/múltiplos anexos recebem orientação explícita. O menu numérico funciona sem cadastrar um Content SID adicional:

```text
MENU
1 — Cadastrar paciente
2 — Adicionar receita
3 — Adicionar despesa
CANCELAR — Descartar rascunho
```

Depois da escolha, o terapeuta envia os dados, recebe a transcrição/resumo e corrige o que precisar. O único comando que grava é `CONFIRMAR <código atual>`, digitado como texto. `sim`, `ok`, código antigo, instrução do modelo ou áudio dizendo confirmar não autorizam a mutação. Qualquer reinterpretação invalida o código anterior. Rascunho expira após 30 minutos sem renovação.

O modelo apenas produz campos estruturados. Zod e as validações brasileiras existentes são aplicados no servidor; o modelo não acessa banco ou ferramentas. CPF inválido, data inválida, telefone inválido e valor não positivo não passam. Paciente novo fica sem consentimentos de mensagens; esses consentimentos precisam ser coletados separadamente. Financeiro do protótipo é manual, sem vínculo automático por nome e sem recorrência; o resumo explicita essas condições e a situação previsto/efetivado.

`AssistantJob` no PostgreSQL é a fonte durável, com payload cifrado e deduplicação por SID. A fila `clinica-full-assistant` leva apenas IDs ao Redis. O mesmo container `worker` executa uma fila separada, com concorrência 1 e serialização de comandos por vínculo. Cadastro/lançamento, estado da conversa, conclusão do comando e outbox da resposta são atômicos. Reentregar o webhook não repete a mutação. Há recuperação a cada 15 segundos, tentativas limitadas e backoff para falhas de processamento. O piloto mantém uma conexão de banco durante o processamento serializado, com timeout de 150 segundos; medir antes de ampliar concorrência/escala.

Respostas livres só são enviadas dentro das 24 horas após mensagem do terapeuta. Fora da janela, expiram em vez de burlar a política com Body livre. O código não inicia campanhas/conversas proativas. Envio externo não oferece exatamente-uma-vez: timeout/quebra após possível aceite da Twilio fica `uncertain`, sem reenvio automático ambíguo; verificar console e retomar por MENU. “Processado” indica processamento/aceite conhecido, não comprova entrega final ao aparelho.

Áudios: máximo de 10 MB e 2 minutos. Download autenticado somente da conta Twilio configurada; redirect permitido apenas ao CDN protegido `mms.twiliocdn.com`, sem encaminhar credenciais. **Ativar Enforce HTTP Auth on Media URLs na Twilio.** O conteúdo é convertido em memória para WAV mono/16 kHz por FFmpeg e enviado para transcrição; nenhum arquivo de áudio é salvo pela aplicação. Os provedores mantêm suas próprias políticas de retenção. Rascunhos expirados são limpos; jobs terminais cifrados são removidos após 7 dias. Registros de pacientes/financeiro e sua auditoria permanecem.

## OpenAI e custo

Variáveis independentes: `OPENAI_API_KEY`, `OPENAI_EXTRACTION_MODEL` (inicialmente `gpt-4.1-mini`), `OPENAI_TRANSCRIPTION_MODEL` (inicialmente `gpt-transcribe`). O adaptador está separado em `services/assistant/assistant-ai.ts`; a troca de fornecedor não deve alterar a máquina de estados nem o gate de confirmação. Requests de extração usam saída estruturada e `store: false`. Dados Google e prontuários não são enviados a esse adaptador.

A tabela oficial consultada em 11/11/2026 indica US$ 0,0045 por minuto para `gpt-transcribe` (US$ 4,50 por mil minutos), antes de extração, Twilio, impostos e câmbio. Não é uma afirmação de ser o mais barato do mercado. A escolha evita iniciar uma integração nova com os modelos legados de transcrição já anunciados para descontinuação. Avaliar nomes, números, sotaques e ruído com áudios autorizados antes da homologação; a correção humana é obrigatória.

## Ambiente para VPS: mesclar, não sobrescrever

Use `.env.vps.example` e o Compose de produção. **Não copie o `.env.local` inteiro sobre o `.env` da VPS.** Preserve a chave `SENSITIVE_DATA_ENCRYPTION_KEY` já usada pela VPS e seus secrets: trocar a chave sem migração impede abrir os registros cifrados existentes. A chave criada no desenvolvimento não deve substituir a chave clínica de produção. O mesmo valor da VPS precisa chegar a `web` e `worker`.

Preencher/mesclar:

| Grupo | Variáveis/ação |
| --- | --- |
| Twilio | `TWILIO_AUTH_TOKEN`; confirmar Account SID, remetente ONLINE e os sete HX já configurados; `TWILIO_WEBHOOK_URL` e `TWILIO_STATUS_CALLBACK_URL` com HTTPS público em `/api/webhooks/twilio/whatsapp`; validação de assinatura habilitada |
| IA | `OPENAI_API_KEY` e os dois modelos; a chave não estava no ambiente local verificado |
| R2 | `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`; preservar bucket privado `clients`, prefixo `clinica-full` e endpoint; executar `npm run storage:check` |
| URLs | `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_SITE_URL` com o domínio HTTPS da VPS; revisar redirects Google |
| Infra | URLs internas de PostgreSQL/Redis conforme Compose; `REDIS_PASSWORD`; preservar secrets/chave clínica; backup de banco e R2 |
| Jurídico | `LEGAL_OPERATOR_NAME`, `LEGAL_OPERATOR_DOCUMENT`, `LEGAL_OPERATOR_ADDRESS`, `LEGAL_PRIVACY_EMAIL`; as páginas permanecem sinalizadas enquanto faltarem identificação/contato |
| IP | `TRUST_PROXY_IP_HEADER`, por exemplo `x-real-ip`, somente após garantir que o reverse proxy remove/substitui o cabeçalho do cliente; caso contrário fica vazio e o IP será indisponível |

O Compose passa as novas variáveis para os containers e instala FFmpeg no worker. Não copiar `FFMPEG_PATH` do Windows para a VPS. O driver de arquivos de produção é sempre R2. Não enviar `.data` ou fixtures ao Docker/VPS.

Após backup e publicação autorizada do código, aplicar migrations pelo serviço `migrate` e recriar `web` e `worker`. A migration nova é `20261111000100_documents_signatures_assistant`; `migrate deploy` aplica também as migrations anteriores que ainda estiverem pendentes. Não usar reset/db push em produção.

```powershell
npm run integrations:check
npm run integrations:check -- --remote
```

O primeiro comando só checa presença/formato e FFmpeg; não comprova acesso aos provedores. `--remote`, com token, consulta o estado do sender sem enviar mensagem. Os HX preenchidos não comprovam aprovação para business initiated. Sem token não foi possível confirmar o estado ONLINE atual do número próprio.

## Google e páginas públicas

`/termos` e `/privacidade` agora contêm texto efetivo e contato por ambiente. A política descreve autenticação/Agenda, escopos e finalidades, dados/tokens, desconexão, exclusão/retencão, prestadores, transferências, direitos e a política de Uso Limitado do Google. Existe aceite versionado para contas novas e `/aceite` para contas anteriores/Google; não há ativação implícita do assistente por aceitar os termos gerais.

Páginas públicas são apenas uma parte da aprovação Google: publicar no domínio HTTPS efetivamente verificado, informar os mesmos links na tela de consentimento, confirmar domínio e redirects, justificar os escopos necessários, revisar marca/nome do app e fornecer demonstração da integração quando solicitada. Não foi feita alteração no console Google nem promessa de aprovação.

## Referências verificadas

- [MP nº 2.200-2/2001, art. 10 — Câmara dos Deputados](https://www2.camara.leg.br/legin/fed/medpro/2001/medidaprovisoria-2200-2-24-agosto-2001-391394-publicacaooriginal-1-pe.html): base para distinguir ICP-Brasil de outros meios aceitos de prova; não reduz a validade a IP/desenho.
- [Manual CFP de documentos psicológicos, 2025](https://site.cfp.org.br/wp-content/uploads/2025/11/Manual_Orientativo.pdf) e [Resolução CFP nº 6/2019](https://satepsi.cfp.org.br/docs/Resolucao-do-exercicio-profissional-6-2019-Conselho-federal-de-psicologia-BR%281%29.pdf): distinção declaração/laudo, finalidade e responsabilidade profissional.
- [Contrato e pagamento — CRP-SC](https://site.crpsc.org.br/contrato-e-pagamento-na-prestacao-de-servicos-em-psicologia/) e [sugestão de contrato — CRP-DF](https://www.crp-01.org.br/page_3952/Modelos%20de%20Contratos): orientação para cláusulas do modelo inicial; redação própria, sem copiar contratos de terceiros.
- [Clicksign: log de assinatura](https://www.clicksign.com/conteudos-validador/o-que-e-o-log-de-assinatura) e [autenticações](https://developers.clicksign.com/docs/tipos-de-requisitos-de-autenticacao): benchmark de evidências e autenticação, sem afirmar equivalência com a certificação do fornecedor.
- [Receita Federal: despesas dedutíveis e Receita Saúde](https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/preenchimento/manual-mir/pagamentos-ou-doacoes/despesas-dedutiveis): recibo interno do aplicativo não é emissão fiscal oficial.
- [Google: requisitos de verificação](https://support.google.com/cloud/answer/13464321?hl=en): domínio, páginas públicas e divulgação do uso de dados.
- [Twilio: segurança de webhooks](https://www.twilio.com/docs/usage/webhooks/webhooks-security), [API WhatsApp](https://www.twilio.com/docs/whatsapp/api) e [proteção de mídia](https://help.twilio.com/articles/223183748-Prevent-Unauthorized-Access-to-Your-Media-with-HTTP-Basic-Auth): validação, janela de atendimento e download seguro.
- [OpenAI: transcrição](https://developers.openai.com/api/docs/guides/speech-to-text), [saída estruturada](https://developers.openai.com/api/docs/guides/structured-outputs?api-mode=responses), [preços](https://developers.openai.com/api/docs/pricing?latest-pricing-expanded=true) e [descontinuações](https://developers.openai.com/api/docs/deprecations): contrato dos adaptadores e escolha inicial de modelos.

## Pendências reais para homologação

Gate final local: **78 arquivos/245 testes aprovados**, lint sem erros/avisos, typecheck, schema Prisma e Compose válidos e build de produção aprovado. Revisão Playwright autenticada verificou biblioteca, nova versão preservando a anterior assinada, assinatura pelo canvas/aceite e lista real de recibos; Financeiro e assinatura foram revisados em 1440×900 e 390×844. Corrigidos o recarregamento do PDF após assinatura e o confinamento da tabela/abas no celular. Renderização das duas páginas do PDF de QA inspecionada. O smoke de banco/filas/arquivos/OGG continuou aprovado com provedores simulados. Isso não comprova entrega, conta Online ou acurácia de transcrição real.

A revisão geral também confirmou capacidades antigas que ainda se apresentam como indisponíveis: arquivar/algumas alterações cadastrais de pacientes, partes de contato/endereço e planos nas configurações, edição livre do catálogo de mensagens, 2FA, preferências de comunicação e personalização do layout financeiro. Elas não foram transformadas em sucesso simulado nem declaradas concluídas por este slice. Os fluxos reais existentes de agenda, clínica, autenticação e financeiro foram preservados e cobertos pela suíte de regressão; esses itens precisam de priorização explícita antes de chamar todo o produto de encerrado.

Credenciais R2/Twilio/OpenAI e identificação jurídica continuam pendentes. E-mail está configurado, mas a entrega real do OTP não foi testada. É necessário homologar o fluxo com o telefone do próprio operador, áudio autorizado e e-mail sob seu controle, além de assinatura/download no R2 e verificação de escopos/domínio Google. A publicação na VPS e alterações nos consoles externos não foram executadas.

O próximo slice recomendado é homologação operacional, recuperação/backup e assinatura profissional quando necessária; não declarar o aplicativo encerrado/em produção somente pelo gate local. Política de eliminação assistencial, reconciliação de órfãos/marcas d’água e paginação além dos 100 arquivos por paciente ainda precisam de procedimento próprio.
