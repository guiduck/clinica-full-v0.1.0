# Handoff

## Diagnóstico Twilio do vínculo — 03/12/2026

O operador enviou VINCULAR e o app continuou aguardando. Consulta API somente de leitura confirmou sender próprio ONLINE e a mensagem exata inbound/received às 14:11 de 03/12 (Brasília), sem erro, com origem correspondente ao telefone cadastrado. O destino/DDD internacional estão corretos. Verificação detalhada mostrou que o ID do remetente omite o nono dígito; a comparação exata no app também precisava de correção. O sender persiste com incoming callback vazio, método nulo e status callback vazio. Preencher campos no console sem salvá-los ou somente configurar `.env` não encaminha eventos. Correção local concluída: aliases móveis brasileiros na geração/ativação/roteamento/worker, identidade serializada e ocupação conferida na ativação, endereço recebido preservado para respostas. Modal orienta formato internacional. Próximo passo: salvar endpoints no sender correto, conferir persistência, publicar/recompilar web e worker e gerar novo código; não vincular manualmente nem reprocessar mensagem antiga. Health HTTP200 e webhook sem assinatura403. Nenhum segredo/conteúdo pessoal registrado; nenhuma mensagem ou mutação externa realizada. Detalhes em `docs/whatsapp-production-pilot.md`.


Validação do ajuste de 03/12: 31 testes de aliases/vínculo/worker/actions/modal, typecheck global e ESLint focado passaram. Novo smoke durável `scripts/smoke-whatsapp-pairing.ts` passou no PostgreSQL local, inclusive duas contas concorrentes, DDD distinto, expiração e deduplicação; fixtures removidas, nenhuma mensagem ou request externo de escrita. Sem migration/env novo; sem novo build Docker nesta correção. As consultas externas foram GET apenas. Não afirmar que os callbacks já foram salvos ou a VPS recebeu o código novo.

## Transcrições, revisão de IA e quatro perspectivas — 2026-12-02

Esta seção é o checkpoint mais recente e substitui escopos históricos que tratavam IA de acompanhamento como futura. Base inicial desta rodada: HEAD `1fc8023` (admin/observabilidade já commitados pelo usuário); nenhuma publicação ou alteração remota foi feita pelo agente. Pedido novo: transcrição por sessão, síntese do acompanhamento no paciente e revisão por quatro agentes. O usuário priorizou conta Google gratuita e aceitou texto manual sem conexão/cadastro Google.

Implementados: aba Transcrições e IA, atalho durante/depois da sessão, ajuda `/ajuda/transcricoes`, importação TXT/VTT/SRT e upload autorizado de áudio de até 25 MB/90 min. Não há escuta automática/recorder do Meet ou novos escopos OAuth. Google nativo requer edição elegível; obter texto/áudio externamente continua responsabilidade do profissional, com informação/autorização específicas. Salvar texto manual não faz request pago. Áudio é transcrito por fila, corrigido e salvo explicitamente; nunca entra automaticamente no registro.

Resumos por sessão usam fontes daquela sessão; síntese longitudinal usa evoluções e resumos revisados e atuais, com período explícito. Seis seções descritivas citam fontes, sem inferir diagnóstico/conduta/score. Rascunho não substitui evolução; profissional edita e confirma revisão. Versão revisada anterior é preservada durante nova geração. Corrigir/remover fonte sinaliza desatualização e impede aprovar draft antigo. Leitura de fonte autentica dono/paciente/sessão, versão e hash. Limite de 100 fontes/240.000 caracteres é recusado sem cortar conteúdo.

Autorizações de guardar transcrição e enviar fontes à IA são distintas por paciente e declaradas pelo profissional; opt-in WhatsApp é independente. Revogação cancela pendências e apaga drafts/inputs, preservando revisados. Worker revalida antes de chamadas/publicação, filas transportam IDs e falhas não expõem Prisma/PHI em Redis. Arquivos de áudio cifrados são removidos com recuperação da limpeza; texto salvo fica versionado até remoção explícita. Resultado ambíguo não é reenviado automaticamente.

Corrigidos achados das perspectivas simuladas: queixa/notas agora têm persistência cifrada e conflito de edição detectado, humor começa não informado, SOAP completo e histórico de versões das evoluções; finalizar sessão não exige IA/transcrição. Notas legadas permanecem fallback plaintext até salvamento explícito, sem backfill automático. Não confundir os agentes com especialistas humanos ou aprovação clínica/jurídica. Relatório em `docs/product-clinical-review-2026-12-02.md`; arquitetura em `docs/clinical-transcriptions-and-ai.md`.

Migração `20261202000300_clinical_session_ai` gerada e aplicada no PostgreSQL local (15 total). Campos novos cifrados, mood nullable, histórico aditivo. Compose repassa R2 ao worker e modelo opcional `OPENAI_CLINICAL_SUMMARY_MODEL`; upload de áudio exige isso, FFmpeg/FFprobe e filas. Limites de corpo web/middleware 30 MB; proxy deve aceitar o mesmo. Diagnóstico VPS passou a conferir R2 web/worker e FFprobe. Termos/política 02/12 atualizados, sem exigir CNPJ para testes; `store: false` não promete retenção zero do provedor.

Validação concluída: typecheck e ESLint globais aprovados; Compose validado com exemplo sem segredos; quatro regressões Python passaram. Suíte completa executada uma vez: 117 arquivos/473 casos, com 468 aprovados e cinco falhas de fixtures/expectativas antigas. Corrigidos somente esses testes e reexecutados os cinco arquivos afetados (39 aprovados, incluindo três regressões novas de Prisma/FFprobe). Após o ajuste final de cancelamento em fila, 50 testes de workflow/processor/workspace passaram. São 477 cenários no conjunto atual, sem repetir toda a suíte após os ajustes focados. Relatórios locais ignorados em `.data/clinical-ai-final-suite.json` e `.data/clinical-ai-fixed-tests.json`.

Smoke `cd apps/web && npx tsx scripts/smoke-clinical.ts` passou em PostgreSQL real local com respostas IA interceptadas: cifragem, CAS concorrente, remoção/reinserção, rascunho→revisão, longitudinal, isolamento, fonte alterada e revogação. Três eventos simulados no livro, fixture removida, nenhum request externo. FFmpeg/FFprobe Linux também processaram WAV/WebM sintéticos integralmente, sem sobras temporárias. Imagens Linux finais web/worker aprovadas, incluindo conversão PNG Sharp no runner. Worker em banco/Redis isolados publicou as quatro filas prontas e ferramentas de áudio disponíveis; shutdown marcou stopped/queueReadyfalse. Nenhuma mensagem ou inferência foi executada.

Playwright contra o runner final: ações HTTP reais de permissões, salvar/recarregar transcrição, leitura da versão citada, edição/aprovação de resumo sintético, correção da fonte com aviso stale e revogação. Verificação direta no PostgreSQL confirmou duas versões cifradas, resumo revisado preservado e permissões desativadas; zero eventos de IA nesse banco. Desktop1440x960/mobile390x844, um main, sem overflow horizontal e console zero erros/avisos. Ajuda mobile inspecionada visualmente. Screenshots em `apps/web/output/playwright` ignorado. Três containers/banco isolados e sessão fictícia removidos; PostgreSQL/Redis normais preservados. Não houve commit/push/deploy, inferência real, captura Meet ou áudio real de paciente. Homologação paga autorizada, retenção/backups e pesquisa com profissionais reais continuam pendentes.

Não declarar inferência real/qualidade clínica ou VPS homologadas. Próximo passo: concluir gates locais, publicar com revisão e seguir `docs/vps-update-2026-12-02.md`; depois piloto controlado com áudio autorizado, revisão humana, custos/filas e recuperação. Não sobrescrever `.env`, credenciais PostgreSQL ou chave clínica existentes.


## Administração e retirada do bloqueio jurídico — 2026-12-02

O usuário esclareceu que ainda está em testes, sem empresa/CPF-CNPJ definido para o produto. A execução fornecida parou em `prevalidacao` por uma única pendência jurídica e NÃO chegou a build/recriação. Corrigido o diagnóstico para `AVISO` não bloqueante nesses três campos; preservação de credenciais PG/chave clínica e pendências técnicas continuam bloqueantes. Regressão Python cobre ambos os caminhos e não imprime valores. Não pedir dados jurídicos como condição técnica de deploy.

Implementado painel `/admin` e login `/admin/login`, separados da aceitação jurídica da área profissional. O usuário autorizou explicitamente `admin`/`admin123` para testes, conta interna `admin@ia-prova.local` e `guiduck02@gmail.com,fullclinica@gmail.com` como administradores por conta verificada. Os três valores estão no `.env.local` ignorado e no guia para copiar SOMENTE essas linhas ao `.env` remoto. Sem senha/e-mails pessoais padrão no código; sem `ADMIN_PASSWORD`, login local fica desativado. Papel e lista são conferidos no servidor, ações repetem o guard; clientes não acessam métricas nem sondagens.

O painel lê resultados/histórico e contagens, e botão manual executa sondagens limitadas de leitura. Worker publica heartbeat a cada 15s com prontidão das filas/FFmpeg; com mais de 60s fica indisponível. E-mail/Google são configuração, não teste real de entrega/login. Livro persistido de IA guarda tentativas/custos por origem/operação/modelo sem conteúdo privado. Insert anterior ao request é obrigatório e independente da transação do assistente; falha final preserva `started`. Preço/consumo desconhecido não é zero; duração WAV estimada é identificada. Detalhes: `docs/admin-observability.md`.

Revisão da autorização separou `emailOwnershipVerifiedAt` do flag legado `emailVerifiedAt`, pois cadastro com verificação desligada pode preencher este último sem prova de posse. Apenas Google verificado/link ou código de e-mail correto preenchem o campo novo. Migration `20261202000200_verified_admin_identity` preserva vínculo Google existente correspondente ao e-mail; não concede poderes por cadastro automático. O endereço interno do admin é reservado no cadastro/login público, e autenticação administrativa limpa senha pública/sessões anteriores antes de criar a sessão autorizada. Smoke real no PostgreSQL confirmou migration, preservação Google, recusa de cadastro sem prova e limpeza das sessões.

Migration `20261202000100_admin_observability` adiciona `User.role`, `AiUsageEvent`, `ServiceCheck`, `ServiceHeartbeat`, `AdminLoginThrottle`; aplicada localmente, 14 no total. Smoke em banco local isolado confirmou migrations, agregação/custo decimal, sobrevivência do livro ao rollback, ausência de conteúdo privado e duas contas na lista; respostas IA simuladas, sem inferência/envio real. Typecheck/lint, Compose com ambiente fictício e 3 regressões Python passaram. Suíte final: 102 arquivos/357 testes aprovados, em execução sequencial com timeout local de 15s (a rodada paralela inicial teve dois timeouts antigos, ambos aprovados isolados). Playwright confirmou login/refresh/logout reais, desktop1440/mobile390 sem overflow horizontal e console sem erros/avisos. HTTP Linux comprovou visitante redirecionado, cliente 404 sem métricas e ambas as contas autorizadas 200. Imagens finais web/worker Linux aprovadas; conversão PNG com Sharp passou. HTTP da imagem final também recusou e-mail da lista sem prova de posse. Worker real em banco/Redis isolados publicou heartbeat recente com filas/FFmpeg prontos; contador de IA permaneceu em quatro fixtures, sem envio/inferência externa.

Estado externo: usuário já publicou/puxou `be179ca`, porém parou antes de aplicar a imagem nova. Não confundir commit presente na VPS, `.env` editado ou health verde com container atualizado. Estas mudanças administrativas ainda são locais, sem commit/push/deploy pelo agente. Publicar primeiro; seguir `docs/vps-update-2026-12-02.md`, editar apenas os valores necessários no ambiente original e executar o script SEM `--check` para efetivamente fazer backup/build/migrate/recriação. Próximo item continua piloto real e recuperação, conforme brief revisado.

## Revisão geral e vínculo guiado — complemento de 2026-12-02

O usuário pediu explicitamente agentes especializados. Três agentes revisaram UX/acessibilidade, design visual/tokens e onboarding WhatsApp. Correções e cobertura estão em `docs/design-ux-review-2026-12-02.md`; próximos refinamentos permanecem explícitos, sem declarar todo o produto concluído.

**Evidência remota nova:** o usuário confirmou por `docker inspect` e `ls -la` que o ambiente efetivo é `/srv/projects/clinica-full-v0.1.0/apps/web/.env` (3.193 bytes, root, 600, data 11/11). O log da VPS confirmou exatamente o `ERR_DLOPEN_FAILED` por libvips ausente reproduzido localmente; isso também impede a Server Action do vínculo. A captura do `.env` ainda selecionava o Sandbox; foi orientada substituição por `whatsapp:+15673812105`. SIDs já correspondiam aos sete approved e o usuário adicionou os modelos OpenAI. Callbacks presentes no arquivo não configuram automaticamente o console: a última consulta da API nesta rodada ainda retornou entrada/método/status vazios, apesar dos campos preenchidos na captura. Conferir salvamento no sender próprio. Credenciais visíveis nas capturas não foram reproduzidas em respostas/docs; foi recomendada rotação do Auth Token exposto e atualização conjunta dos containers.

Implementado adicionalmente:
- Modal WhatsApp de três etapas, prova de posse explicada por profissional (pacientes não fazem esse onboarding), número/consentimento, link/cópia, validade real/expiração automática, espera/erro/retomada e sucesso apenas após `checkWhatsAppAssistantAction` autenticada confirmar enabled+verified. Estado verificado antigo é limpo ao gerar novo vínculo; Sandbox recusado em produção.
- Ações do assistente retornam erros inesperados com referência e logam somente operação/referência/código seguro, sem entradas privadas. Consulta de vínculo usa apenas o proprietário autenticado.
- Datas financeiras preservam digitação parcial e exibem inválidas, com commit ISO na URL só quando completas; despesas da previsibilidade usam vermelho. Cancelamentos financeiros e da inbox pedem confirmação e tratam falha/resultado real, com feedback visível.
- Tokens Alert/Badge centralizados, contraste e aria-invalid melhorados, campos mobile16px, overscroll em modais, labels de filtros/busca, skiplink/main único e navegação mobile com cinco colunas/safe area.
- Preferências globais indisponíveis não aparecem sempre ligadas. Exemplos de textos são identificados como rascunhos e apontam aos modelos reais em Mensagens. O cartão de fila não afirma uma contagem vazia inventada.
- `deploy/check-vps.py` consulta ambiente efetivo/Compose e mostra apenas presença/formato/consistência, caminhos e FFmpeg. `deploy/update-vps.sh --check` valida sem mutação; execução completa faz backup privado de env/PG, confere dump, build serial antes de recriar, health e diagnóstico. Não apaga volumes, redefine chaves nem cria env ausente. Guia completo com comandos de publicação: `docs/vps-update-2026-12-02.md`.

Validação: suíte de 88 arquivos/284 testes aprovada, mais 3 testes novos de pairing e 1 de horário no conjunto (288). Os componentes de inbox/dashboard/configurações afetados foram revalidados após os ajustes finais. Lint limpo e typecheck/build Linux aprovados; conversão PNG obrigatória no runner passou. O diagnóstico foi executado com Compose/ambiente fictício (0 pendências) e sem imprimir valores; sintaxe/ajuda Bash e Python conferidas. Revisão Playwright desktop1440x960/mobile390x844 usou conta/PG locais fictícios: gerou código pela Server Action real sem 500, manteve espera antes do webhook, aceitou webhook local assinado, confirmou no modal e repetição não duplicou outbox. Nenhum envio/inferência real foi feito. Financeiro mobile sem overflow horizontal e um main; screenshots em `apps/web/output/playwright` ignorado.

Achado final de navegador: horários dos jobs usavam fuso do servidor/navegador implicitamente, causando React418 ao recarregar após um job. Jobs, inbox e dashboard agora usam os formatadores existentes com America/Sao_Paulo; teste cobre a virada de dia UTC/Brasil. A imagem reconstruída foi aberta em sessão limpa com o job existente: console com 0 erros/0 avisos. O diagnóstico também rejeita placeholders jurídicos óbvios: a captura ainda mostrava nome de exemplo, embora o teste anterior de mera presença tivesse passado. O script de atualização compara credenciais PG e chave clínica com os containers originais e recusa mudanças nesses valores.

Esta rodada permanece sem commit/push/deploy. Próximo passo: publicar, preservar/editar o `.env` confirmado e executar o guia/script na VPS; confirmar callbacks salvos e homologar mensagem/áudio/OTP reais com contatos controlados. Não encerrar apenas com health 200.

## Retomada de homologação — 2026-12-02

Esta seção substitui os estados históricos abaixo. O usuário forneceu evidência da VPS no commit `5eb2274`: build concluído, três migrations novas aplicadas (12 no total), web saudável, worker `start-worker.ts`, health OK e OpenAI presente em web/worker. Em dezembro relatou HTTP 500 no Financeiro e no paciente; Previsibilidade e Google login funcionam. O log remoto foi solicitado. A reprodução na imagem Linux encontrou `ERR_DLOPEN_FAILED`: addon Sharp presente, mas `libvips-cpp.so.8.18.3` ausente no standalone. Esse módulo era importado pelas páginas afetadas; confirmar resolução na VPS após publicar.

Consultas reais somente de leitura em 02/12: Twilio HTTP 200, remetente `+15673812105` ONLINE, sete templates configurados APPROVED. **Webhook de entrada vazio, método nulo e callback de status vazio no sender próprio**. Isso bloqueia recebimento mesmo com sender aprovado. A chave OpenAI do fragmento privado local autentica/consulta `gpt-transcribe` (HTTP 200); não houve inferência, áudio real, mensagem enviada ou alteração externa. O ambiente efetivo da VPS pode diferir do fragmento local.

Implementação local:
- `outputFileTracingIncludes` inclui as bibliotecas de `@img/sharp-libvips-*/lib` no standalone; o Dockerfile executa conversão PNG com Sharp no runner final, como usuário nextjs, para falhar no build caso a biblioteca falte. Sharp também carrega apenas no processamento de upload/marca d’água/assinatura. Regressão simula Sharp indisponível e confirma leituras com escopo do proprietário.
- Error boundary privado usa cartão, digest, retry e retorno ao painel; não exibe erro interno nem inventa dados vazios/sucesso.
- Login normaliza espaços/case e orienta conta Google a definir senha pelo reset/OTP existente, preservando conta e vínculo. Link também em Configurações → Segurança; resposta pública não revela existência da conta.
- Rejeições novas Twilio preservam somente código numérico validado no erro mostrado; corpo bruto/telefones/credenciais não são retornados. Falhas antigas mantêm o motivo original.
- Landing remove alegações históricas de ausência de autenticação e WhatsApp futuro.
- `smoke:pages` cria conta/paciente/sessão fictícios em banco local, verifica HTTP autenticado e limpa a conta. Recusa app/banco remoto. Guia: `docs/whatsapp-production-pilot.md`.

Validação final: lint/typecheck e 81 arquivos/253 testes passaram (avisos Recharts de dimensão zero no jsdom já conhecidos). Build Docker Linux de produção aprovado, incluindo conversão PNG como nextjs no runner final. O smoke autenticado contra essa imagem e PostgreSQL local retornou HTTP 200 com conteúdo principal em `/financeiro`, `/financeiro/previsibilidade`, `/pacientes/:id` e `/configuracoes?tab=seguranca`; fixture removida. Antes do reparo de tracing, `require('sharp')` no runner Linux falhou com a biblioteca ausente, reproduzindo o defeito de empacotamento. A verificação pública atual retornou health HTTP 200 e webhook sem assinatura HTTP 403. PostgreSQL/Redis deste projeto foram iniciados localmente; servidor/container temporários de páginas foram encerrados após o teste. Nenhum container remoto foi alterado.

Próximo passo: configurar callbacks no Console, conferir remetente/SIDs efetivos da VPS, coletar log do 500 e homologar vínculo → MENU → texto/áudio → resumo → correção/cancelamento → confirmação no telefone do operador. Não reprocessar mensagens antigas nem rotacionar chave clínica. Esta rodada ainda não foi commitada/publicada/deployada. Brief revisado: `docs/next-spec-production-homologation.md`.

## Conferência do rebuild executado pelo usuário na VPS — 2026-11-11

O usuário atualizou variáveis Twilio e executou o Compose de produção na VPS. O log anexado confirma build concluído, postgres/redis saudáveis, `migrate` com Exited (0) e web/worker iniciados. O curl imediato recebeu 502 enquanto o web estava `health: starting`; consulta pública posterior nesta conferência retornou HTTP 200 com `{"status":"ok"}`. O aviso de buildx não impediu esse build.

Ainda não é deploy dos fluxos novos: `/termos` e `/privacidade` públicos continuam mostrando os placeholders e `GET /api/document-signing/<token-fictício>` retornou 404. O Dockerfile no log corresponde ao HEAD anterior (sem cópia de public nem FFmpeg no worker). As mudanças documentais, de assinatura e do assistente continuam modificadas/não rastreadas no workspace, sem commit/push. É necessário publicá-las/disponibilizá-las no checkout da VPS e repetir o deploy após backup, preservando env/chave clínica. Não afirmar que migration Exit 0 significa aplicação da migration nova se ela não existe no código do servidor.

A leitura direta dos logs atuais por SSH não foi possível porque a sessão automatizada não possui autenticação disponível. Não houve alteração remota. Saúde pública não valida credenciais Twilio/R2/OpenAI nem confirma execução contínua do worker. Para completar essa parte, obter `ps -a` e logs recentes de web/worker/migrate na sessão SSH do usuário.

Log posterior fornecido pelo usuário confirmou web saudável e worker continuamente Up por 9 minutos. O migrate encontrou **9 migrations**, enquanto o workspace possui **12**; o worker remoto ainda inicia pelo entrypoint antigo `src/workers/message-worker.ts`. Isso reforça que o rebuild continua usando o código anterior. A repetição `mensagens recuperadas 1` corresponde à reconciliação a cada 15 segundos de uma mensagem queued dentro do horizonte de 30 dias; não é confirmação de envio, contagem de novos envios ou erro por si só. Uma mensagem futura pode gerar esse log normalmente. Se estiver vencida, conferir data/status/tentativas na fila e o estado do job antes de concluir travamento; não apagar Redis, cancelar ou reenviar mensagens sem diagnóstico.

## Complemento Twilio e instruções VPS — 2026-11-11

Auth Token fornecido no `.env` sincronizado com `.env.local` e `.env.twilio.vps`, sem expor valores. Consulta real somente de leitura autenticou com HTTP 200 e localizou o remetente próprio de produção em **OFFLINE**; webhook/método POST/status callback retornados pela API não correspondem ao endpoint esperado. Nenhum callback ou sender foi alterado e nenhuma mensagem foi enviada. Desenvolvimento continua selecionando Sandbox; produção deve manter o remetente próprio. URLs são endpoints do app na VPS, não valores gerados pela Twilio. `apps/web/.env.vps.merge` ignorado pelo Git foi preparado com os valores já fornecidos e URLs de produção, sem chave clínica/senhas locais. Instruções exatas em `docs/vps-final-env-setup.md`; preservam secrets da VPS e exigem código atualizado antes da recriação dos containers. O verificador remoto recebeu o parâmetro obrigatório `Channel=whatsapp` na listagem v2, conforme documentação e consulta real. Restam ativação do sender/configuração no console, identidade jurídica e aplicação/homologação na VPS; preencher env local não atualiza produção.

## Complemento de configuração — 2026-11-11

O usuário preencheu as credenciais R2 e a chave OpenAI no `.env`. As entradas vazias do `.env.local` estavam sobrescrevendo esses valores; foram sincronizadas somente as variáveis R2/OpenAI e o driver local foi alterado para `r2`, preservando as demais configurações e a chave sensível. `npm run storage:check` passou contra o R2 real: gravou, leu e removeu apenas o objeto temporário de teste. As mesmas credenciais R2 serão utilizadas na produção, conforme solicitado; devem ser mescladas ao `.env` da VPS, sem copiar a chave clínica local nem o arquivo inteiro. OpenAI tem chave configurada, mas inferência real ainda não foi homologada. Restam três grupos de configuração: Auth Token Twilio, URL HTTPS do webhook local e identificação jurídica. A URL da VPS já está definida em `.env.twilio.vps`; ela não encaminha para o computador local. Este complemento atualiza os bloqueios de credenciais descritos nos checkpoints abaixo.

## Atualização de 2026-11-11 — documentos, assinatura e assistente WhatsApp

Estado atual: implementado e exercitado localmente, sem commit/deploy; trabalho local anterior preservado. O gate local não equivale à homologação dos provedores. O guia completo, com fontes, operação e limites, está em `docs/release-documents-whatsapp.md`.

- Documentos: fonte cifrada, SHA-256, famílias/versões imutáveis, reedição, upload/download privado, arquivamento e eventos. Assinatura simples do paciente adulto por link privado, OTP no e-mail cadastrado, sessão HttpOnly curta, aceite/canvas e PDF separado com evidências. IP só mediante proxy confiável configurado. Não há ICP-Brasil/certificado profissional, assinatura de responsável legal ou garantia universal de validade. PDFs externos são preservados sem modificação. Recibos derivam de receitas efetivadas e também aparecem no Financeiro; não são livremente editáveis nem substituem Receita Saúde/nota fiscal. Sete minutas, incluindo contrato e consentimento; comparecimento passou a Declaração.
- Assistente em Configurações → Mensagens automáticas: vínculo do WhatsApp pessoal por código enviado pelo terapeuta, menu de paciente/receita/despesa, texto ou áudio, FFmpeg e adaptador OpenAI isolado. Zod valida os dados; só `CONFIRMAR <código atual>` digitado salva. Correções invalidam o código; cancelamento/expiração não gravam. Novos pacientes ficam sem consentimentos de mensagens presumidos.
- PostgreSQL mantém `AssistantJob` cifrado/deduplicado; BullMQ/Redis transporta IDs. Mutação, conclusão do comando e outbox são atômicos. Worker separado existente consome a nova fila, recupera pendências e limita tentativas. Janela de 24h respeitada; entrega ambígua fica incerta sem reenvio automático. Bootstrap carrega `.env.local` antes do Prisma; Compose passa a chave sensível também ao worker e instala FFmpeg.
- `/termos` e `/privacidade` substituem placeholders, com identificação por env, Google/Limited Use, assinatura, IA, retenção e direitos. Aceite geral versionado no cadastro e em `/aceite` para contas anteriores/Google; ativação do assistente tem aceite separado.
- Tokens de receita verde/despesa vermelha e hovers suaves padronizados. Corrigido acesso público a assets PWA. Dev/build usam `.next-dev`/`.next`; tracing usa a raiz do app; dados/evidências locais não entram no Docker.

Infra local: Docker iniciado; PostgreSQL próprio em 5434 preservando outro projeto na 5433; Redis 6380. As 12 migrations estão aplicadas localmente, incluindo `20261111000100_documents_signatures_assistant`. Criada chave sensível local porque estava ausente, sem rotacionar chave existente. Driver privado em disco exclusivo de desenvolvimento e FFmpeg portátil em `.data/tools`, com caminho no `.env.local`. **Não sobrescrever a chave clínica da VPS com a chave nova local nem copiar o `.env.local` inteiro para produção.**

Validação: lint/typecheck e build aprovados; 78 arquivos/245 testes na suíte completa. Testes focados cobrem confirmação, repetição/correção, expiração, mídia, OTP, sessão e integridade. Smoke com PostgreSQL, Redis/BullMQ, FFmpeg/OGG, arquivos e PDFs reais passou; Twilio/OpenAI/e-mail foram simulados, sem envio externo. PDF renderizado/inspecionado e revisão autenticada no navegador abriu a biblioteca e salvou nova versão. O primeiro build esbarrou em EPERM do sandbox Windows; o build fora do sandbox passou. Avisos Recharts são conhecidos do jsdom. Evidências ficam em diretórios ignorados.

Bloqueios externos: Auth Token Twilio vazio, URLs públicas de webhook/callback vazias, credenciais R2 vazias, OpenAI ausente no ambiente consultado e identidade jurídica pendente. E-mail está configurado, mas entrega real do OTP não foi comprovada. Sender/aprovações Meta não puderam ser consultados sem token. `integrations:check` informa as pendências sem segredos; `--remote` consulta sender com token. Nenhum console externo ou VPS foi alterado.

Próximo passo: preencher o ambiente ignorado, homologar com telefone/e-mail próprios, áudio autorizado e R2; fazer backup e mesclar as diferenças corretas da VPS antes de publicar. Próximo brief preparado com `specify-prompt-engineer`: `docs/next-spec-production-homologation.md`. Retenção/exclusão assistencial, reconciliação de órfãos e paginação acima de 100 arquivos ainda exigem procedimento próprio. Assinatura do paciente não substitui autoria profissional de documentos clínicos.

## Atualização de 2026-11-06 — catálogo registrado, variáveis e envio por link

- Os cinco textos operacionais removem “Mensagem do consultório:”; aniversário preserva o envelope original após a rejeição da variante curta. Nome e ordem das variáveis não mudaram.
- Compositor permite programar somente catálogo + variáveis, abrir qualquer modelo por link ou copiar a prévia para texto 100% livre manual. Nomes e consulta preenchem as variáveis, com sobrescrita e restauração; a prévia fixa não é editável para a API.
- Consultas são buscadas sob demanda por Server Action autenticada, filtradas por usuário/paciente ativo e limitadas a 20. Não há carregamento de agenda adicional no layout. Data anterior exige preenchimento explícito.
- Servidor valida nomes sobrescritos, rejeita corpo arbitrário/chaves inesperadas e recompõe o texto persistido a partir do mesmo catálogo. Links não entram na fila/inbox nem afirmam entrega; usam o WhatsApp conectado no dispositivo.
- Sandbox reconhecido pelo remetente compartilhado: modelos personalizados são recusados antes da fila/API; automações de consulta não são criadas nesse modo. Não há fallback silencioso para Body livre.
- Account SID e sete HX fornecidos foram preenchidos em .env/.env.local ignorados; Auth Token estava vazio e não foi fornecido. .env.twilio.vps ignorado contém apenas o bloco para mesclar na VPS, com token vazio e remetente próprio. Os selos verdes “user initiated” no print não comprovam aprovação “business initiated”; confirmar cada status na Twilio.
- Telefones brasileiros com DDD recebem +55 ao gerar destinatário API/link. Inbox reconhece endereços canônicos e legados e procura candidatos com/sem DDI, mantendo bloqueio de associação ambígua.
- Número próprio +15673812105 estava Offline; verificação Meta em análise e ticket #30282458 aberto segundo as evidências do usuário. Nenhum envio real, alteração no console ou deploy foi feito nesta implementação.
- Guia revisado em docs/vps-twilio-queue-guide.md; próximo brief documental revisado em docs/next-spec-document-versions-and-signatures.md. Validação: lint e typecheck aprovados; suíte completa com 74 arquivos/229 testes aprovada (incluindo compositor, validação de variáveis, bloqueio do Sandbox e roteamento inbound); build Next de produção aprovado. Permanecem avisos conhecidos de Recharts em jsdom e múltiplos lockfiles. Não houve smoke autenticado no navegador, envio real pela Twilio ou publicação na VPS, pois falta Auth Token e o sender próprio segue sem ativação comprovada. Nenhuma nova migration foi criada nesta rodada.

## Atualização de 2026-11-01 — Cloudflare R2 e PDFs privados

Implementado sobre as alterações locais anteriores, preservadas e ainda sem commit/deploy:

- endpoint/bucket/prefixo R2 preenchidos em `.env`, `.env.local` e exemplos; faltam apenas as duas credenciais S3;
- SDK S3 no servidor com verificação de prefixo/proprietário, PUT privado e GET assinado de 60 segundos;
- geração real de PDF paginado, upload PDF/PNG/JPG, listagem persistida e download autorizado no perfil do paciente;
- marca d’água PNG/JPG salva automaticamente em Configurações, validada/normalizada e aplicada aos próximos PDFs;
- migration `20261101000100_private_document_storage`, passagem das variáveis R2 no Compose e cópia de `public` no runner Docker;
- `storage:check` faz teste temporário de escrita/leitura/remoção sem imprimir segredos;
- guia completo `docs/r2-storage-guide.md` e próximo brief `docs/next-spec-document-versions-and-signatures.md`, preparado com `specify-prompt-engineer`.

Bloqueio externo: não foram fornecidos Access Key ID/Secret Access Key. `storage:check` confirma configuração incompleta; não houve gravação no R2. Preencher `.env.local` no desenvolvimento e `.env` na VPS, gerar token Object Read & Write restrito a `clients`, manter bucket privado e aplicar a migration antes de usar as páginas atualizadas. CORS de leitura e observações sobre o bucket compartilhado estão no guia. Nenhuma configuração do painel Cloudflare foi alterada nesta rodada.

Validação: Prisma Client gerado e schema válido, Compose config aprovado, lint, typecheck e build de produção aprovados. Suíte completa aprovada com 69 arquivos/210 testes; o novo arquivo de marca d’água passou mais dois testes focados, junto dos cinco testes de UI documental repetidos após o ajuste de estado pendente. Avisos conhecidos do Recharts em jsdom e múltiplos lockfiles permanecem. Nenhuma migration foi aplicada em banco nesta rodada; smoke de upload/download no R2 e publicação na VPS dependem das credenciais.

Limites: assinatura e recibos ainda indisponíveis; PDFs salvos não reabrem o texto-fonte; lista limitada a 100; imagens antigas de marca d’água são retidas até haver política de limpeza. O banco contém metadados, enquanto os bytes ficam no R2; backup e recuperação precisam contemplar ambos.

## Atualização de 2026-10-21 — templates WhatsApp, PWA e documentos

Implementado neste workspace, ainda não publicado:

- migration `20261021000100_whatsapp_content_templates`, adicionando `templateKey`, `providerTemplateId` e `templateVariables` à outbox;
- catálogo de sete modelos WhatsApp, formulário dirigido por variáveis, preview/contadores e envio Twilio por `ContentSid`/`ContentVariables`;
- opção livre via link `wa.me`, intencionalmente manual e sem status falso no inbox;
- manifest, ícones, aviso de instalação e service worker sem cache privado, preparado para uma futura camada Web Push;
- minutas iniciais para os seis documentos disponíveis no perfil do paciente;
- exemplos de ambiente e runbook VPS atualizados com os sete Content SIDs.

Validação local aprovada: Prisma Client gerado, schema válido, lint, typecheck, build de produção com 31 rotas e 64 arquivos/195 testes em execução sequencial. A suíte paralela teve somente o timeout flutuante já conhecido do teste financeiro; ele passou isolado em aproximadamente um segundo e também na suíte sequencial. Avisos remanescentes são os já conhecidos do Recharts em jsdom e de múltiplos lockfiles.

Configuração pendente: cadastrar/aprovar os modelos de `docs/whatsapp-template-catalog.md`, preencher as variáveis `TWILIO_TEMPLATE_*`, aplicar a migration e recriar `web`/`worker`. Sem o SID específico, o servidor recusa programar aquele modelo em vez de cair para texto livre.

Próximo passo recomendado: publicar e executar smoke de modelo aprovado, inbound e instalação PWA; depois especificar subscriptions VAPID e atualização em tempo real conforme `docs/next-spec-pwa-push-and-whatsapp-inbox.md`. O sender próprio por profissional permanece um eixo separado.

## Atualização de 2026-09-23 — BullMQ/Redis, inbox e notificações

Implementado neste workspace, ainda não publicado:

- migration `20260923000100_reliable_message_queue` com `ScheduledMessage`, `ConversationMessage` e `AppNotification`;
- BullMQ/Redis com PostgreSQL como fonte de verdade, recuperação periódica, cinco tentativas e backoff exponencial;
- worker Docker separado no mesmo Compose/VPS; boas-vindas, confirmação, lembrete 24h e mensagens manuais saem do request web;
- inbox `/mensagens`, cancelamento de pendentes, compositor global por E-mail/WhatsApp e webhook Twilio assinado para inbound/delivery status;
- notificações persistentes de aniversário, atendimento, pagamento e mensagem, com leitura e deep links;
- registro financeiro global no Dashboard, cores de status da agenda alinhadas ao protótipo (`realizada` azul) e despesa vermelha no gráfico de barras.

Validação local aprovada: Prisma format/validate/generate, Compose de produção validado, lint, typecheck, 62 arquivos/190 testes e build de produção com 30 páginas/rotas. Avisos remanescentes: Recharts em jsdom e múltiplos lockfiles do workspace. A migration e os quatro serviços novos ainda precisam ser aplicados na VPS.

Operação: adicionar `REDIS_PASSWORD`, variáveis Twilio e URLs de webhook ao `.env`, preservar a chave clínica existente, fazer backup, `git pull` e `docker compose ... up -d --build`. Guia completo em `docs/vps-twilio-queue-guide.md`.

Limite Twilio: o Sandbox compartilhado é apenas para teste, exige `join`, tem restrições de throughput/sessão e mensagens livres dependem da janela de 24h. Produção requer sender registrado e templates aprovados. Para usar o número de cada profissional, seguir uma fase de onboarding de sender/Tech Provider e isolamento de credenciais; brief em `docs/next-spec-whatsapp-senders-per-professional.md`.

## Atualização de 2026-09-23 — Agenda do paciente, tutorial e decisão de fila

Implementado neste workspace, ainda não publicado:

- removido da aba Agenda do paciente o cartão `Horário fixo`, porque ele
  duplicava `Agendar sessão` sem persistir uma regra fixa;
- as listas de próximas sessões e sessões anteriores agora ocupam a largura
  disponível, com um único CTA e texto fiel à recorrência semanal finita;
- blockers do tutorial passaram a cancelar `pointerdown`, clique e menu de
  contexto fora do destaque, enquanto o alvo destacado permanece clicável;
- testes de regressão cobrem a ausência da capacidade falsa e a barreira de
  interação.

Validação aprovada: lint, typecheck, 61 arquivos/187 testes Vitest e build de
produção com 29 rotas. A primeira execução total concorrente teve um timeout no
teste pesado do gráfico financeiro; ele passou isoladamente em 913 ms e a suíte
completa repetida de forma sequencial passou limpa. Permanecem somente os avisos
conhecidos do Recharts em jsdom e de múltiplos lockfiles. Não há migration neste
checkpoint.

Mensageria: o cadastro já envia o e-mail de boas-vindas real de forma síncrona.
O próximo slice deve gravar esse envio na mesma outbox PostgreSQL do restante das
mensagens, responder ao cadastro sem aguardar o provider e processar por um
worker Node/TypeScript em container separado no mesmo Compose/VPS. Não é
necessário outro servidor no piloto. Mensagens programadas devem escolher um
único canal por envio (`E-mail` ou `WhatsApp`), revalidar consentimento e contato
na entrega e permitir cancelamento enquanto pendentes.

Não usar Redis como uma segunda fila paralela. Se as métricas futuras exigirem
delayed jobs/throughput além do PostgreSQL, manter a outbox como fonte de verdade
e trocar apenas o transporte por BullMQ/Redis. O brief atualizado está em
`docs/next-spec-reliable-message-queue.md`.

Produto futuro: recorrência semanal indeterminada deve ser uma série persistida
com janela móvel, não criação infinita de consultas/receitas. O worker
materializa somente as próximas ocorrências; encerrar a série cancela apenas as
ocorrências futuras ainda previstas e preserva o histórico.

Entregabilidade: a captura de teste mostra `via sendgrid.net` e a mensagem na
pasta Spam. Antes de produção, usar remetente em domínio próprio autenticado no
SendGrid, com SPF/DKIM e política DMARC, em vez de endereço `gmail.com`.

## Atualização de 2026-09-22 — acabamento da agenda, Google e recorrência financeira

Implementado neste workspace, ainda não publicado:

- CTA centralizado no e-mail de redefinição e link direto para a etapa de código,
  com o e-mail preservado;
- feedback de Anamnese/evolução por toast, sem mensagem técnica de criptografia,
  e rótulo `Sessão vinculada` no prontuário;
- cards abaixo do calendário filtrados pela mesma `view`/`date` da URL, ordenados
  cronologicamente e com detalhe, remarcação e cancelamento;
- cancelamento server-side autorizado, com cancelamento da receita ainda
  prevista, auditoria e remoção best-effort do evento Google;
- título do Google Agenda igual ao nome do paciente e reconciliação de até 100
  consultas futuras, inclusive as que já tinham ID externo;
- despesas mensais recorrentes de 2 a 60 meses, com datas ajustadas para meses
  curtos e criação/auditoria atômicas.

Migration nova: `20260922000200_finance_expense_recurrence`. Após o deploy, o
banco deve mostrar oito migrations aplicadas. Gate local aprovado: `prisma
generate`, `prisma validate`, lint, typecheck, 61 arquivos/187 testes Vitest e
build de produção com 29 rotas. O smoke Playwright público confirmou que
`/recuperar-senha?email=...` abre diretamente código e nova senha. A Agenda
autenticada não recebeu smoke real porque o Docker/PostgreSQL local estava
desligado; não houve deploy nesta rodada.

Capacidade e fila: o Compose de produção ainda executa somente `web`, `migrate`
e `postgres`; não há worker. Operações comuns de banco são leves e o número de
contas registradas, isoladamente, não é um limitador útil. Até existir benchmark
da VPS, usar 10–20 profissionais simultaneamente ativos como envelope conservador
de piloto, sem interpretar isso como limite garantido. Centenas ou milhares de
contas de baixo uso podem caber, mas a capacidade real depende de CPU/RAM,
conexões do PostgreSQL, latência e limites dos providers. Mesmo com um único
usuário, lembretes automáticos exigem fila para sobreviver a reinícios e falhas.
Detalhes e gatilhos estão em `docs/async-capacity-guidance.md`; o brief seguinte
foi atualizado em `docs/next-spec-reliable-message-queue.md`.

Google OAuth: para remover o aviso de app não verificado, manter somente redirects
reais, publicar a tela de consentimento, verificar o domínio, disponibilizar
homepage e política de privacidade públicas, justificar o escopo mínimo e enviar
um vídeo de demonstração no Verification Center. O escopo da Calendar API não é
uma URI de redirect.

## Atualização de 2026-09-22 — agenda modular, recorrência e clínica por consulta

Implementado neste workspace, ainda não publicado:
- calendário pt-BR reutilizável para data e compositor global de agendamento
  aberto no Dashboard, Agenda, perfil do paciente e pós-cadastro;
- recorrência semanal de 2 a 52 consultas, com grupo/posição persistidos,
  validação de conflitos e uma receita prevista por ocorrência na mesma transação;
- e-mail real de boas-vindas após o cadastro, condicionado a endereço e
  consentimento, sem rollback do paciente se o provider falhar;
- evolução manual vinculada obrigatoriamente a uma consulta e datada por ela;
- sessão com Anamnese, SOAP e histórico funcionais, encerramento antecipado e
  autosave da evolução quando houver conteúdo; sessão vazia pode ser finalizada;
- orientação visual com callback e escopo exatos da integração Google Agenda.

Migration nova: `20260922000100_appointment_recurrence`. Após o deploy, o banco
deve mostrar sete migrations aplicadas. Validação local aprovada: Prisma schema,
lint, typecheck, 59 arquivos/176 testes Vitest, build com 29 rotas e
`git diff --check`. Não houve smoke de navegador nem deploy nesta rodada.

Bloqueios/configuração de produção:
- `SENSITIVE_DATA_ENCRYPTION_KEY` deve decodificar em exatamente 32 bytes; o
  formato operacional recomendado é 64 caracteres hexadecimais gerados por
  `openssl rand -hex 32`. Antes de trocar, contar Anamneses, Evoluções e conexões
  Google cifradas. Se houver dado clínico, recuperar a chave original; trocar a
  chave torna os registros existentes irrecuperáveis. Depois de editar `.env`,
  recriar o container web, pois apenas reiniciá-lo não recarrega o ambiente;
- no OAuth Client do Google, adicionar exatamente
  `https://clinica-full.gfig.space/api/integrations/google-calendar/callback` e
  `http://localhost:3000/api/integrations/google-calendar/callback`; manter os
  callbacks de login existentes, habilitar Google Calendar API e adicionar
  `https://www.googleapis.com/auth/calendar.events` em Acesso a dados;
- configurar Resend/SendGrid e remetente verificado para que boas-vindas sejam
  entregues; o cadastro continua válido quando o provider rejeita o envio.

Arquitetura futura de mensagens: usar primeiro uma outbox/fila durável no
PostgreSQL, criada na mesma transação do evento de domínio, e um worker Docker
separado com lease, `FOR UPDATE SKIP LOCKED`, idempotência, retry exponencial e
dead-letter. Escalar adicionando réplicas do worker. Migrar o transporte para
Redis/BullMQ ou fila gerenciada somente quando throughput/latência medidos
justificarem; manter a outbox como fonte de verdade. Brief pronto em
`docs/next-spec-reliable-message-queue.md`.

## Atualização de 2026-09-19 — correções locais após smoke visual

Implementado neste workspace, ainda não publicado:
- criação/edição de consultas com horário `dd/mm/aaaa HH:mm` convertido por
  offset explícito de São Paulo; grade e testes agora tratam o mesmo fuso;
- edição/remarcação real de consulta futura não iniciada com autorização,
  verificação de conflito, atualização/auditoria da receita prevista e tentativa
  best-effort de atualizar o evento Google existente;
- banner de estado do Google Agenda, link para conexão separada do login Google
  e ação explícita para sincronizar até 25 consultas futuras sem evento;
- CPF no registro de profissional, campos profissionais salvos na aba Conta,
  migration `20260919000100_professional_profile`, campos opcionais reais de
  endereço e contato de emergência do paciente com validação no servidor;
- retomada do passo de código pelo link do e-mail de recuperação; tour mede
  novamente o alvo após animações; erro clínico de chave não divulga configuração.

Validação local: Prisma Client regenerado; lint e typecheck aprovados; 58 arquivos,
172 testes Vitest aprovados; build de produção aprovado com 29 rotas;
`git diff --check` sem erros (avisos de LF/CRLF no Windows). Não houve smoke de
navegador nem deploy nesta rodada. Uma tentativa somente de leitura dos containers
na VPS por SSH falhou em autenticação, então não há logs que confirmem a causa
do `ChunkLoadError`/lentidão. O erro de WebSocket em `localhost:1815` visto no
console pertence à extensão de navegador `field-assistant`, não ao app.

Gate antes de publicar: confirmar backup do banco e da chave clínica atual;
aplicar migrations (serão seis se as cinco anteriores já estiverem aplicadas),
conferir que `SENSITIVE_DATA_ENCRYPTION_KEY` decodifica em 32 bytes sem substituí-la
caso já haja prontuário cifrado; rebuild/deploy e smoke em `/login`, `/agenda`,
Google Agenda, Configurações, Anamnese e recuperação de senha. CPF antigo não foi
armazenado e precisa ser informado novamente na Conta. Consultas antigas
deslocadas não são migradas automaticamente. Acompanhar rede/logs para o erro
de chunk e comparar se o login e a Conta mostrados nas capturas pertencem ao
mesmo e-mail/usuário antes de investigar dados que parecem desaparecer.

Limites/segurança: horário fixo, excluir/cancelar consulta, edição do paciente e
documentos continuam indisponíveis; conexão Google requer consentimento do usuário.
Nenhuma mensagem WhatsApp nova é enviada ao remarcar: o profissional deve avisar
o paciente. A automação desse envio ficou fora deste checkpoint por exigir
aprovação explícita do risco de contato com dado sensível. Receita `prevista`
continua pendente; `efetivada` só após confirmação financeira, não por apenas
realizar a sessão. O próximo brief é
`docs/next-spec-documentos-recibos-assinatura.md` após estabilização em produção.

## Atualização de 2026-09-18 — auth Google/e-mail, clínica e sessão prontos

Implementado:
- OAuth Google com callback canônico `/api/auth/callback/google`, vínculo de conta
  por e-mail Google verificado e sessão database-backed existente;
- confirmação de e-mail e recuperação de senha por código numérico de 6 dígitos;
  o código expira em 15 minutos, aceita no máximo 5 tentativas, é persistido
  somente como hash e invalida as sessões após a troca; adapters Resend e
  SendGrid continuam disponíveis sem SDK adicional;
- Anamnese e evolução/SOAP reais, payloads AES-256-GCM e leitura restrita ao dono;
- início e finalização de sessão, vínculo da evolução à consulta e status
  `realizada`;
- conexão opcional do Google Agenda e criação best-effort de evento sem impedir a
  consulta quando o provider falhar;
- filtros de pacientes (`q`, `status`) e estado da Agenda (`view`, `date`) na URL;
- `.env.example`, `.env.vps.example`, Compose e `.gitignore` atualizados. O arquivo
  `client-secret.json` está ignorado e não deve ir para Git nem VPS.

Validação local:
- `prisma format` e `prisma generate`: aprovados;
- `npm.cmd run lint`: aprovado;
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run test -- --maxWorkers=2 --reporter=dot`: 55 arquivos/162 testes;
- `npm.cmd run build`: aprovado, 29 rotas/páginas;
- `git diff --check`: sem erro; somente avisos LF/CRLF do Windows.

Estado de produção observado:
- aplicação e healthcheck responderam na porta host `3101` e o domínio público via
  Caddy respondeu HTTP 200;
- o deploy do commit `c2ed6d2` compilou, aplicou com sucesso as 4 migrations
  existentes e deixou Postgres/Web saudáveis;
- o fluxo de código foi implementado depois desse deploy e adiciona a quinta
  migration `20260918000200_password_reset_codes`; portanto exige novo commit,
  push, pull e rebuild antes de ser testado na VPS;
- `jungle-gaming` não estava ativo e `docker compose down` removeu containers/rede,
  preservando volumes porque não foi usado `-v`.

Configuração manual ainda necessária:
- colocar Client ID/Secret no `.env` da VPS;
- manter o callback de login já cadastrado e adicionar o callback separado do
  Google Agenda;
- escolher Resend ou SendGrid, verificar o domínio remetente e preencher a chave;
- gerar e guardar backup seguro de `SENSITIVE_DATA_ENCRYPTION_KEY`; perder essa
  chave torna o prontuário existente irrecuperável.

Próximo passo recomendado: publicar, aplicar a migration
`20260918000200_password_reset_codes`, configurar o Single Sender/API key do
SendGrid, executar o smoke manual de auth/e-mail/clínica/agenda/financeiro e então iniciar
`docs/next-spec-documentos-recibos-assinatura.md`.

## Atualização de 2026-09-14 — financeiro persistente pronto para deploy

Implementado:
- modelos e migration `20260914000100_financial_ledger_persistence`;
- receita prevista criada junto da consulta, na mesma transação;
- backfill de consultas antigas com perfil financeiro completo;
- receitas/despesas manuais, edição, efetivação e cancelamento com auditoria;
- leitura canônica no Financeiro, Previsibilidade, Dashboard e perfil do paciente;
- editor financeiro reutilizável e acessível em
  `src/components/financeEntryEditor`;
- cobertura E2E ampliada para consulta -> receita prevista -> efetivação e despesa.

Validação:
- Prisma schema válido;
- lint e typecheck aprovados;
- 35 arquivos/106 testes unitários e de integração aprovados;
- 17 arquivos/50 testes de componentes aprovados;
- build de produção aprovado com 22 rotas;
- `git diff --check` sem erros (somente avisos de normalização LF/CRLF).

Pendente antes do aceite:
- aplicar a migration via `docker compose ... up -d --build` na VPS e confirmar o
  backfill; o Docker Desktop local não ficou disponível para esse gate;
- executar a jornada manual completa no domínio;
- recibo PDF, Stripe, pagamentos parciais e planos recorrentes permanecem fora.

Próximo passo recomendado:
- publicar esta atualização, aplicar a migration no Compose da VPS e testar o
  financeiro de ponta a ponta; depois iniciar a persistência clínica usando
  `docs/next-spec-clinical-persistence-encryption.md`.

## Status atual
Projeto com o `slice paciente/agenda/WhatsApp implementado` e a feature
`003-prototype-front-reconstruction` concluída: 384/384 linhas de paridade e
130/130 tarefas. O próximo gate é persistência clínica; o ledger financeiro
persistente está documentado como slice subsequente.

## Gate definitivo da feature 003 — 2026-09-03

- Os schemas compartilhados de Anamnese, evolução, conta, contato, imagem,
  planos e templates agora validam a interação real antes do aviso de
  capacidade indisponível.
- Datas clínicas impossíveis, como `31/02/2026`, são recusadas; conteúdo
  clínico continua somente em memória e nunca é enviado ou persistido.
- O Dashboard deixou de usar meses e valores financeiros fixos. Seus cartões,
  gráfico e série temporal agora derivam da mesma projeção canônica
  `consulta + perfil financeiro` usada pelo Financeiro.
- Os cartões da Previsibilidade respeitam o mesmo intervalo, categoria e busca
  aplicados às listas.
- A projeção atual não é um ledger: consulta agendada gera visualização
  `prevista` e consulta realizada gera visualização `efetivada`, sem criar
  lançamento financeiro independente.
- A jornada E2E passou a criar uma consulta real sem WhatsApp, verificar
  horários finais desabilitados e recarregar a Agenda na data da consulta.

Validação final:
- `npm.cmd run lint`: aprovado;
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run test -- --maxWorkers=2 --reporter=dot`: 49 arquivos e 147/147
  testes aprovados;
- `npm.cmd run build`: aprovado, 22 rotas;
- Playwright do produto: 11/11 cenários aprovados, incluindo a jornada de
  Agenda em desktop `1440x900` e mobile `390x844`;
- o smoke usou PostgreSQL efêmero na porta 5434 porque a porta 5433 pertence ao
  container `opportunity_desk_freelance_postgres`; o banco efêmero foi
  removido após o teste.

Próximo passo recomendado: executar `/speckit.specify` com
`docs/next-spec-clinical-persistence-encryption.md`.

## Encerramento da feature 003 — 2026-09-01

- `Sim, agendar` preserva o paciente criado e abre o diálogo real da Agenda.
- O fim da consulta não aceita valores anteriores/iguais ao início.
- Sem WhatsApp, a consulta é criada e o aviso explica que não haverá lembretes.
- Calendário, dashboard e financeiro ganharam modelos puros e testes granulares.
- Cash flow e previsibilidade usam a mesma fonte canônica de cálculo.
- Rascunhos clínicos, documentos, assinatura, configurações e timer estão
  cobertos sem falso sucesso; toggles sem service mantêm o estado original.
- T070/T071, T081-T084, T097-T099 e T111/T112 foram concluídas.
- O protótipo confirma o fluxo `previsto -> efetivado/cancelado`, mas sua store é
  apenas memória. A produção ainda não possui tabela de ledger.
- Brief financeiro: `docs/next-spec-financial-ledger-persistence.md`.

Validação deste encerramento:
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run test -- --maxWorkers=2 --reporter=dot`: 48 arquivos e 141/141 testes aprovados;
- `npm.cmd run lint`: aprovado;
- `npm.cmd run build`: aprovado, 22 rotas;
- avisos não bloqueantes: Recharts sem dimensões no jsdom e múltiplos lockfiles detectados pelo Next.

## Hardening de pacientes — 2026-09-01

- T047 e T048 foram concluídas com seis testes de componente para lista e perfil.
- A lista cobre busca por identificadores, filtro de status, banco vazio, busca
  vazia, navegação financeira e feedback honesto para ações sem service.
- O perfil cobre a ordem canônica das seis abas, serialização da aba na URL,
  registros legados incompletos, links contextuais e ações indisponíveis.
- Registros arquivados agora exibem `Restaurar paciente`, mantendo a mutação
  indisponível até existir um service autorizado.
- Validação: lint e typecheck aprovados; suíte completa com 35 arquivos e
  102/102 testes aprovados usando dois workers; build de produção aprovado com
  22 rotas. A primeira execução com quatro workers teve um timeout isolado em
  teste clínico legado, que passou isoladamente e na repetição integral.

## Identidade pública e refinamento do onboarding — 2026-09-01

- Marca pública consolidada como `clinica-full`, com canonical
  `https://clinica-full.gfig.space` e constantes compartilhadas para nome, sigla
  e URL padrão.
- A auditoria removeu referências públicas ao nome/domínio anteriores do app,
  dos testes e da documentação. Identificadores internos compatíveis com bancos
  ou volumes existentes permanecem inalterados intencionalmente.
- O tour mede largura e altura reais do cartão. A seta usa o centro do alvo menos
  o início do cartão e metade do próprio triângulo, com clamp para não sair do
  balão em alvos próximos às bordas.
- A posição do cartão, o conteúdo de cada passo, o `clip-path` do backdrop e o
  retângulo do spotlight possuem transições suaves e fallback
  `prefers-reduced-motion`.
- O campo `Especialidade` deixou de exibir asterisco e não participa mais da
  validação de salvamento; CPF válido continua obrigatório.

Validação deste checkpoint:
- `npm.cmd run lint`: aprovado;
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run test`: 33 arquivos, 96/96 testes aprovados;
- `app-shell.spec.ts --project=desktop --no-deps`: aprovado;
- `app-shell.spec.ts --project=mobile --no-deps`: aprovado;
- o E2E verifica a seta no centro do alvo, as propriedades de transição e o save
  da conta com especialidade vazia.

## Refatoração arquitetural do frontend — 2026-09-01
- Branch ativa: `003-prototype-front-reconstruction`.
- `AppShell`, `OnboardingTour` e `Tooltip` agora seguem o contrato de pasta por
  componente: diretório camelCase, partes kebab-case e `index.tsx` como API
  pública montada.
- `OnboardingTour` expõe partes compostas (`Provider`, `Root`, `Backdrop`,
  `Spotlight`, `Card`, `Header`, `Progress`, `Hints` e `Actions`) e mantém a API
  pronta para uso no export principal.
- A store Zustand é a única fonte do estado de tour, navegação e menu de usuário.
  Context serve à composição; hooks isolam persistência, URL, navegação,
  observadores de DOM e medição de viewport.
- Tipos, passos/eventos, layout, geometria, query state e regras de avanço saíram
  do JSX para `types`, `constants` e `utils` dedicados.
- O barramento `CustomEvent`, o loop incondicional de RAF, o prop drilling e os
  ternários encadeados foram removidos. ESLint bloqueia novos ternários aninhados
  globalmente e o padrão de JSX legado nas pastas migradas.
- O Playwright detectou e a implementação corrigiu duas fronteiras que testes
  unitários não cobriam: leitura de `window` durante SSR e landmark `banner`
  duplicado dentro do diálogo.

Validação deste checkpoint:
- `npm.cmd run lint`: aprovado;
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run test -- --maxWorkers=4`: 33 arquivos, 95/95 testes aprovados;
- `npm.cmd run build`: aprovado, 22 rotas;
- `npm.cmd run test:e2e`: 17 aprovados e 2 pulados intencionalmente, desktop e
  mobile;
- aviso não bloqueante mantido: Next detecta lockfiles na raiz e em `apps/web`.

Contrato durável:
- ver `docs/frontend-architecture.md` e as regras correspondentes em `AGENTS.md`;
- Zustand permanece restrito a estado de UI no navegador; persistência clínica,
  financeira e documental continua em Server Actions/services/Prisma;
- componentes legados de domínio migram por responsabilidade quando o próximo
  slice os tocar, com testes antes da remoção do entry point antigo.

## Reconciliação final e service inicial — 2026-08-31
- Matriz: 384/384 linhas decididas — 284 equivalentes, 72 capacidades
  indisponíveis e 28 divergências compactas aprovadas pelo product owner.
- Tarefas: 130/130 concluídas por resultado, incluindo hardening e E2E
  consolidados em arquivos diferentes dos nomes originalmente planejados.
- Criação do wizard agora valida dados pessoais e financeiros antes de escrever
  e cria `Patient` + `PatientFinancialProfile` em uma única transação Prisma.
- Rascunhos de Anamnese, evolução, sessão e documentos pedem confirmação antes
  de trocar aba, fechar diálogo ou sair da página.
- Datas/horários legados foram removidos das superfícies revisadas; Agenda usa
  `dd/mm/aaaa`, seletores de 24 horas, ícones de relógio e dropdown na largura
  do gatilho.
- Ações manuais de WhatsApp sem service agora mostram indisponibilidade explícita.
- Dependências de produção: Next 15.5.21, PostCSS 8.5.23 e Sharp 0.35.0;
  `npm audit --omit=dev` = 0.
- Evidência: lint/typecheck aprovados, 30 arquivos/87 testes Vitest aprovados,
  build de 22 rotas aprovado e Playwright completo com 17 aprovados/2 pulados
  intencionalmente em desktop 1440x900 e mobile 390x844.
- Próximo passo: executar `/speckit.specify` com
  `docs/next-spec-clinical-persistence-encryption.md`; não persistir conteúdo
  clínico antes de decidir histórico, retenção, criptografia e chaves.

## Checkpoint funcional — 2026-08-31
- A rodada final de feedback removeu a altura mínima da tabela de pacientes quando
  existem poucos registros, alinhou todos os dropdowns Radix à largura integral
  do gatilho e substituiu os inputs de horário dependentes do navegador por
  seletores controlados de 24 horas com ícone de relógio e intervalos de 10 minutos.
- Shell responsivo, tour persistente de 16 passos, notificações, conta e logout
  foram mantidos e corrigidos; um `TooltipProvider` global evita exceções em
  ações fora da navegação.
- Dashboard usa leituras reais em paralelo, próximos atendimentos, lembretes,
  métricas, gráficos e preferências de layout.
- Pacientes possui busca/filtros, wizard real de dados + pagamento, confirmação
  pós-cadastro e perfil com Geral, Anamnese, Agenda, Prontuário, Financeiro e
  Documentos.
- Anamnese tem progresso e todas as seções da referência; Prontuário tem humor,
  registro livre e SOAP; Documentos tem seis modelos, upload selecionável,
  editor, preview e assinatura em canvas. Esses conteúdos são transitórios e as
  ações finais exibem indisponibilidade sem persistir dados sensíveis.
- Agenda possui visões dia/semana/mês, criação real, detalhes e workspace de
  sessão. Financeiro e Previsibilidade derivam registros de consultas e perfis
  reais; o ledger foi posteriormente implementado em 2026-09-14.
- Configurações cobre Conta, Contato/endereço, Planos, Mensagens e Segurança com
  CPF/CNPJ/telefone/CEP e indisponibilidade explícita nas mutações sem service.
- Playwright agora cria um paciente real idempotente e percorre as abas clínicas,
  editor/preview documental, assinatura, agenda, finanças e configurações.

Validação deste checkpoint:
- `npm.cmd run lint`: aprovado sem warnings;
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run test`: 26 arquivos, 79/79 testes aprovados;
- `npm.cmd run db:generate`: aprovado;
- `npm.cmd run build`: aprovado, 22 rotas;
- `npm.cmd run test:e2e`: suíte integral aprovada com 17 cenários executados e
  2 cenários de mutação real pulados intencionalmente no projeto mobile;
  onboarding e páginas centrais passaram em desktop `1440x900` e mobile
  `390x844`.
- após os ajustes finais, `lint` e `typecheck` passaram; a jornada
  `product-pages.spec.ts` passou isoladamente em desktop e mobile, incluindo
  largura do dropdown e opção `13:00` no seletor de horário.

Situação formal da feature 003:
- 384 de 384 linhas da matriz estão decididas; 0 continuam `pending`;
- 130 de 130 tarefas estão concluídas;
- divergências aceitas têm responsável/data e não ampliam capacidades reais;
- descarte de rascunhos, auditorias, regressão, bundle e smoke responsivo foram
  executados e registrados.

Limites reais:
- persistência clínica, documentos/PDF/assinatura, ledger financeiro editável,
  recibos, planos, templates e configurações avançadas continuam sem service;
- o wizard cria paciente e perfil financeiro atomicamente em uma transação;
- o audit de dependências de produção está zerado; manter upgrades controlados;
- Next ainda avisa sobre múltiplos lockfiles e inferência do workspace root;
- Twilio sandbox real continua pendente; o smoke local fixo desktop/mobile passou.
- o catálogo e a semântica das variáveis dinâmicas de templates de mensagens
  ainda precisam ser especificados antes do service de mensagens.

## Correcao de fidelidade do shell/onboarding — 2026-08-27 (histórico)
- Modal central removido. A implementação original deste checkpoint foi
  substituída pela arquitetura de 2026-09-01 acima. O comportamento preservado
  continua com 16 passos tipados, URL canônica `?tourStep=<passo>`, alvos por id,
  medição orientada a eventos/observers e spotlight click-through por `clip-path`.
- O balao evita cobrir o alvo: no perfil desktop fica a esquerda; no viewport
  movel usa fallback inferior quando nao existe largura lateral.
- Rail desktop compacto e Sheet shadcn sobreposto substituem a antiga sidebar
  larga. O Sheet e o dropdown do usuario sao controlados e sincronizados com cada
  passo para nao interceptarem cliques posteriores.
- O fluxo abre o perfil, seleciona Configuracoes, navega para
  `/configuracoes?tourStep=10` e conclui os 16 passos.
- Configuracoes possui Conta e Contato/Endereco com CPF real, telefone e CEP
  mascarados/validados. Saves validos mostram indisponibilidade e nunca sucesso
  ou persistencia falsa.
- O atalho/indicador WhatsApp foi removido do shell conforme direcao do produto.
- Dashboard recebeu greeting, acoes rapidas, KPIs reais basicos e proximos
  atendimentos. Agenda usa entrada visivel `dd/mm/aaaa` e horario 24h.
- Rotas `/financeiro` e `/financeiro/previsibilidade` agora existem e mostram
  estrutura/estado vazio honesto. Esses incrementos, assim como Dashboard,
  Agenda e Configuracoes completas, permanecem com linhas de paridade pendentes.

Validacao deste checkpoint:
- `npm.cmd run test`: 26 arquivos, 79 testes aprovados;
- `npm.cmd run typecheck`: aprovado;
- `npm.cmd run build`: aprovado, incluindo Configuracoes e as duas rotas
  financeiras;
- `app-shell.spec.ts --project=desktop`: fluxo completo aprovado em `1440x900`;
- `app-shell.spec.ts --project=mobile --no-deps`: fluxo completo aprovado em
  `390x844`.

## Checkpoint feature 003 - US1
- Login e criacao de conta reproduzem o fluxo visual do prototipo com formularios
  reais, Zod compartilhado, CPF valido, mascara e aceite obrigatorio.
- Google e recuperacao de senha estao visiveis e acionaveis, mas mostram
  indisponibilidade explicita sem enviar link ou criar sessao falsa.
- O shell autenticado possui sidebar desktop, sheet mobile, estado ativo,
  notificacoes baseadas em `NotificationAttempt`, indicador de mensagens, menu do
  usuario, Configuracoes e logout real.
- O onboarding possui 16 passos, avancar/voltar/pular/retomar/reiniciar e persistencia
  em `UserUiPreference`; pre-condicoes podem bloquear o avanco com feedback.
- Reiniciar o tour persiste no servidor e reabre imediatamente no layout atual.
- A navegacao do tour entre Dashboard e Configuracoes esta funcional; as paginas
  dependentes continuam sem gate completo ate todas as linhas da matriz passarem.
- A migration `20260827000300_prototype_front_reconstruction` foi aplicada no
  PostgreSQL local. O Prisma Client foi regenerado normalmente apos liberar o DLL.
- O dashboard provisoriamente mantido deixou de renderizar cabecalho/logout
  duplicados dentro do novo shell; seu redesign completo continua em T085-T090.
- A matriz de paridade decidiu todas as linhas de login, cadastro, recuperacao,
  shell e onboarding em desktop/mobile.

Arquivos centrais deste checkpoint:
- `apps/web/src/components/auth/`
- `apps/web/src/components/app-shell/`
- `apps/web/src/actions/ui-preferences.ts`
- `apps/web/src/services/app-shell/app-shell.ts`
- `apps/web/src/services/ui-preferences/ui-preferences.ts`
- `apps/web/prisma/migrations/20260827000300_prototype_front_reconstruction/`
- `apps/web/tests/e2e/`
- `specs/003-prototype-front-reconstruction/parity-matrix.md`

O primeiro slice oficial do Spec Kit foi entregue:
- feature: `001-bootstrap-landing-login`
- implementacao: `apps/web`
- rotas publicas: `/`, `/login`, `/termos`, `/privacidade`, `/criar-conta`, `/recuperar-senha`
- rotas privadas: `/dashboard`
- APIs nativas Next: `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`
- SEO: `robots.txt` e `sitemap.xml` com indexacao limitada a landing e login
- login/cadastro: funcionais com Prisma/PostgreSQL, senha hasheada, sessao em banco e cookie HttpOnly
- middleware: protege rotas privadas e redireciona usuario logado para dashboard ao acessar login/cadastro
- middleware corrigido para nao transformar POST interno de Server Action em redirect 307 durante login/cadastro
- guia de Prisma criado em `docs/prisma-development-guide.md`
- validadores de auth refatorados para `apps/web/src/utils/validators/login.ts` e `apps/web/src/utils/validators/register.ts`
- componentes de login/cadastro agora importam `loginResolver` e `registerResolver` em vez de montar `zodResolver(...)` localmente

O segundo slice foi criado via `/speckit.specify`:
- feature: `002-paciente-agenda-whatsapp`
- spec: `specs/002-paciente-agenda-whatsapp/spec.md`
- plan: `specs/002-paciente-agenda-whatsapp/plan.md`
- research: `specs/002-paciente-agenda-whatsapp/research.md`
- data model: `specs/002-paciente-agenda-whatsapp/data-model.md`
- contracts: `specs/002-paciente-agenda-whatsapp/contracts/`
- quickstart: `specs/002-paciente-agenda-whatsapp/quickstart.md`
- tasks: `specs/002-paciente-agenda-whatsapp/tasks.md`
- checklist: `specs/002-paciente-agenda-whatsapp/checklists/requirements.md`
- escopo: cadastrar paciente, cadastrar financeiro inicial do paciente, agendar consulta e tentar confirmacao por WhatsApp
- premissas principais: nome e telefone como obrigatorios no fluxo principal, e-mail/CPF/nascimento opcionais, pacientes duplicados bloqueados por CPF/telefone normalizado, conflito de agenda bloqueado, metodo/dados de pagamento e configuracao WhatsApp como pre-condicoes para consulta, metodos de pagamento PIX/cartao/dinheiro/convenio com dados exigidos conforme o metodo, status de notificacao limitados a `pendente`, `enviado`, `falhou`, webhook de resposta `sim/nao` fora deste corte
- decisao de planejamento: cartao deve preservar o fluxo do prototipo sem armazenar numero/CVV bruto; usar referencia/token seguro do provedor ou metadata nao sensivel
- implementacao concluida em `apps/web`:
  - Prisma models/enums para `Patient`, `PatientFinancialProfile`, `Appointment` e `NotificationAttempt`
  - rotas privadas `/pacientes`, `/pacientes/novo`, `/pacientes/[patientId]`, `/pacientes/[patientId]/financeiro` e `/agenda`
  - server actions para criar paciente, salvar financeiro inicial e criar consulta
  - services server-side para normalizacao, duplicidade, readiness financeiro, conflito de agenda, configuracao WhatsApp e ciclo de notificacao
  - componentes de paciente, financeiro, agenda e status de notificacao
  - Twilio WhatsApp sender adapter com falhas seguras
  - testes unitarios/integracao para validadores, services, actions e notificacao

O prototipo de referencia foi atualizado:
- submodulo: `references/clinica-full`
- commit anterior: `1ecff9d`
- baseline atual: `226e5ab6811c5dce717fa12b404370b4fbb2663e`
- mudancas relevantes: dashboard, agenda, cadastro/perfil de paciente, financeiro,
  planos, recibos, documentos, mensagens, onboarding e configuracoes
- inventario completo: `docs/prototype-feature-inventory.md`

O proximo brief de spec foi substituido:
- brief vigente: `docs/next-spec-prototype-front-reconstruction.md`
- brief anterior: `docs/next-spec-financeiro-dashboard-planos.md` (supersedido e
  incorporado ao escopo amplo)
- escopo: paridade integral do frontend Lovable com services progressivos, Zod,
  validacoes/masks brasileiras, datas `dd/mm/aaaa`, constants/hooks e helpers
  funcionais reutilizaveis
- implementacao desta nova fase ainda nao foi iniciada

Depois da implementacao inicial, o app Next.js foi movido da raiz para
`apps/web` para manter a raiz focada em documentacao, Spec Kit, regras/skills de
IA e referencias. Esta estrutura prepara o repositorio para um monorepo futuro
com outros apps/servicos, como API ou bot em Python.

## Validacao mais recente
Executado no checkpoint US1 da feature 003 em 2026-08-27:
- `npm.cmd run test` - passou: 26 arquivos e 78 testes
- `npm.cmd run lint` - passou
- `npm.cmd run typecheck` - passou
- `npm.cmd run build` - passou: 19 paginas geradas/compiladas
- `npm.cmd run test:e2e` - passou: 17 cenarios, 15 aprovados e 2 pulados
  intencionalmente no projeto mobile para nao repetir as mutacoes reais de
  cadastro/login ja executadas no desktop
- autenticacao E2E cria uma conta isolada pela API real quando credenciais externas
  nao sao fornecidas e salva o estado autenticado fora da arvore observada pelo Next
- os projetos Playwright desktop e mobile rodam em sequencia porque onboarding e
  sessao sao estados reais compartilhados pelo mesmo usuario; isso elimina corrida
  entre viewports sem trocar a fronteira por mocks

Executado pelo usuario em `apps/web` em 2026-08-27:
- `npm.cmd install` - concluiu; 443 pacotes auditados, com 10 vulnerabilidades
  reportadas (1 low, 8 high, 1 critical)
- `docker compose up -d` - PostgreSQL local iniciou corretamente
- `npm.cmd run db:generate` - passou
- `npm.cmd run db:migrate -- --name paciente-agenda-whatsapp` - detectou drift das
  tabelas antigas `User`/`Session`; o usuario confirmou reset do schema e a
  migration `20260527000200_paciente_agenda_whatsapp` foi aplicada com sucesso
- `npm.cmd run lint` - passou
- `npm.cmd run typecheck` - passou
- `npm.cmd run test` - 15/16 arquivos passaram; 45/47 testes passaram; 2 falharam
  em `appointment-actions.test.ts` porque a data fixa do formulario agora esta no
  passado e a validacao interrompe o fluxo antes dos mocks esperados
- `npm.cmd run build` - passou; 19 paginas geradas e rotas dinamicas compiladas
- `npm run dev` - servidor iniciou em `http://localhost:3000` e `GET /` retornou 200

Validacao historica anterior:
- `npm.cmd exec prisma validate` e `npm.cmd run db:generate` passaram em 2026-05-27
- smoke de servidor: `npm.cmd run start -- -H 127.0.0.1 -p 3001` chegou a `Ready`; manter processo em background via PowerShell ficou instavel nesta sessao por limitacao do ambiente Windows
- Tailwind CSS verificado apos limpar build parcial: `/_next/static/css/*.css`
  responde HTTP 200 e contem utilitarios gerados.
- Smoke real anterior de auth com Postgres local:
  - cadastro via `/api/auth/register` retornou 201
  - login via `/api/auth/login` retornou 200
  - `/api/auth/me` retornou 200 com cookie de sessao
- `/dashboard` retornou 200 autenticado
- logout via `/api/auth/logout` retornou 200 e `/api/auth/me` retornou 401 apos encerrar sessao

Observacao de ambiente:
- no Windows, usar `npm.cmd` quando o PowerShell bloquear `npm.ps1`
- Vitest/Next podem precisar de permissao para spawn de workers locais

## Contexto do produto
`clinica-full` e um SaaS para terapeutas e psicologos autonomos.

Escopo do MVP:
- um unico profissional por conta
- cadastro de pacientes
- agenda
- prontuario/evolucao
- financeiro com cobranca online
- planos de cobranca configuraveis dentro do financeiro
- documentos e assinatura simples
- confirmacoes por WhatsApp

Fora do MVP:
- multi-profissional
- secretaria
- IA conversacional
- portal do paciente
- integracao DSM rica
- assinatura avancada com provider externo

## Decisoes tecnicas atuais
- repositorio preparado para monorepo, com app web em `apps/web`
- app principal: `Next.js` em `apps/web/src`
- estrutura padrao: `src/app/(public)`, `src/app/(private)`, `src/actions`, `src/services`, `src/lib/api`, `src/lib/errors`, `src/types`, `src/middleware.ts`
- deploy: `Vercel`
- UI: `shadcn/ui`
- referencia visual/funcional: prototipo Lovable em `references/images` e `docs/lovable-prototype-prompt.md`
- forms: `react-hook-form` + `zod`
- validacao: `src/utils/validators/<fluxo>.ts`, exportando `schema`, `resolver` e tipos de input por fluxo
- estado leve futuro: `zustand`
- auth atual: e-mail/senha real com services/server actions; Auth.js/Google Provider pode entrar depois se fizer sentido
- sessao atual: `database-backed` com cookie `HttpOnly`
- ORM atual: `Prisma`
- banco local atual: `PostgreSQL` via `docker compose`, exposto em `localhost:5433`
- producao: `Postgres` gerenciado
- e-mail: `Resend`
- pagamentos: `Stripe`
- WhatsApp: `Twilio`
- PDF: `react-pdf`
- assinatura em canvas: `react-konva`
- IA futura: possivel servico separado em `FastAPI`

## Padrao arquitetural vigente
- O app deve ser tratado como produto real, nao como prototipo.
- O prototipo Lovable em `references/` guia UI e fluxos, mas nao substitui implementacao production-ready.
- Usar server-side por padrao: Server Components, server actions, route handlers, Prisma e Postgres.
- Usar `src/lib/api` para chamadas server-side com `fetch`, resposta estruturada e suporte a cache tags.
- Usar `src/services` para regras de dominio e integracoes.
- Services internos podem chamar Prisma diretamente quando rodam no servidor via Server Component, Server Action ou Route Handler. Nao criar uma rota HTTP separada apenas para o proprio app chamar essa rota.
- Criar Route Handler quando houver fronteira HTTP real: webhook, API para cliente externo/mobile, integracao de terceiros, endpoint publico ou necessidade especifica de semantica/cache HTTP.
- Usar `src/lib/errors/create-api-error.ts` para respostas de erro previsiveis.
- Usar `src/utils/validators` para schemas Zod e resolvers de formularios. Cada fluxo deve ter seu proprio arquivo, por exemplo `login.ts`, `register.ts`, `patient.ts` e `appointment.ts`.
- Usar `revalidateTag` e `revalidatePath` em mutacoes relevantes.
- Evitar React Query/SWR ate existir uma necessidade clara de cache remoto client-side.
- Paginas devem ser pequenas e orientadas a composicao; componentes e hooks devem
  separar responsabilidades e estado interativo complexo.
- Opcoes, labels e metadados fixos devem sair do JSX de pagina para `constants.ts`
  proximos do dominio.
- Formatters, validators e masks devem ficar em pastas separadas e reutilizaveis.
- Helpers deterministicos seguem programacao funcional: funcoes puras, imutaveis,
  com entradas/saidas explicitas e efeitos isolados nas bordas.
- Schemas Zod devem ser compartilhados entre cliente e servidor; CPF usa digitos
  verificadores e datas visiveis/editaveis usam `dd/mm/aaaa`, nunca
  `mm/dd/yyyy`.
- Nao copiar a arquitetura interna do prototipo: store monolitica, mocks,
  `localStorage`, constantes locais de pagina e utils espalhadas.

## Decisoes de produto atuais
- confirmacao de consulta via WhatsApp sera apenas `sim/nao`
- metodo/dados de pagamento do paciente sao pre-condicao para criar consulta no fluxo operacional inicial
- metodos de pagamento iniciais do paciente: PIX, cartao, dinheiro e convenio; exigir apenas os dados necessarios para o metodo escolhido
- em caso de duvida de produto/UX, seguir o prototipo Lovable por padrao, salvo conflito com seguranca, LGPD, acessibilidade, arquitetura production-ready ou escopo explicitamente decidido
- planos de atendimento/cobranca vivem no `Financeiro`, nao na anamnese
- recibo sera um `PDF interno` preenchido com dados do pagamento do proprio app
- assinatura sera feita em modal dentro do app
- assinatura simples guardara `timestamp`, `IP` e `sessao` como evidencia minima
- `DSM/CID` no MVP sera apenas campo manual
- no futuro existira tambem uma `conta de paciente`
- o paciente podera futuramente solicitar agendamento, mas o terapeuta precisara aprovar

## Arquivos principais
- `apps/web` - app Next.js atual
- `specs/002-paciente-agenda-whatsapp/`
- `apps/web/prisma/migrations/20260527000200_paciente_agenda_whatsapp/migration.sql`
- `docs/project-overview.md`
- `docs/project-requirements.md`
- `docs/lovable-prototype-prompt.md`
- `docs/specs/mvp-product-spec.md`
- `docs/decisions/0001-mvp-stack.md`
- `docs/backlog/spec-kit-backlog.md`
- `docs/roadmap.md`
- `docs/prisma-development-guide.md`
- `docs/next-spec-paciente-agenda-whatsapp.md`
- `docs/next-spec-financeiro-dashboard-planos.md`
- `.specify/memory/constitution.md`
- `specs/001-bootstrap-landing-login/`

## Skills e regras importantes
- Usar `specify-prompt-engineer` antes de preparar briefs para `/speckit.specify`, `/speckit.clarify` e `/speckit.plan` quando o pedido for amplo.
- Usar `lovable-prompt-engineer` para prompts de prototipo no Lovable.
- Ao terminar desenvolvimento, atualizar `docs/roadmap.md`, `docs/project-overview.md` e `docs/handoff.md`.
- Ao terminar desenvolvimento, criar/atualizar um brief `.md` da proxima spec usando `specify-prompt-engineer`.
- Levar sempre em conta `docs/`, `docs/handoff.md`, `docs/roadmap.md`, `references/` e o prototipo Lovable.

## Roadmap atual
Ver `docs/roadmap.md`.

Estado atual:
- `Fase 0 - Fundacao documental e workflow`: concluida para bootstrap inicial
- `Fase 1 - Primeiro slice especificado`: concluido com `bootstrap landing + login placeholder`
- `Fase 1.1 - Paciente, financeiro inicial, agenda e WhatsApp`: implementada e com
  migration local aplicada; falta estabilizar testes de data e validar Twilio/manual
- `Fase 1.2 - Reconstrucao integral do frontend`: proxima, inventario e brief prontos
- `Fase 2 - MVP operacional do terapeuta`: ainda nao iniciado

## Ultimos prompts relevantes
> okay, obrigado, lembre-se sempre de quando terminar o desenvolvimento, atualizar documentacao, roadmap, overview, handoff com status atual do projjeto, o que mudou etc
>
> e tb de usar skill de prompt-engineer para fazer um .md da proxima spec a ser desenvolvida de acordo com o roadmap...

> ...vamos criar /apps/web e colocar o projeto next la dentro

## Pendencias em aberto
- estabilizar os 2 testes de agendamento que usam data fixa
- auditar e corrigir as 10 vulnerabilidades npm sem upgrade major automatico
- validar manualmente o slice 002 com Twilio sandbox
- decidir se Auth.js/Google Provider entra agora ou depois do fluxo paciente/agenda
- definir se recibo precisa seguir padrao especifico de contador ou convenio
- definir o primeiro modelo de cobranca online: link avulso, checkout manual ou recorrencia
- definir se assinatura simples sera suficiente juridicamente para o cliente inicial
- definir quando entra a conta do paciente no roadmap
- definir se o primeiro corte tera apenas login Google ou tambem e-mail/senha
- definir se prontuario precisa de versionamento/auditoria detalhada desde o primeiro corte

## Proximo passo recomendado
Continuar a propria feature `003`, sem abrir uma feature concorrente, pelo gate de
Pacientes: executar T044-T068 na ordem `/pacientes` -> `/pacientes/novo` -> perfil
Geral/Financeiro/Agenda, aceitando uma pagina apenas depois dos testes e da matriz
desktop/mobile. O brief da spec posterior, voltada a persistencia clinica e
criptografia, esta em `docs/next-spec-clinical-persistence-encryption.md` e deve ser
revalidado quando toda a reconstrucao frontend terminar.

## Checkpoint de deploy em VPS — 2026-08-31

Mudanças:
- adicionado build Next.js standalone, Dockerfile multi-stage e Compose de
  produção com app, migration Prisma e PostgreSQL privado;
- adicionados `.env.vps.example`, `/api/health`,
  `deploy/Caddyfile.example` e o guia `docs/deploy-vps.md`;
- a porta do app é configurável por `APP_PORT` e vinculada somente a
  `127.0.0.1`, para acesso via Caddy;
- OpenSSL foi instalado na imagem Alpine após o smoke inicial detectar
  incompatibilidade do Prisma.

Validação:
- `docker compose ... config`: aprovado;
- `npm run typecheck`: aprovado;
- `npm run build`: aprovado, incluindo `/api/health`;
- imagem `web-web`: construída com sucesso;
- smoke do container standalone: `GET /api/health` retornou
  `{"status":"ok"}`.

Bloqueios externos:
- o inventário manual de 2026-09-01 confirmou `3100` ocupada pelo Persuando e
  `3101` livre; nenhum serviço existente deve ser alterado;
- ainda faltam criar o registro A do subdomínio, copiar/preencher o `.env`,
  subir o Compose e adicionar/validar o bloco no Caddy real;
- o submódulo privado `references/clinica-full` é referência visual e deve ser
  ignorado no clone de produção; ele não participa do build de `apps/web`;
- as 10 vulnerabilidades npm conhecidas continuam pendentes de revisão
  controlada.

Próximo passo recomendado:
- seguir `docs/deploy-vps.md` usando `APP_PORT=3101`, executar o primeiro
  deploy e validar DNS, HTTPS, healthcheck, login e persistência após reinício.
