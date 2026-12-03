# Transcrições e sínteses de acompanhamento

Guia operacional e de arquitetura da implementação de 02/12/2026. Atende profissionais autônomos; a IA organiza fontes para revisão humana. Não realiza diagnóstico nem substitui avaliação, responsabilidade ou registro do profissional.

## Onde usar

No perfil do paciente, a aba **Transcrições e IA** reúne sessões, fontes, pedidos de áudio, rascunhos e versões revisadas. A aba Geral apresenta a síntese de acompanhamento revisada mais recente, com aviso quando as fontes mudaram. A Agenda oferece **Transcrição e resumo** tanto nos detalhes quanto durante o atendimento; o link abre outra guia para preservar as anotações da sessão.

O cronômetro não grava áudio, não captura o microfone nem acompanha a chamada do Meet. É possível finalizar a sessão sem transcrição ou IA. Com conteúdo profissional preenchido, a ação indica **Salvar evolução e finalizar**; sem conteúdo, apenas finaliza. Humor começa como **Não informado**; uma pontuação só é registrada quando selecionada explicitamente.

## Google Meet e alternativa para conta gratuita

A transcrição nativa do Google Meet depende de uma edição elegível, dos controles de organização e da ativação da funcionalidade na reunião. Português consta entre os idiomas aceitos. Não se deve prometer esse recurso para toda conta Google gratuita. As instruções e a lista atual de edições estão na [Ajuda oficial do Google Meet](https://support.google.com/meet/answer/12849897?hl=pt-BR).

A API do Meet permite consultar artefatos e entradas de transcrição já gerados, com acesso autorizado. Isso é diferente de sincronizar eventos da Agenda e não cria uma transcrição retroativamente para uma reunião que não a produziu. Consulte [Meet: trabalhar com artefatos](https://developers.google.com/workspace/meet/api/guides/artifacts).

**Esta versão não importa automaticamente do Meet, não inicia gravações e não amplia os escopos OAuth do Google.** Login e Google Agenda mantêm seu fluxo existente. Não há nova chave, callback ou autorização Google a preencher para utilizar a alternativa manual.

Para uma conta sem transcrição nativa:

1. Registre as autorizações aplicáveis antes de gravar, guardar ou enviar conteúdo. Combine isso com a pessoa atendida; os controles do app não substituem essa conversa ou a avaliação do profissional.
2. Use uma gravação externa autorizada ou uma transcrição já obtida por ferramenta de sua escolha. O OBS Studio é uma opção gratuita para gravação local; configure as fontes de áudio e teste se os participantes necessários estão audíveis antes do atendimento. O app não instala nem controla o OBS. Veja o [guia oficial de início do OBS](https://obsproject.com/kb/quick-start-guide).
3. Se houver vídeo na gravação, exporte uma faixa somente de áudio em um formato aceito antes de enviar. Não encaminhe a gravação a serviços públicos ou compartilhamentos abertos para fazer essa conversão.
4. No app, escolha a sessão correta e use o envio de áudio autorizado ou cole/importe o texto produzido externamente. Anotações manuais também continuam disponíveis.

## Permissões separadas por paciente

Há duas permissões específicas, versionadas: guardar as fontes/transcrições do atendimento e processá-las com IA externa. A permissão de WhatsApp ou e-mail não autoriza esse uso. A IA exige a permissão de armazenamento e uma confirmação explícita em cada pedido de geração ou envio de áudio.

O profissional registra no app a finalidade e a existência das autorizações pertinentes. Isso não é uma assinatura eletrônica do paciente nem um parecer de conformidade. O tratamento de dados de saúde e a adequação à área de atuação exigem avaliação própria. A [cartilha do CFP sobre IA na Psicologia](https://site.cfp.org.br/wp-content/uploads/2025/12/Cartilha_IA_A5-1.pdf) é referência para a análise crítica da ferramenta por psicólogas e psicólogos; não equivale a aprovação deste produto.

Revogar permissões cancela pedidos e rascunhos pendentes e invalida resultados de áudio ligados à autorização anterior. Uma chamada já iniciada no provedor pode ter consumido créditos; revogar ou cancelar não desfaz esse processamento. Revogação não apaga automaticamente transcrições salvas nem sínteses já revisadas: exclusão de transcrições tem controle próprio.

## Importar e guardar texto

Escolha a sessão e a origem: texto digitado/colado, Google Meet copiado/exportado, arquivo ou áudio transcrito. São aceitos **TXT, VTT e SRT**. A importação carrega o conteúdo no editor; revisar e clicar em **Salvar transcrição** são etapas explícitas.

Cada texto aceita até **200.000 caracteres**. O app não transforma DOCX/PDF em texto nesta importação. Identificações de falante, pontuação e trechos ambíguos precisam ser conferidos pelo profissional; uma transcrição não comprova por si só quem falou cada trecho ou que uma afirmação seja verdadeira.

Salvar cria uma versão nova cifrada e preserva a anterior. O editor usa a versão esperada para impedir sobrescrita silenciosa por outra aba. Se houver uma versão mais recente, o texto local é preservado e a interface pede recarregamento; copiar o rascunho antes de descartar continua sendo uma opção do usuário.

O controle de exclusão remove os textos de todas as versões de transcrição daquela sessão. Referências/hash e histórico de sínteses podem permanecer; as fontes removidas não voltam a ser apresentadas como disponíveis. Resumos dependentes podem ficar desatualizados.

## Transcrever áudio já gravado

| Limite | Comportamento |
| --- | --- |
| Arquivo | Até 25 MB, não vazio |
| Duração | Até 90 minutos |
| Formatos | MP3, M4A, WAV, OGG, WebM ou FLAC |
| Conteúdo | Uma faixa de áudio, sem vídeo |
| Processamento | FFprobe verifica a mídia; FFmpeg prepara o áudio completo |
| Excesso/erro | Pedido rejeitado ou marcado com falha; não há corte automático para caber |

Depois de selecionar o arquivo, confirme o envio à OpenAI. O pedido fica na fila durável e o resultado aparece no histórico da sessão. Use **Atualizar registros** quando necessário. Quando estiver pronto, **Carregar resultado no editor** apenas traz o texto para revisão: não o salva como transcrição, não cria evolução e não aprova síntese. Revise e salve a fonte separadamente.

O áudio temporário é cifrado antes de ir ao armazenamento privado. O worker decifra para processar e envia o áudio autorizado ao provedor. Durante a conversão existem arquivos temporários locais com permissões restritas, removidos ao terminar; a manutenção também procura sobras de processamento interrompido. O objeto de áudio é removido após processamento/cancelamento, com nova tentativa de limpeza quando necessário. Não se trata de armazenamento permanente da gravação original.

Falha ou resultado incerto não provoca uma nova chamada paga automática. Confira o histórico antes de criar outro pedido. O resultado transcrito fica cifrado como rascunho até ser usado/salvo ou descartado. Ao salvar a transcrição proveniente desse pedido, o resultado temporário é consumido e limpo.

## Gerar, revisar e consultar sínteses

O **resumo da sessão** usa a transcrição salva e/ou a evolução profissional daquela sessão. A **síntese do acompanhamento** usa evoluções profissionais e resumos de sessão já revisados que ainda correspondem às suas fontes. Transcrições brutas e rascunhos de IA não entram diretamente na síntese longitudinal. Anamnese, queixa e notas gerais não são fontes automáticas desse processamento.

Para a síntese longitudinal, o período pode ser todo o acompanhamento disponível ou os últimos 30, 90 ou 365 dias. Cada pedido aceita no máximo **100 fontes** e **240.000 caracteres somados**. Ao exceder o limite, o app pede um período menor e não omite ou trunca fontes automaticamente. Não há promessa de analisar todo um prontuário que ultrapasse esses limites.

Após confirmar o envio, o worker gera um **rascunho**, com estas seções:

- Síntese do acompanhamento.
- Relatos da pessoa.
- Observações registradas pelo profissional.
- Práticas e intervenções registradas.
- Combinados registrados.
- Lacunas e pontos a conferir.

A instrução do modelo exige fontes identificadas, diferencia relatos de observações e veda invenção de diagnóstico, CID/DSM, humor, melhora, causalidade, eficácia, riscos, prognóstico ou recomendações de tratamento. Ausências e falas ambíguas devem permanecer explícitas. Essas instruções e a validação estrutural reduzem falhas; não garantem fidelidade factual de todas as frases.

O profissional deve abrir as fontes, conferir o rascunho, editar o que for necessário e marcar a confirmação de revisão antes de **Confirmar revisão e salvar síntese**. Isso guarda uma síntese revisada, sem substituir automaticamente anamnese ou evolução. Descartar um rascunho preserva versões revisadas anteriores. Um resumo revisado não é, por si só, laudo, atestado ou documento com assinatura profissional.

Cada síntese registra quais fontes e versões utilizou, com hashes. Alterar ou excluir uma fonte, acrescentar material relevante ao período ou mudar uma evolução pode tornar a síntese desatualizada. Rascunho desatualizado não é aprovado como se representasse o estado atual; gere e revise uma nova versão. A consulta de fontes respeita proprietário, paciente e sessão, inclusive ao abrir uma versão histórica.

## Arquitetura e operação

| Camada | Responsabilidade |
| --- | --- |
| Server Actions | Autenticação, validação Zod e delegação a serviços |
| PostgreSQL | Permissões, transcrições/versionamento, evoluções/versionamento, pedidos e resultados cifrados |
| R2/driver privado | Objeto temporário de áudio cifrado, sem link público |
| Redis/BullMQ | Transporte de IDs; conteúdo clínico não entra no payload da fila |
| Worker de mensagens existente | Consumidores separados de resumo e áudio, com recuperação de pedidos persistidos |
| OpenAI | Transcrição de áudio autorizado e geração de rascunho a partir das fontes selecionadas |
| Painel administrativo | Metadados de tentativas, consumo e estimativa, sem texto/áudio clínico |

As filas são `clinica-full-clinical-summaries` e `clinica-full-clinical-audio`. Cada consumidor tem concorrência 1. PostgreSQL é a fonte durável; jobs que permaneceram em `processing` por tempo excessivo são marcados como resultado desconhecido, sem reenvio automático da chamada paga. Arquivos e códigos de erro internos não são colocados em mensagens brutas de Redis/logs.

Gravação de evolução, fontes e aprovação usam o lock transacional por paciente `clinical-ai:<patientId>` para serializar mudanças relevantes. Evoluções também mantêm versões imutáveis: uma evolução legada sem versões recebe o snapshot antigo antes da primeira edição. A versão esperada protege contra edição concorrente.

Queixa principal e notas internas agora possuem salvamento cifrado e controle de revisão na aba Geral. **Limitação de migração:** notas antigas ainda não salvas pelo novo editor podem ser lidas dos campos legados em texto simples. O salvamento manual no novo editor grava a forma cifrada e limpa esses campos antigos. Não foi prometida migração automática de todo o conteúdo legado; backups anteriores também precisam de tratamento próprio.

Configuração usada por web/worker:

```dotenv
# Preserve OPENAI_API_KEY existente; não cole a chave em logs ou neste guia.
OPENAI_CLINICAL_SUMMARY_MODEL="gpt-4.1-mini"
OPENAI_TRANSCRIPTION_MODEL="gpt-transcribe"
```

São necessários PostgreSQL atualizado, Redis, worker ativo, armazenamento privado configurado e FFmpeg/FFprobe no worker. A imagem Linux instala as ferramentas; não copiar caminhos de executáveis do Windows para a VPS. As permissões do paciente são preenchidas no app, não no `.env`. Não trocar a chave clínica existente.

`AiUsageEvent` registra as origens **clinical_audio** e **clinical_summary**, separadas do assistente WhatsApp. O painel administrativo mostra tentativas, operações/modelos e estimativas USD; modelos ou consumos sem preço/uso suficiente permanecem sem estimativa. Créditos anteriores à instrumentação e chamadas feitas fora destes adapters não são reconstruídos.

Na geração de resumos, a chamada Responses usa `store: false`. Isso **não é uma configuração de Zero Data Retention** e não autoriza prometer ausência de retenção pelo provedor. Avalie os controles e condições da conta/endpoint conforme [Data controls da OpenAI](https://developers.openai.com/api/docs/guides/your-data). O conteúdo continua sendo transmitido ao serviço externo quando o profissional confirma o processamento.

Arquivos centrais: `src/services/clinical-ai`, `src/services/clinical-audio`, `src/components/clinicalWorkspace`, `src/services/clinical/evolution-versions.ts`, `src/services/clinical/patient-general-notes.ts` e migration `20261202000300_clinical_session_ai` em `apps/web`.

## Verificação e limites da entrega

Este guia descreve o código implementado, não comprova inferência/transcrição real na conta do operador, disponibilidade de transcrições do Google Meet ou implantação na VPS. Resultados de validação ficam em `docs/handoff.md` e os comandos de publicação/atualização em `docs/vps-update-2026-12-02.md`.

O piloto deve usar conteúdo fictício ou autorizado, confirmar paciente/sessão, permissões, salvamento da fonte, processamento, revisão, origem de custos, conflito entre abas e comportamento após revogação/exclusão. Não usar pacientes reais como primeiro teste técnico. Integração automática Meet, captura de áudio no navegador, identificação garantida de falantes, retenção clínica completa e validação da qualidade de cada modelo permanecem fora desta entrega.


## Verificação local reproduzível

Execute `cd apps/web && npx tsx scripts/smoke-clinical.ts` com o PostgreSQL local `clinica_agil` e a chave clínica local configurados. O script recusa ambiente remoto/produção, cria apenas uma fixture fictícia, desliga Redis, intercepta respostas da IA e limpa sua própria fixture. Isso valida persistência e invariantes; não testa autenticação/qualidade da OpenAI real. Evidências e limites da validação final estão em `docs/handoff.md`.