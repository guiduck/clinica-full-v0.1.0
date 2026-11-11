# Próxima Spec — versões, assinatura simples e retenção de documentos

> Atualização de 11/11/2026: versionamento, assinatura simples do paciente adulto, evidências, arquivamento e recibos foram implementados conforme `docs/release-documents-whatsapp.md`. Este brief é histórico. Homologação, recuperação, retenção/exclusão e assinatura profissional apropriada seguem em `docs/next-spec-production-homologation.md`.

Crie uma especificação para completar o ciclo de documentos do paciente na Clínica Full.

Brief revisado em 06/11/2026 com base no roadmap, handoff, product spec, ADR inicial e referências Lovable. A revisão recente de mensageria preservou R2/PDF; a ativação Twilio continua sendo uma dependência operacional separada, sem ampliar o escopo documental.

## Feature Intent

- Ator: profissional autônomo individual autenticado.
- Objetivo: revisar documentos já gerados, preservar versões e aplicar assinatura simples com evidências, usando o repositório R2 privado já integrado.
- Valor: manter histórico confiável e permitir emissão de documentos e recibos sem refazer o conteúdo.

## Contexto atual

Há seis modelos editáveis, geração server-side de PDF com marca d’água, uploads PDF/PNG/JPG, lista por paciente e downloads autorizados com validade curta. PostgreSQL armazena os metadados e R2 os arquivos. PDFs salvos são imutáveis; não há texto-fonte persistido, assinatura aplicada ou política de limpeza. A captura de assinatura da interface é somente transitória.

## In Scope

- persistir texto-fonte protegido e criar novas versões sem sobrescrever o histórico;
- abrir documento existente no editor e distinguir rascunho, emitido e assinado;
- assinatura simples com consentimento explícito, sessão, data/hora, IP, hash do documento e vínculo com a versão assinada;
- gerar recibos com os dados reais de pagamentos efetivados;
- definir retenção, arquivamento e exclusão autorizada, incluindo objetos antigos de marca d’água;
- auditar downloads, emissão e mudanças sem gravar conteúdo sensível em logs;
- paginação de documentos e reconciliação entre metadados PostgreSQL e objetos R2;
- oferecer identificação visual e estados alinhados ao protótipo Lovable.

## Constraints

- manter um profissional por conta e autorizar toda operação pelo proprietário;
- não transformar assinatura simples em promessa de assinatura avançada;
- manter o bucket privado e evitar chaves com nomes/CPFs;
- preservar PDFs históricos quando o profissional trocar a marca d’água;
- manter fontes/documentos clínicos fora de cache do service worker;
- não apagar objetos órfãos ou versões por idade sem uma política explícita de retenção;
- revalidar a finalidade profissional dos modelos de documentos antes de emissão.

## Integrations

- PostgreSQL/Prisma, R2 S3, sessão HttpOnly, gerador PDF server-side;
- BullMQ/Redis apenas para tarefas de reconciliação/geração que precisarem sair do request;
- protótipo e referências sob `references/` para editor e modal de assinatura.

## Acceptance Shape

- editar um documento emitido cria nova versão, preservando PDF e hash anteriores;
- assinatura referencia exatamente os bytes/versão aprovados;
- usuário estrangeiro não lê versões, assinaturas nem URLs assinadas;
- recibo não aceita pagamento inexistente ou ainda previsto;
- reconciliação detecta inconsistências sem apagar arquivos de outro projeto no bucket `clients`;
- testes cobrem isolamento, falhas parciais, retenção, integridade e recuperação.

## Out of Scope

- assinatura avançada por fornecedor externo, portal do paciente e conta multi-profissional;
- OCR, IA, extração de conteúdo e envio público de documentos;
- alteração de templates WhatsApp ou Web Push.

## Open Questions

- Quem assina primeiro: somente o profissional ou também o paciente por link autenticado?
- Qual política aprovada de retenção, revogação de acesso e exclusão deve orientar o produto?
- O primeiro slice inclui recibos ou prioriza versionamento e assinatura de documentos clínicos?
