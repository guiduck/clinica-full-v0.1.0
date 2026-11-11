# Próxima Spec — homologação e recuperação de produção

Brief de 11/11/2026 preparado com `specify-prompt-engineer`, baseado no roadmap/handoff, overview, product spec, backlog, ADRs, guia de release, prompt Lovable e referências `references/clinica-full` de perfil do paciente, contratos e recibos. Pronto para `/speckit.specify`.

## Feature Intent

- Objetivo: homologar na VPS os fluxos locais de documentos/assinatura e assistente WhatsApp, com operação recuperável e observável.
- Ator: profissional autônomo individual, apoiado pelo operador na configuração externa.
- Valor: comprovar provedores, integridade e recuperação antes de depender do app em produção.

## Contexto atual

Editor/PDF privado, fonte cifrada, versões, recibos, assinatura simples do paciente por OTP/canvas/evidências, termos e assistente administrativo estão implementados. Banco/Redis/FFmpeg/arquivos são reais no smoke local; Twilio/OpenAI/e-mail são simulados. R2, sender/aprovações Meta, entrega de OTP e transcrição real ainda não foram homologados. Ambiente local não deve sobrescrever o `.env`/chave clínica da VPS.

## In Scope

- configurar credenciais de modo seguro e verificar sender, modelos, webhook assinado, mídia protegida e regras de entrega;
- testar telefone/e-mail controlados pelo operador: vínculo, menu, áudio autorizado, correções, cancelamento, confirmação, deduplicação e recuperação do worker;
- homologar PDF, fonte/versões, upload/download, OTP, revogação/expiração e evidências no R2;
- completar identificação jurídica e conferir domínio HTTPS, links/escopos Google/Limited Use e revogação da Agenda;
- comprovar backup/restauração conjunta de PostgreSQL, objetos R2 e chave sensível;
- definir retenção/exclusão assistencial, reconciliação de órfãos/marcas d’água e paginação conforme volume;
- avaliar assinatura profissional adequada aos documentos clínicos, distinguindo-a do aceite do paciente.

## Constraints

Um profissional por conta; autorização por proprietário; segredos/conteúdo clínico fora de logs e Redis; preservar chave de produção e históricos; validação Twilio e opt-ins obrigatórios; nunca salvar saída da IA sem confirmação vigente; não apresentar assinatura simples como ICP-Brasil ou garantia universal; não enviar mensagens de homologação a terceiros sem autorização; preservar UI/fluxos do Lovable sem copiar mock persistence.

## Integrations

Twilio/Meta, OpenAI substituível, SendGrid/Resend, R2 S3, Google OAuth/Agenda, Prisma/PostgreSQL, BullMQ/Redis, Docker/VPS/proxy e FFmpeg. Assinatura profissional certificada depende da finalidade, fornecedor e credenciais próprios.

## Acceptance Shape

- evidência por provedor distingue teste real de simulação;
- webhook repetido/reinício não duplica mutações; confirmação expirada/código antigo não grava;
- erro de transcrição permite correção humana e não gera falso sucesso;
- usuário estrangeiro, arquivo adulterado, OTP inválido, link revogado e assinatura vazia são recusados;
- original, PDF assinado e evidências são recuperáveis após restauração;
- entrega incerta tem retomada explícita, sem reenvio ambíguo;
- políticas públicas correspondem ao uso real e readiness registra bloqueios sem prometer aprovação Google/resultado jurídico.

## Out of Scope

Portal completo do paciente, multi-profissional/secretária, campanhas promocionais, IA clínica, prescrição farmacológica, biometria e sender próprio por profissional.

## Open Questions

- Quais documentos do piloto exigem assinatura profissional certificada e qual meio será adotado?
- Quais metas de restauração/perda aceitável e política de retenção o operador assumirá?
- Quais contatos controlados e áudios autorizados serão usados na homologação real?
