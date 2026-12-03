# Revisão de produto para transcrições e IA — 02/12/2026

Consolidação das quatro perspectivas solicitadas: marketing, design/UX, terapeuta holístico autônomo e psicólogo autônomo. São **perspectivas simuladas por agentes de IA**, não entrevistas com profissionais reais, credenciais clínicas ou validação de eficácia. A revisão relaciona problemas observáveis do código com decisões implementadas; não certifica o produto como completo ou conforme todas as obrigações profissionais.

## Marketing e clareza de promessa

**Lacuna:** apresentar “resumo do quadro” ou sincronização Google como recursos amplos pode sugerir diagnóstico automático ou uma transcrição nativa disponível para qualquer conta gratuita. Também era difícil entender onde estava o valor entre anotações, prontuário e assistência de IA.

**Implementado:** síntese do acompanhamento visível no perfil, fluxo nomeado **Transcrições e IA**, origem do texto identificada e mensagens explícitas sobre o que foi salvo, processado ou revisado. O caminho manual funciona sem assinatura de uma edição elegível do Meet. A IA é apresentada como organização de fontes e rascunho, com custo e confirmação por pedido.

**Limite:** não há promessa de redução de horas, qualidade clínica, diagnóstico ou melhoria do resultado terapêutico. O recurso não equivale à contratação de um transcritor, nem inclui custo ilimitado. Conversão, adoção e adequação da proposta ainda precisam ser medidas com usuários reais.

## Design e continuidade do atendimento

**Lacuna:** uma transcrição precisava caber no momento da sessão e continuar acessível depois, sem obrigar o profissional a abandonar o registro em andamento. Rascunhos, fontes e versões confirmadas poderiam ser confundidos.

**Implementado:** escolha explícita da sessão, atalhos na Agenda e no perfil, abertura em nova guia durante o atendimento, importação TXT/VTT/SRT e texto colado, pedidos de áudio com status, revisão antes de salvar e proteção para alterações locais. A interface distingue fila/processamento, rascunho, revisão profissional, cancelamento e desatualização. As fontes podem ser abertas para consulta; exclusão e descarte exigem confirmação.

**Correção adicional:** queixa e notas gerais passaram a ter salvamento real, retorno de erro e conflito de edição, em vez de parecerem campos persistidos sem serviço. Avisos de edição cadastral/arquivamento indisponíveis foram delimitados ao controle correspondente; não dizem que todo o prontuário está indisponível.

**Limite:** estados corretos não substituem teste com quem trabalha em conexão instável, usa leitor de tela ou atende pelo celular. Controles cadastrais que continuam explicitamente indisponíveis não foram anunciados como concluídos nesta revisão.

## Terapeuta holístico autônomo — perspectiva simulada

**Lacuna:** linguagem e campos exclusivamente diagnósticos não representam todas as formas de acompanhamento. Além disso, o humor era iniciado em 5/10 mesmo sem relato da pessoa e o histórico ocultava parte dos campos estruturados.

**Implementado:** linguagem descritiva e não patologizante; relatos, observações registradas, práticas efetivamente mencionadas, combinados e lacunas aparecem separados. Não se sugerem novas condutas terapêuticas pela IA. Humor começa como **Não informado**, só recebe uma pontuação por ação explícita e pode ser a única observação profissional registrada. SOAP completo é apresentado nos cards e no histórico.

**Continuidade:** finalizar uma sessão independe de transcrição, IA ou preenchimento de texto clínico. O cronômetro declara que não grava áudio. Sem consulta disponível, o usuário recebe uma orientação e o CTA **Agendar sessão**, sem abrir um editor impossível de salvar.

**Limite:** campos de anamnese e referências diagnósticas existentes não se tornam exigências para usar o novo fluxo. Não se atribui a um terapeuta holístico competência diagnóstica ou uma técnica específica, nem se endossam alegações de eficácia de práticas.

## Psicólogo autônomo — perspectiva simulada

**Lacuna:** fala transcrita não pode ser tratada automaticamente como observação objetiva, inferência diagnóstica ou evolução profissional. Um resumo sem delimitação de período/fontes também poderia transmitir falsa abrangência sobre o acompanhamento.

**Implementado:** IA limitada a fontes identificadas; distinção entre relato e observação; campos manuais de CID/DSM preservados fora da geração automática; nenhuma invenção autorizada de diagnóstico, melhora, causalidade, risco, prognóstico ou prescrição. Aprovar exige revisão explícita, com texto editável e referências das versões utilizadas. A síntese longitudinal usa evoluções profissionais e resumos de sessão revisados e atuais, sem consumir diretamente rascunhos ou transcrições brutas.

**Integridade:** transcrições e evoluções possuem versões, hashes e proteção de edição concorrente. Aprovação e alterações de fonte compartilham serialização por paciente. Mudar/excluir uma fonte pode tornar a síntese desatualizada; uma geração antiga não é silenciosamente promovida como se representasse as fontes atuais. O uso é opcional e suas permissões não são herdadas do WhatsApp.

**Limite:** revisão humana, crítica dos resultados e avaliação do uso de dados continuam necessárias. O desenho considera a responsabilidade profissional discutida na [cartilha do CFP sobre inteligência artificial](https://site.cfp.org.br/wp-content/uploads/2025/12/Cartilha_IA_A5-1.pdf), sem declarar aprovação do CFP, equivalência a documento psicológico formal ou correção clínica garantida.

## Limitações comuns registradas

- Google Meet automático e novos escopos OAuth não foram implementados. A alternativa é importar texto ou enviar áudio já gravado e autorizado.
- Áudio aceita até 25 MB/90 minutos; texto salvo, 200.000 caracteres. Uma geração aceita até 100 fontes/240.000 caracteres; excesso é recusado, sem corte automático ou análise silenciosamente parcial.
- Áudio pronto carrega um texto para revisar, não salva automaticamente a transcrição nem cria evolução. Resultado de geração não é aprovação profissional.
- `store: false` no resumo não significa Zero Data Retention; é necessário avaliar o serviço externo e a conta usados.
- As notas gerais legadas podem continuar em campos de texto simples até o salvamento manual pelo novo editor cifrado. Esse caminho de compatibilidade não é migração retroativa de todo o banco/backups.
- Não foram comprovadas por este relatório transcrições reais de pacientes, inferência paga, integração automática do Meet, entrega em produção ou adequação a todas as modalidades profissionais.
- Custos `clinical_audio` e `clinical_summary` são registrados no admin como tentativas e estimativas, sem conteúdo clínico no livro de custos. Não equivalem à fatura completa do provedor.

## Critérios de uso para o piloto

O profissional deve conseguir escolher a sessão correta, registrar permissões separadas, guardar uma fonte revisada, solicitar um rascunho, abrir suas fontes e confirmar uma síntese sem sobrescrever a evolução. Deve também conseguir trabalhar sem IA, finalizar sem transcrição, manter um rascunho local diante de conflito e reconhecer conteúdo desatualizado ou indisponível.

Detalhes operacionais, arquitetura, fontes primárias e requisitos de ambiente estão em `docs/clinical-transcriptions-and-ai.md`. As evidências de teste e pendências de implantação devem ser lidas em `docs/handoff.md`; este relatório não substitui essas verificações nem uma pesquisa de usabilidade com profissionais reais.
