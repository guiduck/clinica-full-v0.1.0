# Roadmap

## Vínculo brasileiro diagnosticado — 2026-12-03

Status: `causa remota identificada e comparação local corrigida; salvar callback/publicar ainda pendentes`.

Mensagem relatada recebida pela Twilio, sender ONLINE e callbacks ainda vazios. ID do remetente chegou sem nono dígito; alias móvel corrigido no vínculo/comandos/worker, mantendo posse por código, isolamento entre contas e endereço do provedor. Modal explica o destino internacional. 31 testes, lint/typecheck e smoke PostgreSQL com concorrência aprovados. Sem migration ou segredo novo; nenhum envio ou mutação remota pelo agente. Seguir `docs/whatsapp-production-pilot.md` e publicar antes de gerar novo código.


## Transcrições e sínteses do acompanhamento — 2026-12-02

Status: `implementado e validado localmente; publicação, inferência real e piloto na VPS pendentes`.

- Espaço por sessão no paciente, com links durante/depois do atendimento; texto manual e importação TXT/VTT/SRT não exigem Google conectado ou plano pago. Conta Meet comum não fornece a transcrição nativa; ajuda em `/ajuda/transcricoes` explica obtenção autorizada e alternativas locais.
- Áudio autorizado de até 25 MB/90 min usa fila própria, armazenamento privado cifrado e conversão integral FFmpeg/FFprobe; resultado fica como rascunho até correção e salvamento explícito. Sem gravação automática do Meet, corte silencioso ou reenvio pago automático após resultado incerto.
- Resumos por sessão e síntese longitudinal têm fontes/versionamento, aprovação humana, preservação de versões revisadas e indicação de fontes alteradas. Não geram diagnóstico nem preenchem evolução automaticamente. Autorizações por paciente separadas para guardar texto e enviar fontes à IA; revogação cancela pendências.
- Queixa/notas agora persistem cifradas com conflito de edição detectado. Humor pode ser não informado, SOAP completo fica visível e evoluções ganham versões. Quatro agentes simularam perspectivas de marketing, design, terapeuta holístico e psicólogo; não representam validação clínica ou jurídica profissional.
- Migration `20261202000300_clinical_session_ai` aplicada localmente (15 no total). Admin distingue `clinical_audio` e `clinical_summary`, filas novas e custo estimado. Compose entrega R2 ao worker, sem nova chave obrigatória.
- Gates locais: lint/typecheck, Compose, quatro testes Python, 477 cenários exercitados no conjunto (falhas antigas corrigidas e rechecadas por arquivo), smoke PostgreSQL, FFmpeg/FFprobe, imagens Linux/Sharp e ações HTTP/Playwright desktop/mobile aprovados. Inferência simulada, nenhum dado real enviado; fixtures isoladas removidas. Evidência detalhada em `docs/handoff.md`.
- Arquitetura/uso: `docs/clinical-transcriptions-and-ai.md`; revisão: `docs/product-clinical-review-2026-12-02.md`. Próximo item é homologação real, restauração e retenção, conforme `docs/next-spec-production-homologation.md`.


## Administração, saúde e custos de IA — 2026-12-02

Status: `implementado e validado localmente; publicação e piloto reais pendentes`.

- Corrigido bloqueio indevido de homologação por identidade jurídica ausente: avisos no admin/páginas públicas e diagnóstico não bloqueante. Nenhuma empresa ou CNPJ é exigido como requisito técnico dos testes.
- Painel `/admin` separado da área profissional, login local configurável e lista de e-mails verificados. Credencial de teste e dois e-mails foram autorizados explicitamente pelo operador; sem senha embutida ou promoção de clientes comuns.
- Prova de posse administrativa separada do cadastro com verificação desligada; segunda migration aditiva `20261202000200_verified_admin_identity`, preservando vínculos Google existentes e reservando a identidade local do admin.
- Saúde/histórico de serviços, heartbeat do worker/FFmpeg, filas persistidas e livro de chamadas de IA por origem/operação/modelo. Estimativas USD preservam tarifas/base e distinguem consumo desconhecido de zero. Registro inicial durável precede requests pagos.
- Migration aditiva `20261202000100_admin_observability` (14 total) aplicada no PostgreSQL local. Implantação continua pelo script de backup/build/recriação, usando o `.env` original. A execução remota relatada parou antes de build/deploy na pré-validação da versão anterior.
- Gate: 102 arquivos/357 testes, 3 regressões Python, lint/typecheck, Compose, duas imagens Linux, conversão Sharp e HTTP/Playwright aprovados; heartbeat/filas/FFmpeg reais em ambiente isolado, sem mensagens ou inferência externa.
- Arquitetura e limites: `docs/admin-observability.md`; comandos: `docs/vps-update-2026-12-02.md`. Próximo item continua homologação real/recuperação; não declarar entrega de WhatsApp, áudio, OTP ou restauração concluída apenas pelo painel.

## UX geral, onboarding e atualização segura — 2026-12-02

Status: `implementado e validado localmente; publicação e piloto reais pendentes`.

- Revisão por três agentes: modal/stepper de vínculo com verificação real e expiração; correções de datas/cores financeiras, cancelamentos, estados indisponíveis, contraste, labels/foco e navegação mobile. Auditoria: `docs/design-ux-review-2026-12-02.md`.
- `.env` efetivo e causa do 500 confirmados pelo usuário na VPS; número ainda Sandbox na captura. Modelos/SIDs públicos orientados. Última leitura Twilio ainda sem callbacks salvos no sender.
- Diagnóstico seguro e atualização com backup implementados em `deploy/`; comandos em `docs/vps-update-2026-12-02.md`. Nenhuma migration nova e nenhum deploy executado pelo agente.
- Gate: 284 testes da suíte +4 novos focados (288), lint/typecheck/build Linux e conversão PNG; Playwright desktop/mobile, pairing por HTTP real local e webhook assinado/deduplicado. Horários de jobs/inbox/dashboard reutilizam fuso brasileiro para evitar divergência servidor/navegador. Provedores externos não enviaram mensagens/áudios durante o teste.

## Retomada da homologação — 2026-12-02

Status: `código de novembro publicado; correção de empacotamento validada localmente, publicação e piloto pendentes`.

- Evidências confirmam deploy de `5eb2274`, 12 migrations e OpenAI nos containers; checkpoints anteriores sobre código não publicado são históricos.
- Consulta atual: sender próprio ONLINE e sete templates APPROVED; callbacks de entrada/status vazios, pendência prioritária. OpenAI autentica/acessa o modelo; transcrição real não comprovada.
- Avançaram importação sob demanda do processador nativo de imagens, cartão de recuperação de falhas privadas, orientação de senha em conta Google, normalização do login, códigos seguros de rejeição Twilio e smoke HTTP autenticado local.
- Reprodução Linux demonstrou libvips ausente no standalone apesar do addon Sharp presente. Incluída no tracing e adicionada conversão PNG obrigatória no runner durante o build. Confirmar páginas após publicação na VPS; log remoto continua útil. Roteiro de piloto: `docs/whatsapp-production-pilot.md`.
- Gate: 253 testes/81 arquivos, lint/typecheck e build Docker aprovados; conversão PNG real no runner e quatro páginas autenticadas por HTTP 200 em Linux/PostgreSQL local. Nenhuma inferência/transcrição/envio externo ou deploy nesta rodada.
- Próximo item: resolver causa remota e homologar provedores/assinatura/recuperação operacional conforme `docs/next-spec-production-homologation.md`. Healthcheck verde não encerra a homologação.

## Rebuild da versão anterior confirmado na VPS — 2026-11-11

O rebuild executado pelo usuário terminou e o healthcheck público retornou HTTP 200 após o 502 inicial de startup. Os novos fluxos ainda não estão publicados: páginas jurídicas públicas permanecem provisórias e a rota de assinatura retorna 404. As alterações locais continuam sem commit/push. Próximo passo de entrega: publicar/disponibilizar o código novo e então atualizar a VPS conforme o guia, com backup e preservação dos secrets. A saúde HTTP não comprova a homologação Twilio/R2/IA ou do worker.

## Complemento de diagnóstico Twilio — 2026-11-11

Token configurado e validado por leitura na Twilio (HTTP 200). Remetente próprio retornou **OFFLINE** e endpoints/método de callback ainda precisam ser configurados no console. Criados trecho secreto ignorado `.env.vps.merge` e guia `docs/vps-final-env-setup.md` para mesclar os valores e aplicar a atualização preservando secrets de produção. Corrigido parâmetro `Channel=whatsapp` no diagnóstico remoto. Nenhum console externo ou VPS foi alterado.

## Complemento de homologação R2 — 2026-11-11

R2 passou no teste real de escrita/leitura/remoção de objeto temporário. Credenciais R2 e chave OpenAI fornecidas no `.env` foram sincronizadas com o `.env.local`, que antes as sobrescrevia com valores vazios; driver ativo passou para R2. O usuário optou pelas mesmas credenciais R2 na produção. Permanecem Auth Token Twilio, endpoint público para o teste local e dados do operador jurídico; a chave OpenAI está configurada, com chamada real ainda não homologada. Nenhum deploy ou envio de mensagem foi feito. Este complemento substitui a lista antiga de credenciais pendentes dos checkpoints abaixo.

## Checkpoint de documentos, assinatura e assistente — 2026-11-11

Status: `fluxos implementados e validados localmente; homologação real e publicação pendentes`.

- Avançaram editor persistido/versionado, PDF, uploads privados, assinatura simples do paciente adulto com OTP/canvas/evidências, arquivamento e recibos reais de pagamentos efetivados.
- Assistente do terapeuta por WhatsApp: vínculo verificado, menu, texto/áudio, transcrição, extração e confirmação obrigatória por código antes de cadastrar paciente/receita/despesa. Nova fila PostgreSQL/BullMQ/Redis. IA foi autorizada explicitamente pelo usuário, ampliando o escopo histórico do plano 003.
- Termos/privacidade públicos com operador por env, aceite versionado e ativação separada da IA; tokens visuais financeiros e hovers padronizados.
- Gate: 78 arquivos/245 testes, lint, typecheck e build aprovados; smoke real de banco/filas/arquivos/OGG/PDF com provedores simulados. Migration nova aplicada localmente. Nenhum envio externo ou deploy.
- Faltam credenciais Twilio/R2/OpenAI, webhook público, identidade jurídica e homologação de e-mail/sender/aprovações Meta. Produção usa R2 e preserva a chave clínica existente. Páginas não garantem aprovação Google; assinatura simples não substitui certificação/autoria profissional.
- Guia: `docs/release-documents-whatsapp.md`. Próxima spec: `docs/next-spec-production-homologation.md`, focada em homologação e recuperação operacional. Checkpoints abaixo são históricos.

## Checkpoint de templates registrados e envio manual — 2026-11-06

Status: `implementado e validado localmente; remetente próprio/aprovações/token e publicação pendentes`.

- Catálogo acompanha os cinco textos operacionais alterados pelo usuário; aniversário mantém o original e mensagem pessoal não muda.
- Templates fixos com preenchimento automático, sobrescrita de variáveis e prévia; qualquer modelo ou texto livre pode abrir WhatsApp por link manual, sem fila ou confirmação de entrega.
- Consultas carregadas sob demanda, com escopo de proprietário/paciente e limite de 20. Servidor preserva texto fixo e mesma ordem das variáveis.
- Sandbox não é usado para templates personalizados; Account SID/HX locais preparados, token ainda ausente. Guia de ambiente e de limitações revisado.
- Validação aprovada: lint, typecheck, 74 arquivos/229 testes e build de produção; nenhum envio real ou smoke na VPS. Sem migration nova nesta rodada.
- A próxima especificação documental continua em docs/next-spec-document-versions-and-signatures.md; ativação Twilio e smoke externo permanecem dependências operacionais.

## Checkpoint R2 e documentos privados — 2026-11-01

Status: `implementado; credenciais, migration e smoke no bucket/VPS pendentes`.

- R2 configurado para `clients/clinica-full`, usando `documents/<userId>/<patientId>` e `images/<userId>`; endpoint e prefixo preenchidos nos ambientes locais e exemplos, credenciais ainda vazias.
- Documentos de paciente passam a gerar/salvar PDFs reais com cabeçalho/marca d’água, aceitar uploads PDF/PNG/JPG, listar arquivos e emitir download autorizado com GET assinado de 60 segundos.
- Configurações salva a marca d’água automaticamente, normaliza a imagem e preserva a referência no PostgreSQL.
- Migration `20261101000100_private_document_storage` cria `PatientDocument` e `UserWatermark`. Nenhum documento existente é apagado; assinatura e recibos permanecem pendentes.
- Guia de credenciais, CORS e deploy: `docs/r2-storage-guide.md`; teste operacional: `npm run storage:check`.
- Validação: Prisma generate/validate, Compose config, lint, typecheck e build aprovados; suíte completa com 69 arquivos/210 testes e mais dois testes focados de processamento de marca d’água aprovados. Não houve gravação real no R2, pois as credenciais estão vazias.
- Próximo brief de documentos: `docs/next-spec-document-versions-and-signatures.md`. Push/inbox e sender próprio seguem nas trilhas já registradas.

## Checkpoint de modelos WhatsApp, PWA e minutas documentais — 2026-10-21

Status: `implementado localmente; migration, Content SIDs e publicação pendentes`.

- Mensagens WhatsApp programadas deixaram de aceitar corpo arbitrário: o compositor expõe somente variáveis dos sete modelos cadastrados e o worker usa `ContentSid`/`ContentVariables`.
- O texto livre de cada modelo é limitado a 1.600 caracteres, quebras de linha são normalizadas e o corpo final também é validado em 1.600. Mensagem totalmente livre abre `wa.me`, não entra na fila e não finge confirmação no inbox.
- O catálogo copiável para aprovação e configuração fica em `docs/whatsapp-template-catalog.md`; a migration `20261021000100_whatsapp_content_templates` preserva modelo, SID e variáveis no PostgreSQL.
- O app ganhou manifest, ícones, aviso de instalação e service worker com suporte básico a Push, sem cache de páginas privadas ou dados clínicos. Assinatura e disparo Web Push ficam para o próximo slice.
- Os seis tipos de documento do paciente agora abrem minutas iniciais completas e editáveis. Persistência, PDF e assinatura continuam explicitamente indisponíveis.
- Gate local aprovado: Prisma generate/validate, lint, typecheck, 64 arquivos/195 testes em execução sequencial e build de produção com 31 rotas. A execução paralela repetiu apenas o timeout conhecido do teste financeiro, que passou isolado e no gate sequencial; permanecem avisos do Recharts em jsdom e de múltiplos lockfiles.
- Próximo brief: `docs/next-spec-pwa-push-and-whatsapp-inbox.md`; onboarding de sender individual permanece em `docs/next-spec-whatsapp-senders-per-professional.md`.

## Checkpoint de fila, inbox e notificações persistentes — 2026-09-23

Status: `implementado e validado localmente; migration, Twilio e smoke na VPS pendentes`.

- PostgreSQL passou a ser a fonte durável de `ScheduledMessage`; BullMQ/Redis faz delayed jobs/retries e um worker em container separado consome fora do request web.
- Boas-vindas por e-mail, confirmação e lembrete de consulta e mensagens manuais por E-mail/WhatsApp entram na fila. Consentimento, contato e paciente ativo são revalidados na entrega.
- A nova inbox `/mensagens` reúne conversa e programadas; o webhook Twilio valida assinatura, grava respostas, atualiza `sent/delivered/read/failed` e abre notificação contextual.
- Notificações de atendimento, receita vencida, aniversário e falha/resposta de mensagem são persistidas, têm ícone/cor próprios, estado lido e links acionáveis.
- Dashboard usa fila real, `Registro financeiro` abre o compositor global, sessão `realizada` usa azul e o gráfico financeiro usa despesa vermelha.
- Compose adiciona `redis` e `worker` na mesma VPS. A migration `20260923000100_reliable_message_queue` cria mensagens, conversa e notificações.
- Gate local aprovado: Prisma format/validate/generate, Compose config, lint, typecheck, 62 arquivos/190 testes e build com 30 páginas/rotas.
- Deploy/configuração: `docs/vps-twilio-queue-guide.md`. Sandbox é apenas teste; produção precisa sender real e templates aprovados para envios fora da janela de 24 horas.
- Próximo brief: `docs/next-spec-whatsapp-senders-per-professional.md`.

## Checkpoint de clareza da agenda e proteção do tutorial — 2026-09-23

Status: `implementado e validado localmente; sem migration`.

- A aba Agenda do paciente não exibe mais o cartão vazio `Horário fixo`.
  Aquele botão apenas abria o mesmo compositor de agendamento e não persistia
  uma regra recorrente, portanto sugeria uma capacidade inexistente.
- O fluxo atual fica explícito: `Agendar sessão` cria uma consulta avulsa ou uma
  sequência semanal limitada de 2 a 52 ocorrências.
- O tutorial mantém o alvo destacado e o próprio cartão interativos, mas as
  quatro regiões externas agora cancelam e interrompem cliques, incluindo
  clique secundário e início de interação por ponteiro.
- Gate completo aprovado: lint, typecheck, 61 arquivos/187 testes Vitest e
  build de produção com 29 rotas. A regressão cobre a Agenda do paciente e o
  bloqueio externo do tutorial; permanecem apenas os avisos conhecidos do
  Recharts em jsdom e de múltiplos lockfiles.
- O próximo slice continua sendo a fila durável PostgreSQL com worker no mesmo
  Compose/VPS. Ele deve retirar boas-vindas, confirmações e mensagens
  programadas do request web e permitir ao profissional escolher `E-mail` ou
  `WhatsApp` em cada envio programado.
- Recorrência semanal indeterminada não deve criar consultas nem receitas
  infinitas. O desenho aprovado para uma spec posterior é uma regra de série
  persistida, materializada em janela móvel pelo worker, com opção de encerrar a
  série e cancelar somente ocorrências futuras ainda previstas.

## Checkpoint de acabamento operacional — 2026-09-22

Status: `implementado e validado localmente; migration e smoke na VPS pendentes`.

- O e-mail de recuperação centraliza o CTA e leva diretamente ao passo de código
  e nova senha, preservando o e-mail informado na query string.
- Anamnese e evolução confirmam o salvamento por toast, sem explicar detalhes de
  criptografia ao usuário. O vínculo da evolução passou a se chamar `Sessão
  vinculada` e o prontuário continua persistindo corretamente.
- A Agenda ganhou uma lista de cards abaixo do calendário. Ela acompanha
  `view` e `date` da URL, mostra exatamente o dia, semana ou mês selecionado em
  ordem cronológica e oferece detalhes, remarcação e cancelamento real.
- O cancelamento mantém agenda e financeiro consistentes, registra auditoria e
  tenta remover o evento correspondente do Google Agenda depois do commit.
- Eventos do Google Agenda usam o nome do paciente como título. A ação `Atualizar
  Google Agenda` também reenvia eventos já sincronizados para corrigir títulos
  antigos, até 100 consultas futuras por execução.
- Despesas manuais podem repetir mensalmente por 2 a 60 meses. As ocorrências são
  criadas em uma transação, preservam o dia quando possível e ajustam meses curtos.
  A migration `20260922000200_finance_expense_recurrence` eleva o total do
  repositório para oito.
- Gate local aprovado: Prisma Client gerado, schema Prisma válido, lint,
  typecheck, 61 arquivos/187 testes Vitest e build de produção com 29 rotas.
  O smoke público confirmou o link direto para o passo de código. Permanecem
  apenas os avisos conhecidos do Recharts em jsdom e de múltiplos lockfiles.
- O app atual não possui worker: e-mail, WhatsApp e Google ainda são chamadas
  síncronas/best-effort. Isso é aceitável para piloto e baixo volume, mas uma
  fila durável é requisito de confiabilidade antes de ativar lembretes ou
  mensagens programadas. Critérios e envelope provisório estão em
  `docs/async-capacity-guidance.md`; o próximo brief continua em
  `docs/next-spec-reliable-message-queue.md`.

## Checkpoint de agenda modular, recorrência e sessão clínica — 2026-09-22

Status: `implementado e validado localmente; migration, configuração e smoke na VPS pendentes`.

- Um `AppointmentComposerProvider` no shell tornou o modal de agendamento
  reutilizável no Dashboard, Agenda, perfil do paciente e pós-cadastro, sem
  navegação intermediária. O campo de data usa calendário acessível em pt-BR.
- Recorrência semanal cria de 2 a 52 consultas com grupo/índice próprios,
  valida conflito em todas as ocorrências e cria uma receita prevista para cada
  uma na mesma transação. A migration
  `20260922000100_appointment_recurrence` eleva o total do repositório para sete.
- O cadastro envia e-mail real de boas-vindas quando há consentimento; falha do
  provider é reportada sem desfazer o cadastro.
- Evoluções manuais exigem vínculo com consulta. Sessões podem terminar antes do
  horário, salvam evolução automaticamente somente quando existe conteúdo e
  exibem Anamnese, SOAP e histórico em accordions funcionais.
- A tela do Google Agenda agora informa o callback separado correto. Produção
  ainda precisa autorizar
  `https://clinica-full.gfig.space/api/integrations/google-calendar/callback`,
  habilitar a Calendar API e adicionar o escopo `calendar.events`.
- Gate local aprovado: schema Prisma válido, lint, typecheck, 59 arquivos/176
  testes Vitest, build de produção com 29 rotas e `git diff --check` sem erros.
  Permanecem apenas avisos conhecidos do Recharts no jsdom e múltiplos lockfiles.
- Próximo passo: corrigir/confirmar a chave clínica da VPS sem destruir dados
  cifrados, publicar e executar smoke. Depois, especificar a fila durável em
  `docs/next-spec-reliable-message-queue.md`; documentos/recibos/assinatura
  continuam como o próximo slice de produto após a confiabilidade operacional.

## Checkpoint corretivo de agenda e cadastro — 2026-09-19

Status: `implementado e validado localmente; publicação e smoke na VPS pendentes`.

- A Agenda passa a gravar datas/horários com offset explícito de São Paulo e a
  posicionar consultas pelo mesmo fuso; registros antigos não são reescritos
  automaticamente, pois uma correção em massa poderia mover consultas válidas.
- Editar/remarcar uma consulta futura e não iniciada é uma mutação real: verifica
  dono e conflito, atualiza a receita prevista vinculada com auditoria e tenta
  atualizar o evento existente no Google Agenda. Consultas efetivadas mantêm a
  data financeira de realização. Cancelar/excluir e horário fixo seguem fora.
- A conexão do Google Agenda fica visível na Agenda; o profissional pode conectar
  a conta e sincronizar até 25 consultas futuras pendentes por ação explícita.
  Falhas do provider não desfazem a consulta e são comunicadas. Não há envio
  automático novo por WhatsApp na remarcação; o profissional deve avisar o paciente.
- CPF de novos profissionais passa a ser persistido. Nome, CPF, especialidade e
  conselho são salvos em Configurações por Server Action; e-mail continua somente
  leitura até haver verificação própria. A migration
  `20260919000100_professional_profile` é necessária antes do novo app na VPS.
- Endereço e contato de emergência opcionais do paciente agora abrem campos reais
  e são persistidos com validação server-side de CEP, telefone e CPF.
- O e-mail de recuperação direciona ao passo de código com o endereço pré-selecionado;
  o tour recalcula o alvo após a animação do menu. Erro de chave clínica deixa de
  expor detalhes internos, mas a chave válida ainda precisa ser configurada.
- Gate local: `prisma generate`, lint, typecheck, 58 arquivos/172 testes Vitest,
  build de produção com 29 rotas e `git diff --check` aprovados. Smoke em navegador
  e inspeção dos logs da VPS não foram executados neste checkpoint.
- Próximo passo: publicar com a migration, verificar a chave AES-256-GCM sem
  substituí-la se já cifra dados, executar smoke de auth/agenda/Google/clínica e
  diagnosticar o `ChunkLoadError` em logs e rede reais. Depois, especificar
  documentos/recibos/assinatura com o brief atualizado.

## Checkpoint auth, e-mail, clínica e calendário — 2026-09-18

- login Google real integrado à sessão própria do sistema, usando o callback
  `https://clinica-full.gfig.space/api/auth/callback/google`;
- confirmação de conta por link e recuperação de senha por código de 6 dígitos,
  expirado em 15 minutos, limitado a 5 tentativas e armazenado somente como hash;
  envio compatível com Resend ou SendGrid;
- Anamnese e evoluções clínicas persistidas no PostgreSQL com payload AES-256-GCM
  e autorização pelo profissional proprietário;
- início/finalização de sessão persistidos; finalizar grava evolução vinculada e
  marca a consulta como `realizada`;
- novas consultas continuam criando receita prevista vinculada ao paciente e
  podem ser copiadas ao Google Agenda quando a integração estiver conectada;
- busca/status de pacientes e data/visão da agenda agora usam query string
  canônica e sobrevivem a reload/compartilhamento;
- migrations `20260918000100_auth_email_clinical_calendar` e
  `20260918000200_password_reset_codes` adicionadas; o ambiente de produção deve
  mostrar **5 migrations** após o próximo deploy;
- gate local aprovado: Prisma generate, lint, typecheck, 55 arquivos/162
  testes e build de produção com 29 rotas/páginas geradas;
- próximo slice recomendado: documentos clínicos, recibos PDF e assinatura
  simples, descrito em `docs/next-spec-documentos-recibos-assinatura.md`.

## Checkpoint financeiro persistente — 2026-09-14

- ledger financeiro real adicionado ao PostgreSQL com receitas, despesas,
  origem manual/consulta, status previsto/efetivado/cancelado e auditoria;
- criação de consulta elegível passa a criar exatamente uma receita prevista na
  mesma transação, usando valor e método do perfil financeiro do paciente;
- migration converte consultas antigas elegíveis sem apagar ou reescrever agenda;
- Financeiro, Previsibilidade, Dashboard e aba Financeiro do paciente leem a
  mesma fonte canônica persistida;
- criação manual, correção, efetivação e cancelamento são ações reais, isoladas
  pelo usuário autenticado e revalidam todos os consumidores;
- gate local: Prisma schema, lint, typecheck, build de 22 rotas e 52 arquivos/
  156 testes aprovados; aplicação da migration ficou pendente para o Compose/VPS
  porque o Docker Desktop local não concluiu a inicialização;
- recibo PDF, cobrança Stripe, pagamentos parciais e planos recorrentes continuam
  em slices próprios, sem sucesso simulado.

## Status geral

Checkpoint definitivo da feature 003 em 2026-09-03:
- validação compartilhada conectada às telas clínicas e de Configurações;
- Dashboard e Previsibilidade sem números financeiros estáticos e com recortes
  derivados da projeção canônica de consultas elegíveis;
- jornada real de Agenda aprovada sem WhatsApp, com bloqueio de término
  anterior/igual ao início e persistência verificada após recarga;
- gate aprovado com lint, typecheck, 49 arquivos/147 testes, build de 22 rotas
  e Playwright 11/11 em desktop/mobile;
- próxima entrega: persistência clínica e proteção de dados sensíveis; o ledger
  financeiro foi antecipado e implementado em 2026-09-14.
Projeto com o `slice paciente/agenda/WhatsApp implementado`, a superfície
principal do protótipo reconstruída em Next.js e o gate visual da feature `003`
formalmente reconciliado. As 384 linhas da matriz estão decididas, os gates
transversais passaram e o primeiro avanço prático de services tornou a criação
de paciente + perfil financeiro uma única transação Prisma.

Checkpoint final da feature 003 em 2026-08-31:
- matriz: 384/384 decididas (`284 equivalent`, `72 unavailable-capability`,
  `28 approved-divergence`, `0 pending`);
- tarefas: 130/130 concluídas após o hardening unitário/de componente final;
- qualidade: lint, typecheck, 87 testes Vitest, build de 22 rotas e Playwright
  com 17 aprovados/2 pulados intencionalmente;
- segurança: audit de produção zerado após upgrade compatível de Next/PostCSS/
  Sharp; relatório em `docs/security-best-practices-report.md`;
- próximo slice: persistência clínica e proteção de dados sensíveis, usando
  `docs/next-spec-clinical-persistence-encryption.md`.

Checkpoint arquitetural de 2026-09-01:
- `AppShell`, `OnboardingTour` e `Tooltip` migrados para pastas de componente
  camelCase com `index.tsx` público e partes internas em kebab-case;
- tour refeito como compound component com store Zustand única, Context de
  composição, hooks de integração e constantes/tipos/utilitários separados;
- removidos estado duplicado, prop drilling do shell, barramento global de
  `CustomEvent`, ternários aninhados e loop contínuo de medição por RAF;
- padrão completo registrado em `docs/frontend-architecture.md` e `AGENTS.md`,
  com enforcement por ESLint e teste arquitetural;
- regressão aprovada: lint, typecheck, 95 testes Vitest, build de 22 rotas e
  Playwright com 17 aprovados/2 pulados em desktop e mobile.

Checkpoint de identidade e onboarding de 2026-09-01:
- [x] substituir a marca pública anterior por `clinica-full` e fixar a URL
  canônica `https://clinica-full.gfig.space` em uma constante compartilhada;
- [x] revisar código, testes e documentação para remover referências públicas à
  marca e ao domínio anteriores;
- [x] alinhar dinamicamente a seta do balão ao centro do alvo destacado usando a
  largura real do cartão e limites seguros nas bordas;
- [x] animar deslocamento do cartão, conteúdo, `clip-path` e spotlight, respeitando
  a preferência de redução de movimento;
- [x] tornar `Especialidade` opcional sem relaxar a validação obrigatória de CPF;
- [x] validar com lint, typecheck, 96/96 testes Vitest e o onboarding completo em
  Playwright desktop `1440x900` e mobile `390x844`.

Checkpoint de hardening de pacientes de 2026-09-01:
- [x] concluir T047/T048 para lista e perfil de pacientes;
- [x] cobrir filtros, estados vazios, abas/URL, dados legados e ações contextuais;
- [x] distinguir `Restaurar paciente` de `Arquivar paciente` sem simular mutação;
- [x] validar lint, typecheck, 35 arquivos/102 testes e build de 22 rotas.

Checkpoint de encerramento da feature 003 em 2026-09-01:
- [x] abrir a Agenda com o paciente criado sem corrida com o fechamento do wizard;
- [x] desabilitar horários finais anteriores ou iguais ao início;
- [x] permitir consulta sem WhatsApp com aviso e sem notificação falsa;
- [x] concluir T070/T071, T081-T084, T097-T099 e T111/T112;
- [x] documentar o ledger futuro em `docs/next-spec-financial-ledger-persistence.md`;
- [x] encerrar a feature com 130/130 tarefas e 384/384 linhas decididas.
- [x] validar typecheck, lint, 48 arquivos/141 testes e build de 22 rotas.

Marco atual:
- documentacao base pronta
- workflow do `Spec Kit` inicializado
- skills auxiliares criadas
- primeira feature oficial implementada: `001-bootstrap-landing-login`
- app web Next.js movido para `apps/web` para preparar o repositorio como monorepo
- arquitetura base real adicionada: `src/app/(public)`, `src/app/(private)`, middleware, server actions, services, API wrapper, Prisma e Postgres local
- middleware ajustado para permitir Server Actions em rotas de auth sem travar o redirect client-side em 307
- guia rapido de Prisma criado em `docs/prisma-development-guide.md`
- login/cadastro agora sao funcionais com sessao em cookie HttpOnly
- validadores de formulario/API centralizados em `apps/web/src/utils/validators`, com um arquivo por fluxo e exports de `schema`, `resolver` e tipos de input
- decisao arquitetural reafirmada: services internos podem chamar Prisma diretamente no servidor; Route Handlers ficam para APIs HTTP, webhooks e integracoes externas
- spec `002` revisada para incluir financeiro inicial: metodo/dados de pagamento do paciente sao pre-condicao para criar consulta, junto com configuracao de WhatsApp
- slice `002-paciente-agenda-whatsapp` implementado em `apps/web`: pacientes, financeiro inicial por metodo, agenda com bloqueios e tentativa de confirmacao WhatsApp
- submodulo de referencia atualizado de `1ecff9d` para `226e5ab`, incorporando
  mudancas amplas em dashboard, agenda, pacientes, financeiro, mensagens,
  onboarding e configuracoes
- migration Prisma `20260527000200_paciente_agenda_whatsapp` aplicada com sucesso
  no PostgreSQL local em 2026-08-27
- validacao de 2026-08-27: `lint`, `typecheck` e `build` passaram; `test`
  terminou com 45/47 testes passando e 2 falhas porque datas fixas do teste de
  agendamento agora estao no passado
- as vulnerabilidades históricas foram revisadas e corrigidas sem upgrade major;
  `npm audit --omit=dev` reporta 0 em 2026-08-31
- inventario integral do prototipo criado em
  `docs/prototype-feature-inventory.md`
- proximo prompt de spec criado em
  `docs/next-spec-prototype-front-reconstruction.md`
- feature `003-prototype-front-reconstruction` especificada, esclarecida, planejada
  e decomposta em tarefas; fundacao e User Story 1 concluidas (T001-T043)
- migration `20260827000300_prototype_front_reconstruction` aplicada no PostgreSQL
  local e Prisma Client normal regenerado
- login, criacao de conta, recuperacao indisponivel honesta, shell responsivo,
  notificacoes reais, logout e onboarding persistente reconstruidos com shadcn/ui
- validacao Playwright do gate US1: 17 cenarios, 15 aprovados e 2 pulados de forma
  intencional para nao duplicar mutacoes reais no projeto mobile
- dashboard completo com atalhos, próximos atendimentos, lembretes, gráficos,
  mensagens e preferências de layout alimentados pelos services existentes
- pacientes reconstruídos com busca/filtros, wizard real de duas etapas, perfil
  com seis abas, Anamnese completa, evolução livre/SOAP e documentos com
  editor, preview e assinatura em canvas mantidos somente em memória
- agenda reconstruída em dia/semana/mês, com criação real, detalhes e workspace
  de sessão; mutações sem service continuam explicitamente indisponíveis
- financeiro e previsibilidade foram inicialmente reconstruídos a partir de
  pacientes/perfis/consultas; desde 2026-09-14 usam o ledger real, enquanto
  recibo e cobrança externa continuam sem simulação
- configurações reconstruídas nas cinco abas, com validações brasileiras e
  bloqueio honesto das persistências ainda não implementadas
- checkpoint automatizado de 2026-08-31: 79/79 testes Vitest, lint, typecheck e
  build aprovados; suíte Playwright integral aprovada com 17 cenários
  executados e 2 mutações reais puladas intencionalmente no projeto mobile,
  cobrindo desktop `1440x900` e mobile `390x844`
- feedback visual final de 2026-08-31 incorporado: a lista de pacientes não
  reserva altura vazia com poucos registros; dropdowns ocupam a largura do
  gatilho; e os horários da Agenda usam seletor clicável em 24 horas, com ícone
  de relógio e intervalos de 10 minutos

## Fases
### Fase 0 - Fundacao documental e workflow
Status: `concluida para o bootstrap inicial`

Objetivo:
- consolidar escopo, stack e backlog
- preparar contexto para outros modelos
- preparar fluxo de especificacao com Spec Kit

Entregas:
- [x] `docs/project-overview.md`
- [x] `docs/project-requirements.md`
- [x] `docs/lovable-prototype-prompt.md`
- [x] `docs/specs/mvp-product-spec.md`
- [x] `docs/decisions/0001-mvp-stack.md`
- [x] `docs/backlog/spec-kit-backlog.md`
- [x] `docs/handoff.md`
- [x] `docs/roadmap.md`
- [x] `docs/prisma-development-guide.md`
- [x] constituição do projeto ratificada em `.specify/memory/constitution.md`
- [x] skill `specify-prompt-engineer`
- [x] skill `lovable-prompt-engineer`
- [x] integracao leve da skill de specify ao Spec Kit
- [x] integracao da skill `specify-prompt-engineer` ao comando de constitution
- [x] primeira feature real criada com `/speckit.specify`
- [x] primeiro slice implementado em `apps/web`
- [x] arquitetura server-first definida como padrao do projeto
- [x] login/cadastro/dashboard privados funcionais
- [x] convencao de validators em `src/utils/validators`

### Fase 1 - Primeiro slice especificado
Status: `concluido`

Objetivo:
- criar a primeira feature oficial do projeto via Spec Kit

Slice entregue:
- `bootstrap landing + login placeholder`

Entregas esperadas:
- [x] feature criada em `specs/001-bootstrap-landing-login/spec.md`
- [x] clarificacoes resolvidas
- [x] plano tecnico gerado
- [x] tasks geradas
- [x] implementacao validada com `test`, `lint`, `typecheck` e `build`
- [x] smoke test real de auth validado com Postgres local

### Fase 1.1 - Paciente, agenda e WhatsApp
Status: `implementado; migration local aplicada; validacao manual/integracoes pendentes`

Slice alvo:
- `criar paciente -> cadastrar financeiro inicial -> agendar consulta -> enviar WhatsApp`

Entregas esperadas:
- [x] brief pronto em `docs/next-spec-paciente-agenda-whatsapp.md`
- [x] feature criada via `/speckit.specify` em `specs/002-paciente-agenda-whatsapp/spec.md`
- [x] clarificacoes resolvidas, incluindo conflito de agenda, duplicidade, webhook fora do slice, status de notificacao e pre-condicoes de WhatsApp/pagamento
- [x] plano tecnico gerado em `specs/002-paciente-agenda-whatsapp/plan.md`
- [x] tasks geradas em `specs/002-paciente-agenda-whatsapp/tasks.md`
- [x] implementacao criada em `apps/web`
- [x] testes unitarios/integracao adicionados para validadores, services, actions e notificacao
- [x] checks originais passaram: `lint`, `typecheck`, `test`, `build`
- [x] aplicar migration no Postgres local
- [ ] estabilizar os 2 testes de agendamento dependentes de data
- [ ] validar fluxo manual completo com banco e credenciais/sandbox de WhatsApp

### Fase 1.2 - Reconstrucao integral do frontend
Status: `concluída`

Slice alvo:
- `paridade integral do frontend Lovable -> arquitetura reutilizavel -> services progressivos`

Entregas esperadas:
- [x] referencia Lovable atualizada para `226e5ab`
- [x] inventario funcional/mercadologico em `docs/prototype-feature-inventory.md`
- [x] brief pronto em `docs/next-spec-prototype-front-reconstruction.md`
- [x] requisitos de Zod, CPF, mascaras e datas `dd/mm/aaaa` registrados
- [x] padrao de `constants.ts`, hooks, formatters/validators/masks separados e
  funcoes puras registrado
- [x] feature criada via `/speckit.specify`
- [x] clarificacoes resolvidas
- [x] plano tecnico gerado
- [x] tasks geradas
- [x] matriz de paridade criada por rota/fluxo em desktop e mobile
- [x] infraestrutura compartilhada, validacoes brasileiras e contratos de capacidade
- [x] gate de autenticacao publica, shell privado e onboarding (US1/T001-T043)
- [x] revalidacao corretiva do shell/onboarding: rail compacto, Sheet sobreposto,
  spotlight por `clip-path`, alvos por id, posicionamento adaptativo, URL
  `?onboarding=<passo>` e travessia ate Configuracoes nos 16 passos
- [x] superfície de pacientes: lista, wizard real e perfil com seis abas
- [x] superfícies de agenda, dashboard, financeiro, previsibilidade e configurações
- [x] fluxos clínicos/documentais transitórios completos, sem persistência sensível
- [x] evidência Playwright central em desktop e mobile em
  `output/playwright/evidence`
- [x] fechamento integral da matriz e validacao final da feature

Métricas do fechamento formal em 2026-09-01:
- 384/384 linhas da matriz decididas e nenhuma `pending`;
- 130/130 tarefas concluídas;
- descarte de rascunhos, auditorias transversais, regressão, bundle e smoke
  desktop/mobile foram executados.

### Fase 2 - MVP operacional do terapeuta
Status: `em andamento; núcleo operacional persistente disponível`

Objetivo:
- entregar o nucleo vendavel para autonomos individuais

Modulos:
- [x] auth por e-mail/senha com sessão persistida e cookie HttpOnly
- [x] criação, listagem e perfil de pacientes persistidos no PostgreSQL
- [x] agenda (criação, conflito, sessão e sincronização opcional com Google)
- [ ] notificacoes via WhatsApp
- [x] prontuario básico (Anamnese e evolução/SOAP criptografadas)
- [x] financeiro básico persistente (ledger, previsão, efetivação e despesas)
- [ ] documentos
- [ ] assinatura simples
- [x] dashboard

### Fase 3 - Hardening e producao
Status: `nao iniciado`

Objetivo:
- tornar o MVP seguro e operavel em ambiente real

Entregas:
- [ ] auditoria basica
- [ ] politicas LGPD essenciais
- [ ] exportacao/exclusao minima
- [ ] validacao com usuarios reais
- [ ] ajustes de UX

### Fase 4 - Expansao de produto
Status: `futuro`

Objetivo:
- abrir novas frentes apos validar o nucleo

Possiveis frentes:
- [ ] conta do paciente
- [ ] portal do paciente
- [ ] solicitacao de agendamento com aprovacao do terapeuta
- [ ] IA para transcricao e automacoes internas
- [ ] servico separado em `FastAPI` se a complexidade justificar
- [ ] assinatura avancada com provider externo

## Decisoes congeladas por agora
- MVP = `profissional autonomo individual`
- prototipo Lovable = fonte padrao de verdade para produto/UX quando houver duvida, salvo override explicito por seguranca, LGPD, acessibilidade, arquitetura production-ready ou escopo reduzido
- implementacao = production-ready em `Next.js`, com foco em seguranca, performance e escalabilidade
- UI = `shadcn/ui` mantendo continuidade visual do Lovable
- WhatsApp = `sim/nao`
- `DSM/CID` = campo manual
- recibo = PDF interno
- assinatura = simples, em modal, com `IP` e `sessao`
- patient portal = futuro
- metodo/dados de pagamento do paciente = pre-condicao para criar consulta no fluxo operacional inicial
- metodos de pagamento iniciais = PIX, cartao, dinheiro e convenio, exigindo apenas os dados necessarios ao metodo escolhido
- planos de atendimento/cobranca devem viver no `Financeiro` como aba/subsecao, nao na anamnese
- campo `contrato terapeutico` nao deve ficar em anamnese; contratos/planos pertencem ao financeiro
- services server-side chamam Prisma diretamente para regras internas do app
- route handlers sao usados quando a fronteira HTTP e necessaria: API externa, webhook, integracao, mobile/futuro cliente separado ou cache HTTP especifico
- formularios com `react-hook-form` devem usar resolvers exportados de `src/utils/validators/<fluxo>.ts`
- frontend do prototipo no commit `226e5ab` = baseline congelada de paridade para
  a proxima spec
- datas de entrada/exibicao = `dd/mm/aaaa`; o usuario nao deve ver `mm/dd/yyyy`
- CPF/CNPJ/telefone/CEP/moeda = mascaras e schemas reais reutilizaveis, com Zod no
  cliente e servidor
- helpers deterministicos = funcoes puras e imutaveis; formatters, validators e
  masks ficam em pastas separadas
- opcoes e metadados fixos = `constants.ts` proximos ao dominio; paginas nao devem
  concentrar todo estado e logica, usando componentes e hooks quando agregarem valor
- controle visual sem service pronto deve informar indisponibilidade, sem sucesso ou
  persistencia falsos

## Bloqueios e duvidas
- padrao juridico/contabil do recibo
- nivel juridico necessario da assinatura
- modelo inicial de cobranca online
- auth inicial so Google ou Google + e-mail/senha
- nivel de auditoria/versionamento do prontuario no primeiro corte

## Proxima acao recomendada
Concluir primeiro o gate de produção do checkpoint de 2026-09-22, incluindo a
sétima migration, chave clínica, callback/escopo do Google Agenda e smoke manual.
Depois, executar `/speckit.specify` com
`docs/next-spec-reliable-message-queue.md` para tornar e-mail/WhatsApp agendáveis
e resilientes. O slice de produto
`docs/next-spec-documentos-recibos-assinatura.md` permanece na sequência.
Horário fixo configurável e cancelamento continuam decisões separadas, sem
sucesso simulado.

Checkpoint funcional de 2026-08-31:
- rotas centrais do protótipo reconstruídas com shell, tour de 16 passos,
  dashboard, pacientes, agenda, financeiro, previsibilidade e configurações;
- criação de paciente e perfil financeiro usam as fronteiras reais existentes;
  agregados financeiros são derivados de consultas reais;
- Anamnese, Prontuário, documentos, assinatura, recibos, ledger editável, planos,
  templates e configurações avançadas não reportam sucesso falso;
- Playwright cria paciente real, percorre as superfícies clínicas/documentais e
  valida overlays e responsividade nos dois viewports fixos.

Checkpoint corretivo de 2026-08-27:
- o onboarding anterior foi rejeitado por funcionar como modal central; foi
  substituido pelo fluxo guiado do prototipo, com recorte clicavel, Sheet/menu
  controlados, persistencia e continuidade de rota;
- `/configuracoes`, `/financeiro` e `/financeiro/previsibilidade` deixaram de
  retornar 404, mas continuam incrementos parciais e nao tiveram seus gates de
  pagina marcados como concluidos;
- Dashboard recebeu resumo real inicial e Agenda deixou de expor data americana,
  sem antecipar a aceitacao dos respectivos gates de paridade;
- validacao: 79 testes Vitest, typecheck e build passaram; o E2E dos 16 passos
  passou em desktop `1440x900` e mobile `390x844`.

## Checkpoint de infraestrutura de produção — 2026-08-31

Status: `scaffold de VPS implementado e validado localmente; ativação remota pendente`.

- [x] configurar Next.js standalone para self-hosting;
- [x] criar Dockerfile multi-stage com OpenSSL compatível com Prisma;
- [x] criar Compose de produção com migration, app e PostgreSQL sem porta pública;
- [x] tornar a porta local do app configurável por `APP_PORT`;
- [x] criar exemplo de ambiente da VPS e endpoint de saúde;
- [x] documentar Vercel DNS, Caddy, submódulos, deploy e atualização;
- [x] validar Compose, typecheck, build, imagem e healthcheck do container;
- [x] autenticar na VPS, inventariar serviços e reservar a porta local 3101;
- [ ] criar registro A do subdomínio para `216.158.236.156`;
- [ ] executar primeiro deploy, migration e smoke persistente;
- [ ] validar e recarregar o Caddy real sem interromper os sites existentes;
- [ ] confirmar HTTPS, login e persistência depois de reiniciar containers.
