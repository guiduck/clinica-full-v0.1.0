export type PatientDocumentTemplate = Readonly<{
  key: string;
  label: string;
  description: string;
  createContent: (input: { patientName: string; date: string }) => string;
}>;

const header = (title: string, patientName: string, date: string) =>
  `${title.toUpperCase()}\n\nPaciente: ${patientName}\nData: ${date}`;

export const patientDocumentTemplates: readonly PatientDocumentTemplate[] = [
  {
    key: "atestado",
    label: "Declaração",
    description: "Declaração de comparecimento",
    createContent: ({ patientName, date }) => `${header("Declaração de comparecimento", patientName, date)}

Declaro, para os devidos fins, que o(a) paciente acima identificado(a) compareceu a atendimento psicológico nesta data, no período de [HORÁRIO INICIAL] a [HORÁRIO FINAL].

Este documento limita-se a confirmar o comparecimento e não contém informações sobre diagnóstico ou conteúdo do atendimento.

[CIDADE], ${date}.

[NOME DO(A) PROFISSIONAL]
[CRP/REGISTRO PROFISSIONAL]`,
  },
  {
    key: "laudo",
    label: "Laudo",
    description: "Relatório ou laudo psicológico",
    createContent: ({ patientName, date }) => `${header("Laudo psicológico — minuta", patientName, date)}

1. IDENTIFICAÇÃO
Solicitante: [NOME / INSTITUIÇÃO]
Finalidade: [FINALIDADE ESPECÍFICA]
Profissional responsável: [NOME E CRP]

2. DESCRIÇÃO DA DEMANDA
[Descreva objetivamente a demanda que fundamenta este documento.]

3. PROCEDIMENTOS
[Informe métodos, instrumentos, número de encontros e período avaliado.]

4. ANÁLISE
[Apresente a análise técnica estritamente necessária à finalidade declarada.]

5. CONCLUSÃO
[Registre conclusões, recomendações, encaminhamentos e limites da avaliação.]

6. REFERÊNCIAS
[Indique as fontes técnico-científicas que fundamentam os procedimentos e a análise.]

Documento sigiloso, destinado exclusivamente à finalidade indicada. Revisar conteúdo, requisitos do CFP e prazo de validade antes da emissão.

[CIDADE], ${date}.

[NOME DO(A) PROFISSIONAL]
[CRP]`,
  },
  {
    key: "encaminhamento",
    label: "Encaminhamento",
    description: "Encaminhamento a outro profissional",
    createContent: ({ patientName, date }) => `${header("Encaminhamento", patientName, date)}

Ao(À) profissional/serviço: [DESTINATÁRIO]
Especialidade: [ESPECIALIDADE]

Encaminho o(a) paciente acima identificado(a) para [OBJETIVO DO ENCAMINHAMENTO].

Motivo e informações estritamente necessárias:
[DESCREVER DE FORMA OBJETIVA, EVITANDO DADOS CLÍNICOS NÃO NECESSÁRIOS]

Solicito, quando pertinente e autorizado pelo(a) paciente, devolutiva para continuidade do cuidado.

[CIDADE], ${date}.

[NOME DO(A) PROFISSIONAL]
[CRP/REGISTRO PROFISSIONAL]
[CONTATO PROFISSIONAL]`,
  },
  {
    key: "receituario",
    label: "Orientações",
    description: "Modelo de orientação clínica",
    createContent: ({ patientName, date }) => `${header("Orientações clínicas", patientName, date)}

Orientações acordadas durante o atendimento:

1. [ORIENTAÇÃO OU ATIVIDADE]
2. [FREQUÊNCIA / PRAZO]
3. [SINAIS DE ATENÇÃO E CONDUTA COMBINADA]
4. [RETORNO / PRÓXIMO ENCONTRO]

Observações:
[TEXTO]

Este documento registra orientações do acompanhamento psicológico e não substitui prescrição médica ou farmacológica.

[CIDADE], ${date}.

[NOME DO(A) PROFISSIONAL]
[CRP]`,
  },
  {
    key: "pedido",
    label: "Solicitação",
    description: "Avaliação ou exame, conforme habilitação",
    createContent: ({ patientName, date }) => `${header("Solicitação de avaliação ou exame", patientName, date)}

Ao(À) profissional/serviço: [DESTINATÁRIO]

Solicitação:
[AVALIAÇÃO, EXAME OU PARECER SOLICITADO]

Finalidade / justificativa técnica:
[INFORMAR APENAS OS DADOS NECESSÁRIOS À SOLICITAÇÃO]

Observações relevantes:
[TEXTO]

Esta minuta deve ser revisada conforme a habilitação profissional, a finalidade do documento e as normas aplicáveis antes da emissão.

[CIDADE], ${date}.

[NOME DO(A) PROFISSIONAL]
[CRP/REGISTRO PROFISSIONAL]
[CONTATO PROFISSIONAL]`,
  },
  {
    key: "contrato",
    label: "Contrato",
    description: "Prestação de serviços psicoterapêuticos",
    createContent: ({ patientName, date }) => `${header("Contrato de prestação de serviços psicológicos — minuta", patientName, date)}

CONTRATANTE: ${patientName}, [CPF E ENDEREÇO].
CONTRATADO(A): [NOME DO(A) PROFISSIONAL], [CPF], CRP [NÚMERO], [ENDEREÇO PROFISSIONAL].

1. OBJETO
Prestação de serviços psicológicos na modalidade [PRESENCIAL/ON-LINE], observados os limites técnicos, éticos e legais aplicáveis.

2. SESSÕES
Duração: [DURAÇÃO]. Frequência: [FREQUÊNCIA]. Canal/local: [INFORMAÇÃO].

3. HONORÁRIOS E PAGAMENTO
Valor por sessão/plano: [VALOR]. Forma e vencimento: [CONDIÇÕES]. Reajuste: [CRITÉRIO].

4. CANCELAMENTOS E REMARCAÇÕES
[PRAZO DE AVISO, CONDIÇÕES DE COBRANÇA E EXCEÇÕES].

5. SIGILO E PROTEÇÃO DE DADOS
As informações serão tratadas com confidencialidade e conforme a LGPD, ressalvadas as hipóteses legais e éticas de quebra de sigilo.

6. COMUNICAÇÃO E URGÊNCIAS
[CANAIS, HORÁRIOS E ORIENTAÇÃO PARA SITUAÇÕES DE URGÊNCIA/EMERGÊNCIA].

7. VIGÊNCIA E ENCERRAMENTO
[INÍCIO, PRAZO E CONDIÇÕES DE ENCERRAMENTO].

8. ASSINATURA E VIA DO DOCUMENTO
As partes aceitam o uso de assinatura eletrônica simples para este instrumento, conforme o art. 10, § 2º, da MP nº 2.200-2/2001. O aceite deve se referir à versão integral lida e aprovada. O signatário confirma seu e-mail por código individual e registra consentimento expresso. O registro de evidências inclui identificação, versão, hash do PDF, data/hora, navegador e IP quando disponível de fonte confiável. Não se trata de assinatura ICP-Brasil nem de garantia de aceitação por qualquer destinatário. Cada parte deve conservar sua via e as evidências.

9. AUTONOMIA E LIMITES
O serviço psicológico não implica promessa de resultado. O profissional deve explicar condições, limites de sigilo e procedimentos de encaminhamento. Atendimento de menor ou pessoa representada exige autorização e identificação próprias do responsável legal; este modelo de assinatura pelo próprio paciente não substitui essa etapa.

As partes declaram ter lido e concordado com os termos. Esta minuta deve ser revisada pelo profissional e, quando necessário, por assessoria jurídica.

[CIDADE], ${date}.

__________________________________
CONTRATANTE

__________________________________
CONTRATADO(A) — [CRP]`,
  },
  {
    key: "consentimento",
    label: "Consentimento",
    description: "Informações e consentimento para atendimento",
    createContent: ({ patientName, date }) => `${header("Termo de informações e consentimento para atendimento — minuta", patientName, date)}

Profissional responsável: [NOME E CRP].
Modalidade/local: [INFORMAÇÃO].

Declaro que recebi informações sobre objetivos, procedimentos, frequência, honorários, cancelamentos, limites do atendimento, sigilo e suas exceções legais e éticas. Tive oportunidade de esclarecer dúvidas e posso discutir a continuidade ou o encerramento do acompanhamento.

Os dados necessários ao atendimento serão tratados pelo profissional com confidencialidade e conforme a LGPD, observadas as bases legais adequadas e os deveres de registro e guarda. Este termo não autoriza divulgação de prontuário, uso de imagem, gravação de sessões, publicidade ou uso de conteúdo clínico por IA. Essas finalidades, quando cabíveis, exigem avaliação e autorização próprias.

Canais para contato, acesso e dúvidas sobre os dados: [CONTATO PROFISSIONAL].
Orientações para urgências e emergências: [SERVIÇOS E ORIENTAÇÕES LOCAIS].

Assinatura eletrônica simples poderá ser utilizada com aceite específico da versão e autenticação por código no e-mail cadastrado. A assinatura por responsável legal exige procedimento próprio.

[CIDADE], ${date}.

${patientName}
[NOME E CRP DO(A) PROFISSIONAL]`,
  },
];
