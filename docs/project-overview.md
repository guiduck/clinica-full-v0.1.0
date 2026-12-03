# Overview do Projeto e Plano de MVP

## Identidade do WhatsApp brasileiro — 2026-12-03

O vínculo do assistente aceita o ID móvel legado sem nono dígito quando corresponde ao mesmo país/DDD/assinante. O endereço recebido da Twilio é preservado para respostas; a equivalência não reescreve números de pacientes ou de outros países. Ativação serializa identidade e revalida ocupação entre contas; códigos expirados e remetentes diferentes continuam recusados. A recepção real de 03/12 revelou callbacks vazios no sender, além da comparação exata anterior. Detalhes e validação em `docs/whatsapp-production-pilot.md`.

## Acompanhamento com fontes revisadas — 2026-12-02

O paciente possui a aba Transcrições e IA e um cartão da última síntese longitudinal revisada. A Agenda oferece acesso durante/depois da sessão. O caminho inicial funciona sem OAuth Google: colar/importar TXT/VTT/SRT ou enviar áudio já gravado com autorização. O aplicativo não escuta o Meet e não transforma a conexão à Agenda em acesso a falas. Transcrição nativa Google depende de edição elegível; instruções em `/ajuda/transcricoes`.

Modelos `ClinicalTranscript`, `ClinicalAiConsent`, `ClinicalAudioJob`, `ClinicalSummary` e `ClinicalEvolutionVersion` mantêm dono/paciente/sessão, versões e conteúdo sensível cifrado. A migration `20261202000300_clinical_session_ai` é a 15ª, aditiva com humor agora nullable. Queixa e notas novas usam `Patient.encryptedProfileNotes`; dados legados são lidos como fallback até um salvamento explícito, sem backfill destrutivo. Edições concorrentes usam versão/revisão e lock por paciente.

PostgreSQL é a caixa durável e BullMQ/Redis recebe apenas IDs nas filas `clinica-full-clinical-audio` e `clinica-full-clinical-summaries`. Worker limita concorrência, verifica permissões, normaliza áudio completo (25 MB/90 min), não repete automaticamente chamadas pagas incertas e limpa temporários. Web e worker precisam do mesmo R2 e chave clínica; Compose já os repassa. `OPENAI_CLINICAL_SUMMARY_MODEL` é opcional com padrão `gpt-4.1-mini`; não se acrescentam escopos Google.

A IA produz seis seções descritivas, com citações das fontes; não diagnostica nem cria evolução. Transcrição de áudio precisa ser salva explicitamente; resumo precisa ser corrigido e aprovado. A síntese longitudinal usa evoluções profissionais e resumos de sessões revisados cujas fontes continuam atuais. Fontes alteradas marcam versões anteriores como desatualizadas e impedem aprovar um rascunho obsoleto. A permissão específica por paciente não é o opt-in administrativo do WhatsApp; revogação cancela jobs/rascunhos e preserva registros revisados.

Admin contabiliza origens `clinical_audio`/`clinical_summary`, operações e filas novas, distinguindo duração estimada de consumo reportado. Não registra prompts/transcrições no livro. Termos/política versão 02/12 descrevem finalidade, revisão, retenção e limites do provedor; `store: false` não significa retenção zero. Identidade jurídica ausente continua aviso, sem bloquear testes. Limites de volume, retenção/backups e piloto real permanecem explícitos na documentação operacional.


## Administração e observabilidade — complemento de 2026-12-02

O operador possui um painel separado em `/admin`, com autorização server-side por papel persistido ou e-mail verificado na lista `ADMIN_EMAILS`. Login local `/admin/login` depende de `ADMIN_USERNAME`/`ADMIN_PASSWORD`, sem senha padrão embutida, usando sessão normal e limitação durável de tentativas. Cadastro público não concede privilégios. A lista autorizada pelo operador tem dois e-mails; os demais clientes continuam isolados.

PostgreSQL guarda verificações de serviços, heartbeat do worker (filas/FFmpeg) e tentativas de IA. Sondagens manuais são de leitura e não executam inferência/envio; e-mail e Google indicam apenas configuração. Resultados antigos ou indisponíveis não viram sucesso/zero. Antes de cada request OpenAI, um `AiUsageEvent` independente da transação de negócio registra origem/operação/modelo/proprietário; após a chamada recebe consumo, latência, códigos seguros e estimativa USD com snapshot da tarifa/base. Nenhum prompt, áudio, transcrição ou dado de paciente entra no livro. Custos desconhecidos permanecem nulos; não há importação retroativa da fatura.

A identidade jurídica incompleta é um aviso administrativo e público, sem bloquear homologação técnica ou deploy. Migrations aditivas `20261202000100_admin_observability` e `20261202000200_verified_admin_identity`; esta separa prova real de posse do e-mail dos flags de cadastro liberado para testes. Implantação preserva o ambiente original e a chave clínica. Detalhes e limitações em `docs/admin-observability.md`.

## Onboarding e operação — complemento de 2026-12-02

O assistente possui modal guiado (entender, número/consentimento, enviar/verificar) com prova de posse única por profissional e confirmação consultada no servidor. Expiração é baseada no prazo retornado pelo backend; nenhuma navegação manual simula sucesso. Sandbox é bloqueado no ambiente de produção. Falhas de ações registram apenas referência/código seguro.

A revisão geral centralizou tokens semânticos de alert/badge, melhorou contraste e estados inválidos, corrigiu digitação parcial de datas e despesas vermelhas na previsão, cancelamentos com confirmação/feedback, navegação mobile de cinco destinos e landmarks/foco. Rascunhos de templates e preferências globais ainda indisponíveis são explícitos. Relatório: `docs/design-ux-review-2026-12-02.md`.

O ambiente da VPS foi confirmado como `apps/web/.env` no checkout `/srv/projects/clinica-full-v0.1.0`. O log remoto confirmou a falha libvips já corrigida no build local. Os scripts `deploy/check-vps.py` e `deploy/update-vps.sh` dão diagnóstico sem segredos e atualização com backup/validação, preservando configuração/chave/volumes. Guia operacional: `docs/vps-update-2026-12-02.md`. Não houve deploy nesta rodada.

## Operação e diagnóstico — 2026-12-02

O usuário comprovou a publicação de `5eb2274`, 12 migrations e OpenAI carregada em web/worker. Consulta atual: sender Twilio próprio ONLINE, sete templates APPROVED, mas endpoints de entrada/status vazios. O vínculo do terapeuta depende dessa configuração externa. Financeiro e paciente têm erro 500 remoto relatado, ainda dependente de log.

O runner Linux reproduziu addon Sharp presente com libvips ausente (`ERR_DLOPEN_FAILED`). O tracing agora inclui as bibliotecas `@img/sharp-libvips-*/lib`; uma conversão PNG real no runner final torna essa verificação obrigatória no build. Sharp também é importado apenas no processamento de upload de imagem, marca d’água ou assinatura. Leituras de documentos/recibos não dependem da inicialização nativa. Páginas privadas têm error boundary com retry/referência sem mensagens internas. Rejeições Twilio expõem somente código numérico validado. Contas Google podem definir senha pelo reset/OTP existente, preservando conta e vínculo; login público continua genérico.

`smoke:pages` verifica HTTP autenticado em app/banco locais com fixture temporária e limpeza; recusa VPS e não consulta provedores. Roteiro de homologação: `docs/whatsapp-production-pilot.md`. Robustez de leitura e cartão de erro não substituem identificar a causa remota.

## Diagnóstico de produção Twilio — complemento de 2026-11-11

Autenticação real com o novo token foi confirmada; o remetente próprio permanece OFFLINE e não tem os callbacks/método esperados para o app. A integração usa o endpoint da própria VPS para receber mensagens e delivery status, com a mesma rota e assinatura validada. Ambiente local ainda usa Sandbox; um callback no domínio da VPS não envia eventos ao computador local. Valores de produção já fornecidos estão reunidos em fragmento privado ignorado, e `docs/vps-final-env-setup.md` orienta mesclagem, backup, migrations/recriação e homologação sem trocar a chave clínica existente.

## Configuração efetiva de arquivos — complemento de 2026-11-11

O ambiente local agora usa R2 real, com credenciais fornecidas pelo operador e teste de escrita/leitura/remoção temporária aprovado. O operador escolheu reutilizar essas credenciais no ambiente de produção. Valores R2/OpenAI foram sincronizados entre `.env` e `.env.local`, corrigindo a precedência de entradas vazias; não houve alteração da chave de criptografia nem deploy. A chave OpenAI está configurada, sem comprovação de inferência real nesta etapa. Twilio e identificação jurídica ainda precisam dos itens descritos no guia de release.

## Documentos e assistente administrativo — 2026-11-11

O backend documental mantém PDFs imutáveis no armazenamento privado e fonte cifrada no PostgreSQL, com hashes, famílias de versões, arquivamento e eventos. Reabrir/editar cria revisões sem alterar o histórico. Recibos derivam de receitas efetivadas e aparecem no Financeiro; não substituem Receita Saúde/nota fiscal. Arquivos externos são preservados sem reescrita.

A assinatura do paciente adulto usa link aleatório, OTP no e-mail cadastrado, sessão HttpOnly curta e consentimento específico da versão. O servidor verifica os bytes originais e grava outro PDF com desenho e evidências de autenticação/integridade, sem modificar o original. É assinatura eletrônica simples, sem ICP-Brasil ou autoria profissional de laudos. Termos/privacidade descrevem o fluxo, Google/Limited Use e IA; identidade do operador vem de env. Aceites gerais e ativação do assistente são separados/versionados.

Por solicitação explícita, o profissional pode comprovar controle de um WhatsApp único e usar menu de cadastro de paciente, receita e despesa por texto/áudio. Twilio recebe webhook assinado; `AssistantJob` cifrado no PostgreSQL é a fonte durável; Redis/BullMQ leva IDs ao worker. FFmpeg normaliza áudio em memória; OpenAI apenas transcreve/retorna campos. Zod e a máquina de estados exigem confirmação textual exata do resumo vigente. Saída do modelo, áudio ou aceite genérico nunca autorizam mutação. Webhooks repetidos não duplicam cadastros/lançamentos e envios ambíguos não são repetidos automaticamente.

Produção continua em VPS com web/worker/postgres/redis/migrate e R2; o worker inclui FFmpeg e recebe a chave sensível. Desenvolvimento permite armazenamento privado em disco e banco em porta própria. Tokens visuais separam receita, despesa, status e interação. `docs/release-documents-whatsapp.md` documenta arquitetura, pesquisa, configuração e limites. Gates locais passaram; credenciais/homologação dos provedores e deploy continuam pendentes.

## Composição por variáveis e envio manual — 2026-11-06

O catálogo de WhatsApp acompanha os textos cadastrados pelo operador na Twilio. O envio automático aceita apenas o template e seus valores; nomes podem ser sobrescritos sem mudar cadastros. Consultas são lidas somente quando o compositor precisa delas, em consulta autenticada de até 20 itens, para preencher data/hora/tipo. O servidor recompõe o corpo e as variáveis numeradas a partir da definição fixa.

Todos os modelos também podem abrir o WhatsApp por link, e sua prévia pode iniciar uma mensagem totalmente livre. O envio manual usa a conta conectada no dispositivo e não gera estado falso de entrega no inbox. A disponibilidade da automação exclui o Sandbox: os modelos personalizados exigem remetente próprio ativo e aprovação Meta. O worker também rejeita esses modelos no Sandbox, sem fallback de texto livre.

## Armazenamento privado R2 e documentos — 2026-11-01

Arquivos reais passam a usar o bucket privado `clients`, prefixo `clinica-full`, pela API S3 compatível do Cloudflare R2. O servidor constrói chaves com identificadores e UUIDs, valida usuário/paciente e processa uploads antes de gravar. PostgreSQL guarda metadados em `PatientDocument` e a imagem atual em `UserWatermark`; downloads requerem sessão válida e recebem um GET assinado de 60 segundos.

Os seis modelos de documento podem ser transformados em PDFs paginados com marca d’água no cabeçalho e salvos no R2. Uploads aceitam PDF, PNG e JPG; imagens são normalizadas e metadados removidos. A marca d’água das configurações é persistida imediatamente e entra nos próximos PDFs. Cada PDF é imutável; assinatura, reedição/versionamento, recibos e políticas de retenção são o próximo slice. O ADR `docs/decisions/0004-r2-private-documents.md` registra essas fronteiras.

## Modelos aprovados, envio manual e superfície PWA — 2026-10-21

WhatsApp programado agora é uma operação baseada em catálogo: sete modelos versionados definem campos editáveis, ordem das variáveis, categoria sugerida e variável de ambiente do Content SID. O servidor recompõe o texto para auditoria, normaliza variáveis, valida o limite final e o worker envia o SID/JSON da Twilio sem `Body`. Mensagem totalmente customizada permanece possível, mas abre `wa.me` para confirmação humana e não produz estado falso na fila ou inbox.

O app é instalável como PWA por manifest e aviso contextual. O service worker possui ciclo de instalação e manipuladores de Push/clique, porém deliberadamente não faz cache de conteúdo autenticado ou clínico. Persistência de subscriptions, VAPID e entrega Web Push server-side são uma feature posterior.

Documentos de paciente continuam sem backend seguro de arquivos, PDF ou assinatura, mas os seis atalhos já iniciam conteúdo útil e editável em vez de placeholder: comparecimento, laudo, encaminhamento, orientações, solicitação de exame e contrato. Cada minuta pede revisão profissional e minimização de dados.

## Mensageria durável, inbox e operação assíncrona — 2026-09-23

A aplicação usa PostgreSQL como registro durável e BullMQ/Redis como transporte de jobs agendados. O worker roda fora do processo web, recupera mensagens persistidas após reinícios, aplica retries e registra enviados/respostas em uma inbox. Boas-vindas, confirmações, lembretes e mensagens manuais podem usar E-mail ou WhatsApp conforme contato e consentimento.

O webhook Twilio valida assinatura e persiste delivery status e respostas. Com o sender global, a resposta é associada ao último envio para aquele telefone; é adequado ao piloto, mas ambíguo quando o mesmo paciente conversa com profissionais diferentes. A evolução para sender próprio por profissional está isolada no próximo brief e não transforma o produto em conta multi-profissional.

Notificações no app agora são registros persistentes, não projeções temporárias: aniversários, atendimentos do dia seguinte, receitas vencidas, respostas e falhas têm tipo, ícone, cor, estado lido e destino. A interface inclui `/mensagens`, fila real no Dashboard, compositor financeiro global, status realizado azul e despesas vermelhas no gráfico.

A produção permanece em uma VPS: containers `web`, `worker`, `redis`, `postgres` e `migrate`. Outro servidor só é necessário por métricas de saturação ou isolamento. O runbook operacional está em `docs/vps-twilio-queue-guide.md`.

## Agenda sem capacidade falsa e direção de mensageria — 2026-09-23

A aba Agenda do paciente usa agora toda a largura para sessões futuras e
anteriores. O antigo cartão `Horário fixo` foi removido porque seu botão abria o
mesmo compositor de agendamento e não criava uma regra fixa. O comportamento
real continua sendo consulta única ou sequência semanal finita de 2 a 52
ocorrências. O tutorial preserva clique no alvo destacado e nos próprios
controles, mas bloqueia explicitamente interações fora dessas áreas.

O e-mail de boas-vindas já é real, respeita endereço e consentimento e atualmente
é enviado dentro da Server Action após o cadastro. O próximo slice deve movê-lo
para a outbox PostgreSQL junto com confirmações, lembretes e mensagens
programadas. Cada mensagem programada terá um canal escolhido pelo profissional
— `E-mail` ou `WhatsApp` — e o worker revalidará consentimento, contato e status
do paciente no momento da entrega.

Para esta VPS, a primeira implementação usa PostgreSQL como fila durável e um
worker Node/TypeScript em container separado, mas no mesmo servidor e Compose.
Redis sozinho não agrega uma segunda fonte de verdade; BullMQ/Redis só entra
quando métricas de throughput ou contenção justificarem. Uma recorrência semanal
indeterminada futura será uma regra de série, não milhares de consultas: o worker
materializará apenas uma janela móvel de ocorrências, e somente consultas
materializadas gerarão receitas previstas.

## Acabamento operacional e fronteira de escala — 2026-09-22

Agenda, clínica, Google Agenda e financeiro receberam o acabamento necessário
para o piloto. O calendário agora projeta cards do período selecionado a partir
de `view` e `date` da URL, com detalhe, remarcação e cancelamento reais. Cancelar
uma consulta mantém a receita prevista vinculada consistente e tenta remover o
evento do Google. Os eventos usam o nome do paciente como título, e a
reconciliação manual atualiza também eventos antigos já sincronizados.

Anamnese e evolução usam feedback simples de sucesso por toast. A interface não
expõe a implementação de criptografia, embora o conteúdo continue protegido no
servidor. O vínculo de evolução usa o rótulo `Sessão vinculada`. O fluxo de
recuperação de senha ganhou CTA centralizado e retorno direto ao passo de código.

Despesas manuais aceitam recorrência mensal de 2 a 60 ocorrências, persistidas
atomicamente com grupo, posição e total. A migration
`20260922000200_finance_expense_recurrence` é a oitava migration do repositório.

O deploy atual continua sendo um modular monolith com um container Next.js e
PostgreSQL, sem worker. Contas cadastradas quase inativas não definem capacidade;
o risco real é a concorrência de mutações e a espera por provedores externos.
Para o piloto, adota-se como envelope de planejamento — não SLA — até 10–20
profissionais simultaneamente ativos em uma única instância modesta, podendo
existir centenas ou milhares de contas de baixo uso. Antes de lembretes
automáticos, mensagens agendadas ou picos maiores, deve entrar a outbox PostgreSQL
com worker separado. O racional, gatilhos e plano de medição estão em
`docs/async-capacity-guidance.md`.

## Agendamento reutilizável, recorrência e prontuário por consulta — 2026-09-22

O frontend agora possui um compositor global de agendamento: Dashboard, Agenda,
perfil do paciente e pós-cadastro abrem o mesmo modal no contexto atual, sem
redirecionar para outra página. A data é escolhida por calendário em português,
mantendo `dd/mm/aaaa` como valor visível. O fluxo aceita recorrência semanal de
2 a 52 consultas e cria cada consulta e sua receita prevista na mesma transação.

A evolução manual exige uma consulta pertencente ao paciente e usa a data/hora
canônica dessa consulta. O workspace de sessão carrega Anamnese, SOAP e histórico
em accordions funcionais, permite encerramento antecipado e salva a evolução
automaticamente quando houver conteúdo; uma sessão vazia ainda pode ser
finalizada sem criar registro clínico vazio. A Anamnese continua aceitando campos
opcionais em branco.

O checkbox de boas-vindas do cadastro passou a enviar e-mail real, respeitando
endereço e consentimento. A falha do provedor não desfaz o paciente já salvo.
A conexão com Google Agenda usa o callback separado
`/api/integrations/google-calendar/callback`; o Console Google precisa autorizar
essa URI, habilitar a Calendar API e conceder o escopo `calendar.events`.

Mensagens ainda são chamadas diretamente pelos fluxos atuais. Antes de habilitar
lembretes, reengajamento e mensagens agendadas em escala, o próximo slice de
infraestrutura deve adicionar outbox/fila durável no PostgreSQL e um worker
separado, conforme `docs/next-spec-reliable-message-queue.md`. Redis/BullMQ ou
fila gerenciada fica como evolução orientada por métricas, não como dependência
prematura.

## Correções operacionais locais — 2026-09-19

A Agenda agora usa offset explícito `-03:00` ao receber horário brasileiro e
converte os eventos para São Paulo na grade. Edição/remarcação de consultas
futuras, pertencentes ao profissional e ainda não iniciadas passou a ser uma
operação server-side real. Ela mantém o lançamento financeiro previsto alinhado,
registra a mudança no ledger e tenta atualizar o mesmo evento no Google Agenda.
Existe reconciliação manual de consultas futuras ainda não sincronizadas; conectar
Google Agenda exige consentimento separado do login Google. WhatsApp novo na
remarcação não é automático: o profissional recebe orientação para avisar o paciente.

CPF cadastrado no registro passa a ser persistido na conta, com índice único no
PostgreSQL. A aba Conta salva nome, CPF, especialidade e conselho de forma real;
alterar e-mail exige verificação futura. No wizard do paciente, endereço e contato
de emergência opcionais passam a ser campos persistidos, com CEP/telefone e CPF
validados no servidor. O link do e-mail de recuperação retoma o passo do código.

Estas mudanças ainda não foram publicadas na VPS. A migration de perfil é
obrigatória. Uma chave `SENSITIVE_DATA_ENCRYPTION_KEY` inválida continua impedindo
salvar/ler conteúdo clínico; a mensagem ao usuário agora omite detalhes internos.
A chave original não deve ser trocada se já houver dados cifrados. Consultas
antigas com horário incorreto precisam de revisão individual, não backfill cego.
O timeout de chunk observado no navegador ainda requer logs/rede da produção.

## Núcleo operacional persistente — 2026-09-18

O aplicativo possui autenticação por e-mail/senha e Google, confirmação de conta,
recuperação de senha por código numérico de uso único, pacientes, agenda,
início/finalização de sessão, Anamnese,
evolução/SOAP e financeiro básico persistidos. Registros clínicos são cifrados na
aplicação com AES-256-GCM antes do PostgreSQL; a chave vem exclusivamente do
ambiente e não pode ser perdida nem versionada.

O OAuth Google permanece integrado à sessão HttpOnly já existente, sem introduzir
um segundo modelo de sessão. A conexão opcional do Google Agenda usa consentimento
separado e refresh token cifrado. O provedor de e-mail é uma fronteira configurável
por ambiente (`resend` ou `sendgrid`) e os templates vivem no código. Códigos de
recuperação duram 15 minutos, admitem 5 tentativas, ficam apenas como hash no banco
e encerram as sessões existentes quando a senha é alterada.

Ainda fora do núcleo real: documentos/uploads, assinatura, recibo PDF, edição e
arquivamento de paciente, cancelamento de consulta e horário fixo configurável e
hardening clínico de versionamento/auditoria/retenção. Esses limites não devem
reportar sucesso falso.

## Resumo Executivo
O produto faz sentido como um SaaS nichado para terapeutas e psicologos autonomos, com foco em operacao diaria de um profissional individual. Pelo prototipo, o nucleo do sistema e:
- `pacientes`
- `agenda`
- `prontuario/evolucao`
- `financeiro`
- `documentos`

O diferencial desejado e conveniencia operacional, com `WhatsApp transacional` no MVP e `IA assistiva` entrando depois.

## Estado técnico consolidado — 2026-08-31

### Ledger financeiro persistente — 2026-09-14

- `FinanceEntry` e `FinanceEntryEvent` são a fonte canônica de receitas e
  despesas, com valores em centavos, status rastreáveis e histórico de mudanças.
- Consultas criam receita prevista atomicamente; o índice único por
  `appointmentId` impede duplicação do lançamento canônico.
- Lançamentos manuais, correções, efetivação e cancelamento usam Server Actions,
  services com autorização por proprietário e transações Prisma.
- Dashboard, Financeiro, Previsibilidade e perfil do paciente foram conectados ao
  mesmo ledger. Projeções derivadas em memória deixaram de ser a fonte de produção.
- A migration inclui backfill não destrutivo das consultas elegíveis existentes.
- Recibo PDF, Stripe, conciliação, pagamento parcial e planos recorrentes não são
  alegados como disponíveis nesta entrega.

### Gate definitivo da reconstrução — 2026-09-03

- Os validadores Zod transitórios estão conectados às telas clínicas e de
  Configurações; entradas inválidas são barradas antes de qualquer aviso de
  serviço indisponível.
- Dashboard, Financeiro e Previsibilidade compartilham cálculos derivados de
  consultas e perfis financeiros reais. Não existe lançamento financeiro
  persistente nesta etapa.
- A Agenda foi validada em navegador com criação real sem WhatsApp, seleção de
  término posterior ao início e persistência após recarga.
- Gate técnico: lint e typecheck aprovados, 49 arquivos/147 testes Vitest,
  build de 22 rotas e 11/11 cenários Playwright desktop/mobile.

A reconstrução visual da feature 003 foi aceita com 384/384 linhas decididas.
O frontend preserva operações sem service como transitórias ou indisponíveis e
não simula persistência. A camada de domínio iniciou a próxima fase com
`createPatientWizard`, que valida o payload completo e grava paciente + perfil
financeiro na mesma transação Prisma.

O baseline de qualidade atual é: Next 15.5.21, PostgreSQL/Prisma, sessão
database-backed, audit de produção zerado, Playwright em
desktop/mobile e build de 22 rotas. Persistência clínica/documental continua
proibida até a próxima spec definir autorização, versionamento, retenção,
auditoria e estratégia real de criptografia/chaves.

### Identidade pública e refinamento do onboarding — 2026-09-01

- O nome público oficial passou a ser `clinica-full` e a URL canônica é
  `https://clinica-full.gfig.space`; metadata, landing, autenticação, navegação,
  termos, privacidade, testes e documentação foram reconciliados.
- A identidade pública usa constantes compartilhadas. Identificadores técnicos
  de banco/volume já existentes não foram renomeados para não romper dados de
  ambientes instalados.
- O balão do onboarding mede sua largura real e calcula a seta a partir do centro
  do alvo destacado, limitando-a às bordas seguras do cartão.
- Cartão, conteúdo, `clip-path` e contorno do spotlight agora transitam entre os
  passos com suporte a `prefers-reduced-motion`.
- `Especialidade` é opcional em Configurações; CPF continua sendo a precondição
  obrigatória do passo correspondente.
- Validação: lint e typecheck aprovados; 33 arquivos/96 testes Vitest aprovados;
  jornada Playwright completa aprovada em desktop `1440x900` e mobile `390x844`.

### Encerramento da reconstrução e contrato financeiro — 2026-09-01

- A feature 003 foi encerrada com 130/130 tarefas e 384/384 linhas decididas.
- O pós-cadastro abre o agendamento associado, horários finais inválidos ficam
  indisponíveis e ausência de WhatsApp não bloqueia a consulta.
- Calendário, dashboard e finanças usam modelos puros testáveis; cash flow e
  previsibilidade compartilham o mesmo recorte de totais.
- Naquele checkpoint, o financeiro ainda era derivado de consulta + perfil;
  esse limite foi substituído pelo ledger persistente em 2026-09-14.
- O contrato futuro foi congelado: a receita nasce `prevista`, pode ser
  efetivada/cancelada/corrigida e só a efetivada entra no saldo realizado.

Conclusao objetiva:
- o MVP deve nascer como `plataforma web confiavel para autonomos individuais`
- o WhatsApp deve entrar no MVP apenas para `mensagens automaticas e confirmacoes simples`
- IA para cadastro, audio, transcricao e automacoes mais livres deve entrar em `fase posterior`
- o produto deve manter espaco para `conta do paciente` em fase futura

## Leitura dos Requisitos
Os requisitos recebidos misturam tres camadas diferentes:

1. `Core operacional`: pacientes, agenda, prontuario, financeiro.
2. `Infra/compliance`: login, reset de senha, termos, seguranca, logs.
3. `Ambicao futura`: 2FA forte para todos, IA por audio, agentes, E2EE real, DSM completo e assinatura mais avancada.

Se tudo entrar de uma vez, o projeto vira grande demais para um time part-time. O melhor caminho e separar claramente:
- o que precisa existir para vender
- o que precisa existir para operar com seguranca
- o que pode entrar depois como diferencial

## Recomendacao de Escopo
### MVP 1
Entregar o minimo vendavel para uso real:
- autenticacao inicial com `Google Provider` via `Auth.js / NextAuth`
- opcao de expandir para `e-mail/senha` depois, se o fluxo exigir
- aceite de termos e politica no primeiro acesso
- cadastro de pacientes
- agenda com criar, editar e remarcar consulta
- financeiro inicial do paciente como pre-condicao para agendamento operacional
- evolucao/prontuario simples por sessao
- financeiro basico com status pago e pendente
- geracao de recibo em PDF pelo proprio sistema
- cobranca online opcional para sessao/recibo
- upload de documentos
- assinatura simples no MVP
- dashboard simples
- envio de notificacoes por WhatsApp e e-mail

### Fase 1.5
Entrar em producao com mais seguranca operacional:
- logs de acoes sensiveis
- exportacao de dados
- politica de exclusao e retencao
- templates aprovados do WhatsApp

### Fase 2
Adicionar IA com retorno real de produtividade:
- transcricao de audio para anamnese e evolucao
- preenchimento assistido de cadastro
- extracao de campos financeiros com confirmacao humana
- resumo assistido de sessao
- preparacao de base para `conta do paciente`

### Fase 3
Automacoes conversacionais mais avancadas:
- marcacao e remarcacao guiadas por conversa
- operacao via audio com confirmacao
- follow-up inteligente
- agentes e workflows mais complexos
- `portal do paciente` com login proprio
- visualizacao de historico e solicitacao de agendamento em horarios liberados
- fluxo de solicitacao sujeito a confirmacao do terapeuta

## Priorizacao Real
### Alta
- `agenda`
- `cadastro de pacientes`
- `evolucao/prontuario simples`
- `controle financeiro com registro e cobranca online`
- `WhatsApp transacional`

### Media
- `documentos`
- `dashboard`
- `recibos`
- `termos e LGPD`

### Baixa no MVP
- `2FA obrigatorio para todos`
- `cadastro por audio`
- `orquestracao com agentes`
- `criptografia ponta a ponta real`
- `DSM completo`
- `integracao com assinatura avancada de mercado`

## Stack Recomendada
### Recomendacao principal
Usar `Next.js` como `modular monolith`, hospedado na `Vercel`.

Essa escolha combina melhor com:
- time pequeno
- trabalho em horario livre
- necessidade de deploy simples
- vontade de reduzir carga operacional
- maior familiaridade com JavaScript/TypeScript

### Arquitetura sugerida
- `apps/web`: aplicacao `Next.js` para frontend, rotas server-side, actions e APIs
- raiz do repositorio: documentacao, Spec Kit, regras/skills de IA e referencias do prototipo
- estrutura preparada para monorepo futuro com novos apps, como API/bot em Python em outro pacote
- `shadcn/ui` para componentes
- `react-hook-form` + `zod` para formularios e validacao
- `zustand` para estado global leve
- `Auth.js / NextAuth`
- `Prisma ORM`
- `PostgreSQL` local via `docker compose`
- `Postgres` gerenciado em producao
- `Storage` gerenciado para documentos
- `Resend` para e-mails transacionais
- `Stripe` para cobranca online quando aplicavel
- `Twilio WhatsApp` no MVP
- `Vercel Cron` para jobs diarios simples

```mermaid
flowchart TD
    therapist[Terapeuta] --> webApp[Next.jsApp]
    webApp --> authLayer[AuthLayer]
    webApp --> db[(Postgres)]
    webApp --> storage[DocumentStorage]
    webApp --> email[Resend]
    webApp --> billing[Stripe]
    webApp --> whatsapp[Twilio]
    cron[VercelCron] --> webApp
    whatsapp --> webhook[WebhookHandler]
    webhook --> db
```

## Opcoes de Stack
### Opcao escolhida
- `Next.js` + `Vercel`
- `shadcn/ui`
- `react-hook-form` + `zod`
- `zustand`
- `Auth.js / NextAuth`
- `Google Provider` para login social
- `database sessions` com cookie `HttpOnly`
- `Prisma` + `PostgreSQL`
- `docker compose` local para o banco
- `Postgres` gerenciado em producao
- `Resend`
- `Stripe`
- `Twilio WhatsApp`

Pontos fortes:
- stack unificada em TypeScript
- dominio do produto fica todo no `PostgreSQL`
- menor lock-in de auth do que uma solucao totalmente gerenciada
- frontend e backend ficam no mesmo projeto
- caminho limpo para extrair IA em Python depois

### Estrutura atual do repositorio
- `apps/web` contem o projeto Next.js production-ready: landing publica, auth real por e-mail/senha, cadastro, dashboard privado, pacientes, financeiro inicial do paciente, agenda, tentativa de confirmacao WhatsApp, componentes shadcn-style, SEO, testes, Prisma e configs do app web.
- `docs`, `specs`, `.specify`, `.agents`, `.cursor` e `references` permanecem na raiz para documentacao, Spec Kit, workflow de IA e material Lovable.
- `docs/prisma-development-guide.md` e o guia operacional curto para rodar Prisma, migrations e PostgreSQL local durante o desenvolvimento.
- A raiz nao deve acumular codigo de produto quando novos apps surgirem; novos servicos devem entrar em `apps/<nome>` ou estrutura equivalente.

### Baseline atual do produto e UX
- O submodulo Lovable foi atualizado em 2026-08-27 para o commit
  `226e5ab6811c5dce717fa12b404370b4fbb2663e`.
- Esse commit e a baseline congelada da proxima spec de reconstrucao do frontend.
- O inventario de rotas, fluxos, campos, estados e funcionalidades esta em
  `docs/prototype-feature-inventory.md`.
- O prompt pronto para a proxima `/speckit.specify` esta em
  `docs/next-spec-prototype-front-reconstruction.md`.
- A proxima entrega deve reproduzir a experiencia visual e funcional do prototipo
  em desktop e mobile, conectando services reais progressivamente.
- Funcionalidade ainda sem backend deve informar indisponibilidade de forma clara;
  nao deve simular sucesso ou persistencia local.

### Checkpoint da reconstrucao frontend (feature 003)
- A rodada final de aceite visual de 2026-08-31 confirmou Dashboard, perfil do
  paciente, Financeiro, Previsibilidade e Configurações. A lista de pacientes
  passou a crescer conforme os registros, e a Agenda usa dropdowns com largura
  integral e seletores controlados de horário brasileiro em 24 horas.
- O fechamento formal foi reconciliado: 384 de 384 linhas estão decididas e
  130 de 130 tarefas estão concluídas.
- A lista e o perfil de pacientes ganharam seis testes de componente para filtros,
  estados vazios, abas/URL, dados legados e fronteiras de capacidade. A criação
  permanece realmente persistida; edição, arquivamento/restauração e contato
  manual continuam indisponíveis até seus próprios services serem especificados.
- A fundacao e a User Story 1 foram corrigidas e revalidadas em 2026-08-27,
  cobrindo T001-T043.
- O shell usa o rail compacto do prototipo e um Sheet shadcn sobreposto em desktop
  e mobile; nao existe mais sidebar larga/retratil ocupando o layout.
- O onboarding possui 16 passos declarativos em constantes, aceita as chaves
  legadas e grava a URL canônica `?tourStep=<passo>`, mede alvos reais por id,
  recorta o overlay com `clip-path`, deixa o alvo clicável e posiciona o balão
  conforme o espaço.
- A implementação do tour usa uma store Zustand vanilla por Provider, Context
  apenas para composição, hooks para URL/DOM/preferências e utilitários puros de
  geometria. Não há barramento global de eventos nem leitura de browser globals
  durante render server-side.
- Os passos de perfil abrem o menu real, navegam para
  `/configuracoes?onboarding=10` e continuam no ponto correto. Saves de
  Configuracoes validam CPF, telefone e CEP, mas informam explicitamente que o
  service ainda nao existe e nao simulam persistencia.
- E-mail/senha, sessao e logout continuam reais. Google e recuperacao de senha
  permanecem visiveis, mas abrem aviso contextual e nao simulam sucesso.
- O cadastro valida CPF com digitos verificadores e aceite LGPD no cliente e no
  servidor; CPF e aceite ainda nao foram adicionados ao modelo `User`, conforme a
  matriz de persistencia da feature.
- Preferencias de UI usam `UserUiPreference` no PostgreSQL. O shell projeta somente
  notificacoes e indicadores derivados de tentativas reais pertencentes ao usuario.
- A navegacao do onboarding pode atravessar Dashboard e Configuracoes porque os
  alvos minimos dessas rotas existem; isso nao equivale a aceitar os gates
  completos de Dashboard, Financeiro, Agenda ou Configuracoes.
- O atalho/indicador de WhatsApp foi removido do shell por direcao explicita do
  produto; WhatsApp continua apenas como integracao transacional de dominio.
- Playwright usa artefatos em `output/playwright` na raiz para evitar que o watcher
  do Next.js recompile traces e videos gerados dentro de `apps/web`.
- A proxima entrega incremental e o dominio Pacientes, mantendo lista, wizard e
  perfil em componentes pequenos, schemas Zod compartilhados e services reais.

### Padrao de arquitetura do app web
- `src/app/(public)` para paginas publicas.
- `src/app/(private)` para paginas autenticadas.
- `src/middleware.ts` para verificar cookie de sessao e redirecionar usuario sem login.
- `src/actions` para server actions que fazem mutacoes, setam cookies, redirecionam e chamam services.
- `src/services` para funcoes de dominio/API.
- `src/lib/api` para wrapper tipado de `fetch` server-side, com suporte a `next: { tags }`.
- `src/lib/errors` para erros estruturados e mensagens de usuario.
- `src/types` para DTOs e tipos reutilizaveis.
- `src/utils/validators` para validadores Zod e resolvers de formulario, um arquivo por fluxo.
- `prisma/schema.prisma` para modelo de dados com PostgreSQL.

Diretriz: usar server-side por padrao. React Query/SWR so entram quando houver
necessidade real de estado remoto client-side, polling, cache no navegador ou
experiencia interativa que nao se encaixe bem em RSC/server actions.

### Services, Prisma e Route Handlers
Para fluxos internos do proprio app, o padrao atual e manter a regra de dominio em
`src/services` e chamar Prisma diretamente nesses services quando eles rodam no
servidor. Server Actions e Server Components podem chamar esses services sem criar
um request HTTP intermediario.

Route Handlers em `src/app/api` continuam uteis, mas como fronteira HTTP real:
webhooks, integracoes externas, futuros clientes mobile/terceiros, endpoints
publicos ou casos em que a semantica de HTTP/cache seja parte do contrato. Para
um formulario interno do Next.js, criar uma rota so para o service fazer `fetch`
para ela adiciona latencia e duplicacao sem trazer isolamento relevante.

### Validadores
Formularios e rotas que validam payload devem usar arquivos em
`apps/web/src/utils/validators`. Cada fluxo deve ter seu proprio arquivo contendo:
- `schema` Zod, por exemplo `loginSchema`
- resolver pronto para `react-hook-form`, por exemplo `loginResolver`
- tipos de input derivados do schema, por exemplo `LoginInput`

O padrao atual esta aplicado em:
- `apps/web/src/utils/validators/login.ts`
- `apps/web/src/utils/validators/register.ts`
- `apps/web/src/utils/validators/patient.ts`
- `apps/web/src/utils/validators/patient-financial-profile.ts`
- `apps/web/src/utils/validators/appointment.ts`

### Padrao de frontend e funcoes reutilizaveis
- Paginas devem compor e orquestrar a experiencia, sem concentrar todo o estado,
  constantes, regras e JSX do fluxo.
- Componentes devem ser separados por dominio/responsabilidade.
- Hooks devem encapsular estado e comportamento interativo complexo ou reutilizavel,
  sem transformar logica trivial em abstracao desnecessaria.
- Listas de opcoes, labels, metadados e configuracoes fixas devem ficar em
  `constants.ts` proximos ao dominio.
- `formatters`, `validators` e `masks` devem viver em pastas separadas e
  reutilizaveis.
- Formatadores, mascaras, normalizadores e calculos devem ser funcoes puras,
  deterministicas e imutaveis; efeitos colaterais ficam em actions, services,
  adapters e hooks de integracao.
- Schemas Zod sao a fonte unica de validacao no cliente e servidor, com tipos
  derivados e resolvers exportados quando aplicavel.
- CPF deve validar digitos verificadores; CNPJ, telefone e CEP devem ter mascaras e
  validacoes reais conforme o campo.
- Datas devem ser exibidas/editadas em `dd/mm/aaaa`, horarios em 24 horas e moeda
  em `pt-BR`/BRL. Formato canonico de persistencia deve ser convertido
  explicitamente e testado.
- Nao copiar do prototipo sua store monolitica, mocks, persistencia em
  `localStorage`, constantes no meio de paginas ou utils espalhadas.

Riscos:
- auth exige mais implementacao e mais cuidado do que `Clerk`
- sessoes no banco adicionam consultas ao `Postgres`
- o time precisa acertar bem o desenho inicial de auth e dominio

### Recomendacao objetiva
Para esse contexto, eu seguiria com:

`Next.js + Vercel + Auth.js + Prisma + PostgreSQL + Stripe + Twilio`

Se depois o produto provar tracao, voces podem extrair IA, filas e servicos especificos sem mudar a base principal do app.

## Auth.js e sessoes
### Decisao
Foi decidido usar `Auth.js / NextAuth` com:
- login Google via `Google Provider`
- possibilidade de outros providers no futuro
- `database sessions`
- cookie `HttpOnly`
- evitar `JWT stateless` como sessao principal

### Motivo
- maior controle sobre revogacao de sessoes
- melhor encaixe para dados sensiveis
- menor lock-in
- fica mais coerente com a estrategia de manter o dominio no `PostgreSQL`

## O que eu nao recomendo agora
- `Vite + Fastify + Python` no MVP
- separar backend Node e backend Python desde o dia 1
- usar `Agno` agora
- microservicos cedo demais
- estruturar o produto em torno de agentes antes de validar a operacao central

Motivos:
- mais deploys
- mais observabilidade
- mais contratos entre servicos
- mais tempo perdido com infraestrutura

## WhatsApp no MVP
Use o WhatsApp como canal transacional e nao como interface principal do sistema.

### Fluxos recomendados
- enviar mensagem assim que a consulta for marcada
- enviar lembrete no dia anterior
- enviar reengajamento apos 60 dias sem consulta
- registrar resposta do paciente como `sim`, `nao` ou `sem resposta`

### Implementacao simples
- ao agendar: disparar mensagem imediatamente
- job diario: buscar consultas de amanha
- job diario: buscar pacientes com 60 dias de inatividade
- webhook: receber resposta `sim/nao` e atualizar status

### Provider
Para simplicidade de MVP:
- comecar com `Twilio WhatsApp`
- reavaliar provider depois, se fizer sentido reduzir custo ou ganhar flexibilidade

Observacoes:
- precisa de `opt-in` claro
- precisa de `templates aprovados`
- o fluxo deve respeitar janelas e regras do provider

## IA: viabilidade e ordem correta
### O que e viavel em seguida
- transcrever audio do profissional
- sugerir evolucao estruturada
- extrair campos de cadastro com confirmacao
- resumir sessoes

### O que deve ficar para depois
- paciente fazendo cadastro inteiro por WhatsApp
- financeiro inteiro via conversa livre
- automacoes autônomas sem confirmacao humana
- agentes multiplos como eixo do produto

### Recomendacao tecnica para IA
Na fase 2, criar um servico separado em `Python/FastAPI` para IA quando houver necessidade real.

Stack de IA mais sensata para essa fase:
- `FastAPI`
- possivelmente `Docker`
- possivelmente `Redis/queue` se os fluxos ficarem assincronos
- speech-to-text via API
- confirmacao humana antes de persistir dados sensiveis

So faz sentido ativar esse servico quando:
- houver pipelines mais pesados
- modelos locais forem realmente necessarios
- surgirem varios fluxos complexos de IA
- o processamento assincrono justificar separar responsabilidades

## Recibos e Stripe
Sua intuicao esta correta: `Stripe receipt` sozinho nao resolve o problema de `recibo de saude` no Brasil.

### Recomendacao
- gerar `PDF proprio do sistema`
- incluir dados do profissional, paciente, valor, servico, data e identificadores exigidos
- preencher o recibo com dados do pagamento realizado dentro do proprio app
- usar `Stripe` apenas para cobranca online, checkout e conciliacao de pagamento quando fizer sentido

### Por que nao acoplar o MVP a Stripe
- o financeiro precisa registrar `PIX`, `dinheiro`, `cartao` e `convenio`
- o recibo precisa existir mesmo sem pagamento online
- convenios e contadores podem exigir campos proprios

## Assinatura no MVP
Como assinatura foi confirmada desde o inicio, a recomendacao e separar `assinatura simples` de `assinatura com validade juridica/avancada`.

### Recomendacao para MVP
- assinatura simples embutida no fluxo web
- capturar nome, timestamp, IP, sessao e aceite
- coletar assinatura em `modal` dentro do proprio app
- incorporar essa assinatura desenhada no PDF gerado
- tratar isso como `assinatura eletronica simples com evidencias`, nao como assinatura avancada por padrao

### Opcao tecnica mais simples
- formulario de aceite + evidencias de auditoria
- desenho da assinatura com `react-konva`
- geracao e edicao do documento com `react-pdf`
- composicao final do PDF com a assinatura capturada no canvas
- registrar metadata minima: `IP`, `session_id`, `user-agent`, `timestamp`, `document_version`

### O que eu deixaria para depois
- `DocuSign`
- `gov.br`
- integracao com certificado mais forte

Essas opcoes podem ser validas depois, mas aumentam custo, compliance e integracao logo no inicio.

## Seguranca e Compliance
### Minimo aceitavel no MVP
- criptografia em transito e em repouso
- controle de acesso por usuario
- aceite de termos com timestamp
- trilha basica de auditoria
- exportacao e correcao de dados
- politica de exclusao e retencao

### Ponto importante
O requisito de `criptografia de ponta a ponta nas notas clinicas` deve ser reformulado para o MVP.

No curto prazo, o mais realista e:
- seguranca forte
- controle de acesso
- logs de acesso
- auditoria

`E2EE real` conflita com busca, sincronizacao, backoffice e IA server-side.

### LGPD
Vocês devem registrar logo cedo:
- base legal do tratamento
- aceite de termos
- consentimento para WhatsApp
- logs de acesso a dados sensiveis
- processo de exclusao/exportacao

## Decisoes ja fechadas
- o MVP e para `profissional autonomo individual`
- existe `um unico papel` no MVP: o proprio profissional
- cada paciente sera atendido pelo `mesmo profissional`
- o financeiro inclui `registro interno e cobranca online`
- a confirmacao no WhatsApp sera apenas por `sim/nao`
- o MVP tera `assinatura simples` desde o inicio
- a assinatura sera feita em `modal` no app com `react-konva` + `react-pdf`
- a assinatura simples registrara `IP` e `sessao` como evidencias minimas
- o recibo sera um `PDF interno` preenchido com dados do pagamento do proprio sistema
- `DSM/CID` no MVP sera apenas `campo manual de input`
- no futuro existira tambem uma `conta de paciente`
- o app sera feito `100% em Next.js` no MVP, frontend e backend
- a UI usara `shadcn/ui`
- formularios usarao `react-hook-form` + `zod`
- estado global usara `zustand`
- auth usara `Auth.js / NextAuth`
- login Google sera feito via `Google Provider`
- a sessao sera `database-backed` com cookie `HttpOnly`
- o primeiro corte de auth tende a começar com `login Google`
- `Prisma` sera o ORM oficial
- o banco local rodara em `docker compose`
- producao usara `Postgres` gerenciado
- `Twilio` entra ja no MVP para confirmacoes e lembretes

## Dúvidas criticas que ainda faltam
1. O recibo precisa seguir algum modelo de contador ou de convenio?
2. O prontuario precisa de `versionamento` e `auditoria detalhada` desde o inicio?
3. Documentos assinados exigem apenas `aceite simples` ou assinatura com requisito juridico mais forte?
4. O modelo de negocio sera mensal por profissional, por plano ou por volume?
5. A cobranca online vai usar link individual por sessao, checkout manual ou assinatura recorrente?
6. Em que fase entra a `conta do paciente`?
7. Quando o portal do paciente entrar, ele podera ver `historico completo`, `documentos` e `mensagens`, ou apenas `agenda`?
8. O reset por e-mail sera implementado ja no primeiro corte do MVP ou primeiro apenas login Google?

## Observacoes importantes de dominio
### DSM
`DSM-5` nao deve ser assumido como integracao livre. Embora ele seja um guia clinico conhecido, o conteudo publicado pertence a `American Psychiatric Association` e e protegido por copyright/licenciamento.

Na pratica, isso significa:
- nao e seguro assumir que voces podem embutir tabelas, criterios e textos completos no sistema sem permissao
- se a ideia for apenas registrar manualmente um codigo ou referencia interna, o risco e menor
- se a ideia for oferecer busca completa, conteudo estruturado ou apoio diagnostico baseado no material oficial, pode haver necessidade de licenca

Decisao atual:
- no MVP, `DSM/CID` sera apenas um `campo de input manual`
- nao havera busca estruturada nem exibicao de criterios oficiais

### CID
`CID-11` e bem mais viavel de integrar do que DSM.

### Documentos clinicos
Upload, armazenamento seguro e assinatura simples sao viaveis no MVP. Assinatura clinica mais avancada pode entrar depois.

### Conta do paciente
Existe uma direcao futura para `portal do paciente`, mas isso fica fora do MVP inicial.

Escopo futuro esperado:
- login proprio do paciente
- pagina especifica do paciente
- visualizacao de historico permitido pelo terapeuta
- solicitacao de agendamento nos horarios disponibilizados
- necessidade de confirmacao final pelo terapeuta

## Estimativa realista de execucao
Considerando 3 socios trabalhando em horario livre, com produtividade parcial real:

### Cenario otimista
`10 a 12 semanas`

### Cenario mais realista
`12 a 16 semanas`

### Se a execucao cair para um dev principal de fato
`4 a 6 meses`

### Quebra sugerida
1. `Semanas 1-2`
   - descoberta final
   - modelagem de dados
   - auth
   - setup base
2. `Semanas 3-5`
   - pacientes
   - agenda
   - dashboard inicial
3. `Semanas 6-8`
   - evolucao
   - documentos
   - financeiro com cobranca online inicial
4. `Semanas 9-10`
   - WhatsApp transacional
   - jobs
   - webhooks
5. `Semanas 11-12+`
   - auditoria
   - polimento
   - deploy
   - validacao com usuarios reais

## Recomendacao de execucao usando Spec-Driven Development
Como voces pretendem usar `Spec Kit`, o melhor fluxo e:

1. criar uma `product spec` curta do MVP
2. quebrar em `epics`
3. quebrar cada epic em `vertical slices`
4. implementar sempre um fluxo fim-a-fim por vez

### Epics sugeridas
- `auth-e-lgpd`
- `pacientes`
- `agenda`
- `prontuario`
- `financeiro`
- `documentos`
- `assinatura`
- `notificacoes`
- `infra-e-auditoria`
- `portal-do-paciente` em fase futura

### Vertical slices ideais
- criar paciente
- cadastrar metodo/dados de pagamento do paciente
- agendar consulta
- registrar evolucao
- preencher campo manual de `DSM/CID`
- marcar sessao como paga
- cobrar sessao online
- gerar recibo
- enviar confirmacao WhatsApp
- registrar resposta do paciente

### Decisao recente sobre financeiro e planos
- O fluxo inicial de paciente/agenda deve exigir metodo/dados de pagamento do paciente antes de criar consulta.
- Os metodos iniciais de pagamento do paciente sao `PIX`, `cartao`, `dinheiro` e `convenio`; cada metodo deve exigir somente os dados necessarios para funcionar.
- O cadastro de paciente deve oferecer "Salvar e ir para o financeiro" para completar os dados financeiros do paciente recem criado.
- A implementacao atual ja entrega cadastro de paciente, pagina financeira do paciente, validacao por metodo de pagamento, bloqueio de agenda por financeiro/WhatsApp e registro de tentativa de notificacao.
- Dados de cartao devem ser apenas referencia/token seguro do provedor e metadata nao sensivel; numero bruto e CVV nao sao persistidos.
- Planos de atendimento/cobranca devem ficar dentro de `Financeiro`, como aba ou subsecao, porque sao modelos de cobranca e nao conteudo clinico.
- O modal de gerar cobranca deve escolher entre consulta avulsa, plano personalizado e planos cadastrados; se faltar dado de pagamento do paciente, deve redirecionar para a aba financeira do paciente.
- O campo `contrato terapeutico` nao pertence a anamnese; contrato/plano deve ser tratado no financeiro do paciente.
- A tela de seguranca nao precisa de gerenciamento de sessoes no MVP; o usuario pode logar em qualquer dispositivo.
- Em caso de duvida de produto/UX, o prototipo Lovable deve ser obedecido por padrao, exceto quando houver override explicito por seguranca, LGPD, acessibilidade, arquitetura production-ready ou escopo reduzido.

## Skills e referencias uteis
### Skills no Cursor
- Documentacao oficial do Cursor Skills: [cursor.com/docs/skills](https://cursor.com/docs/skills)
- Documentacao de ajuda do Cursor: [cursor.com/help/customization/skills](https://cursor.com/help/customization/skills)

### Vercel React / Next best practices
- Guia oficial da Vercel sobre skills: [vercel.com/docs/agent-resources/skills](https://vercel.com/docs/agent-resources/skills)
- Blog da Vercel sobre React best practices: [vercel.com/blog/introducing-react-best-practices](https://vercel.com/blog/introducing-react-best-practices)
- Skill de Vercel API no marketplace do Cursor: [cursor.com/marketplace/skills/vercel-api](https://cursor.com/marketplace/skills/vercel-api)

### IA em TypeScript
- Vercel AI SDK docs: [ai-sdk.dev/docs](https://ai-sdk.dev/docs)
- Getting started com Node.js: [ai-sdk.dev/docs/getting-started/nodejs](https://ai-sdk.dev/docs/getting-started/nodejs)
- Repositorio: [github.com/vercel/ai](https://github.com/vercel/ai)

### Instalacao pratica
Se quiser explorar skills publicas da Vercel, um caminho comum e:

```bash
npx skills add vercel-labs/agent-skills
```

Depois, revisar no Cursor se as skills apareceram corretamente e usar a documentacao oficial para a configuracao final do seu ambiente.

## Decisao recomendada para o MVP
Se fosse para decidir hoje, eu seguiria com:

- `Next.js`
- `Vercel`
- `shadcn/ui`
- `react-hook-form`
- `zod`
- `zustand`
- `Auth.js / NextAuth`
- `Google Provider`
- `database sessions`
- `Prisma`
- `PostgreSQL`
- `Resend`
- `Stripe`
- `Twilio WhatsApp`
- `PDF proprio para recibos`
- `assinatura simples com evidencias`
- `docker compose` local para `Postgres`
- `Postgres` gerenciado em producao
- `FastAPI` apenas na fase 2

## Proximos Passos Objetivos
### Checkpoint da reconstrução frontend — 2026-08-31
- A superfície principal do Lovable foi reconstruída em `apps/web`: shell,
  onboarding, dashboard, pacientes, agenda, financeiro, previsibilidade e
  configurações.
- Fluxos já cobertos por services existentes continuam reais: autenticação,
  preferências de UI, criação de paciente, perfil financeiro, consulta e
  tentativa de WhatsApp.
- Anamnese, evolução livre/SOAP, workspace de sessão, documentos, preview e
  assinatura foram reconstruídos como interações transitórias. A UI não grava
  conteúdo clínico ou documental em URL, cookie, localStorage ou mock store.
- O financeiro apresenta uma projeção derivada de consultas e perfis reais;
  criar ledger, recibo, cobrança, categoria ou plano permanece indisponível até
  existir modelo e service próprios.
- O gate automatizado usa 79 testes Vitest e uma suíte Playwright integral com
  17 cenários aprovados e 2 mutações reais puladas intencionalmente no projeto
  mobile, cobrindo `1440x900` e `390x844`. A matriz da feature 003 continua
  sendo a autoridade para a aceitação formal linha a linha.
- O próximo slice preparado pelo `specify-prompt-engineer` é persistência
  clínica e proteção de dados sensíveis.

1. Executar `/speckit.specify` com
   `docs/next-spec-clinical-persistence-encryption.md`.
2. Completar progressivamente os 11 testes granulares de hardening da feature
   `003` quando os respectivos módulos forem tocados.
3. Validar o slice operacional com o sandbox real do Twilio.
4. Definir o modelo jurídico/contábil de recibo, assinatura e cobrança online
   antes de habilitar essas mutações.

## Arquitetura de deploy em VPS — 2026-08-31

- O app Next.js agora gera `output: "standalone"` e possui Dockerfile
  multi-stage em `apps/web/Dockerfile`.
- `apps/web/docker-compose.prod.yml` orquestra app, migration Prisma e
  PostgreSQL. O banco não publica porta no host.
- O app publica somente `127.0.0.1:${APP_PORT}:3000`; o Caddy é a única
  entrada HTTP/HTTPS pública e encaminha o subdomínio para essa porta local.
- `apps/web/.env.vps.example` documenta porta, banco, URLs públicas, sessão e
  Twilio sem versionar segredos.
- `/api/health` oferece um healthcheck leve para Docker/Caddy.
- Docker Compose, e não PM2, é o supervisor do app containerizado por meio de
  `restart: unless-stopped`.
- O procedimento completo de DNS Vercel, clone sem o submódulo privado de referência, deploy, Caddy e
  atualização está em `docs/deploy-vps.md`.
