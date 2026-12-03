# Próxima Spec — homologação e recuperação de produção

Brief revisado em 02/12/2026 com `specify-prompt-engineer`, baseado no roadmap/handoff, overview, product spec, backlog, ADRs, guia de release, roteiro de piloto, prompt Lovable e referências `references/clinica-full` de perfil do paciente, contratos e recibos. Pronto para `/speckit.specify`.

## Feature Intent

- Objetivo: homologar na VPS os fluxos locais de documentos/assinatura e assistente WhatsApp, e transcrições/sínteses revisadas, com operação recuperável e observável.
- Ator: profissional autônomo individual, apoiado pelo operador na configuração externa.
- Valor: comprovar provedores, integridade e recuperação antes de depender do app em produção.

## Contexto atual

Complemento 03/12: recebimento real de VINCULAR confirmado na Twilio; callbacks do sender permanecem vazios. Remetente brasileiro chegou com ID legado sem nono dígito, corrigido localmente no vínculo/roteamento/worker com posse por código e unicidade serializada. Homologar após salvar callbacks e recompilar: variantes com/sem 9 não duplicam conta ou lançamento, remetente/DDD distintos não herdam autorização e números de outros países permanecem exatos. Smoke local com duas contas concorrentes aprovado; nenhuma alteração/envio externo feito pelo agente.

Novo corte 02/12: transcrição manual/importação TXT/VTT/SRT e áudio autorizado (25 MB/90 min), filas clínicas, fontes/versionamento e revisão humana implementados. Migration clínica eleva o total a 15. O usuário escolheu caminho compatível com conta Google gratuita: não exigir Meet pago, Drive ou novos escopos OAuth; preservar texto manual sem conexão. Quatro perspectivas simuladas orientaram persistência real de notas, mood nullable e revisão explícita. Guias: `docs/clinical-transcriptions-and-ai.md` e `docs/product-clinical-review-2026-12-02.md`. Inferência real e restauração ainda precisam de piloto autorizado.

Atualização administrativa: painel `/admin`, login local configurável/lista de e-mails verificados, histórico de sondagens, heartbeat do worker e livro de uso/custos IA por origem já estão implementados (`docs/admin-observability.md`). As duas migrations administrativas permanecem parte do corte atual de 15 migrations. Identidade jurídica ausente é aviso não bloqueante durante testes, por decisão explícita do operador; não exigir CNPJ/empresa para homologação técnica. O usuário puxou `be179ca`, mas seu script parou antes do build na pré-validação jurídica. Publicar esta correção e aplicar containers antes de testar a VPS.

Complemento desta revisão: `.env` efetivo e causa libvips do erro remoto foram confirmados pelo usuário. Modal guiado com expiração/verificação real, UX geral e scripts de diagnóstico/atualização com backup foram implementados localmente. O piloto local exercitou Server Action e webhook assinado sem provedores externos. O arquivo capturado ainda selecionava Sandbox; callbacks preenchidos no console não estavam refletidos na última consulta API. Publicar e aplicar as correções antes do piloto externo; usar `docs/vps-update-2026-12-02.md` e `docs/design-ux-review-2026-12-02.md`.

Editor/PDF privado, versões, recibos, assinatura simples por OTP/canvas/evidências, termos e assistente estão implementados. O usuário comprovou publicação de `5eb2274`/12 migrations. R2 passou em escrita/leitura/remoção temporária real. Em 02/12 a Twilio confirmou sender ONLINE e sete templates APPROVED, mas os callbacks estão vazios. OpenAI autentica/consulta o modelo; inferência/áudio e entrega de OTP não foram homologados. HTTP 500 foi relatado no Financeiro e no paciente, com Previsibilidade funcional: identificar a causa no log e corrigir antes de encerrar. Não sobrescrever o `.env`/chave clínica da VPS com o ambiente local.

## In Scope

- confirmar na VPS a correção do empacotamento libvips reproduzido em Linux e a operação de Financeiro/paciente após publicação, usando logs para investigar qualquer falha remanescente, sem silenciar erros como listas vazias;
- orientar senha para conta Google pelo mesmo e-mail/OTP, sem contornar autenticação ou criar conta duplicada;
- configurar credenciais de modo seguro e verificar sender, modelos, webhook assinado, mídia protegida e regras de entrega;
- testar telefone/e-mail controlados pelo operador: vínculo, menu, áudio autorizado, correções, cancelamento, confirmação, deduplicação e recuperação do worker;
- homologar PDF, fonte/versões, upload/download, OTP, revogação/expiração e evidências no R2;
- acompanhar identificação jurídica como pendência administrativa não bloqueante para testes e conferir domínio HTTPS, links/escopos Google/Limited Use e revogação da Agenda;
- validar autorização dos admins, heartbeat após reinício e histórico de saúde; correlacionar tentativas reais de texto/áudio com o livro de custos sem confundir estimativa, fatura, resposta HTTP e gravação confirmada;
- homologar sessão fictícia/autorizada: texto manual sem Google/sem inferência, importação com locutores, áudio integral, fila recuperada, rascunho corrigido e salvamento explícito;
- validar resumos de sessão e sínteses longitudinais com fontes/versionamento, edição concorrente, origem do custo, fonte alterada, cancelamento e revogação durante processamento;
- comprovar backup/restauração conjunta de PostgreSQL, objetos R2 e chave sensível;
- definir retenção/exclusão assistencial, reconciliação de órfãos/marcas d’água e paginação conforme volume;
- avaliar assinatura profissional adequada aos documentos clínicos, distinguindo-a do aceite do paciente.

## Constraints

Um profissional por conta; autorização por proprietário; segredos/conteúdo clínico fora de logs e Redis; preservar chave de produção e históricos; validação Twilio e opt-ins obrigatórios; nunca salvar saída da IA sem confirmação vigente; não apresentar assinatura simples como ICP-Brasil ou garantia universal; não enviar mensagens de homologação a terceiros sem autorização; preservar UI/fluxos do Lovable sem copiar mock persistence.

## Integrations

Twilio/Meta, OpenAI substituível, SendGrid/Resend, R2 S3, Google OAuth/Agenda, Prisma/PostgreSQL, BullMQ/Redis, Docker/VPS/proxy e FFmpeg. Assinatura profissional certificada depende da finalidade, fornecedor e credenciais próprios.

## Acceptance Shape

- evidência por provedor distingue teste real de simulação;
- conta comum não lê métricas nem executa sondagens; custos desconhecidos permanecem desconhecidos e tentativas pagas sobrevivem ao rollback da operação;
- falta de identidade jurídica não impede atualização/testes e aparece para o operador como aviso explícito;
- webhook repetido/reinício não duplica mutações; confirmação expirada/código antigo não grava;
- erro de transcrição permite correção humana e não gera falso sucesso; áudio não vira texto salvo e IA não vira evolução automaticamente;
- nenhuma captura ou assinatura paga Google é exigida; transcrição manual permanece disponível e áudio requer autorização específica;
- revisão obsoleta é recusada, versão revisada anterior é preservada, consentimento revogado impede novos pedidos e publicação tardia, e jobs incertos não são reenviados automaticamente;
- usuário estrangeiro, arquivo adulterado, OTP inválido, link revogado e assinatura vazia são recusados;
- original, PDF assinado e evidências são recuperáveis após restauração;
- entrega incerta tem retomada explícita, sem reenvio ambíguo;
- políticas públicas correspondem ao uso real e readiness registra bloqueios sem prometer aprovação Google/resultado jurídico.

## Out of Scope

Portal completo do paciente, multi-profissional/secretária, campanhas promocionais, decisões/diagnósticos clínicos por IA, captura automática do Meet, OAuth Drive/Meet, prescrição farmacológica, biometria e sender próprio por profissional.

## Open Questions

- Quais documentos do piloto exigem assinatura profissional certificada e qual meio será adotado?
- Quais metas de restauração/perda aceitável e política de retenção o operador assumirá?
- Quais contatos controlados e áudios autorizados serão usados na homologação real?
