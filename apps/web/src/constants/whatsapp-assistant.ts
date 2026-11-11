export const ASSISTANT_MENU = "Assistente administrativo Clínica Full\n\n1 — Cadastrar paciente\n2 — Adicionar receita\n3 — Adicionar despesa\n\nResponda com o número da opção. Depois envie os dados por texto ou áudio de até 2 minutos.\nMENU: voltar ao início\nCANCELAR: descartar rascunho\n\nNão envie conteúdo de sessões ou dados clínicos. Nada é salvo sem sua confirmação.";
export const ASSISTANT_STATE_TTL = 30 * 60_000;
export const ASSISTANT_JOB_TTL = 7 * 24 * 60 * 60_000;
export const ASSISTANT_FIELD_LABELS: Record<string, string> = {
  name: "Nome", phone: "Telefone", email: "E-mail", cpf: "CPF", birthDate: "Nascimento",
  description: "Descrição", value: "Valor em R$", date: "Data", dueDate: "Vencimento", category: "Categoria", status: "Situação",
};
export const ASSISTANT_JOB_LABELS: Record<string, string> = {
  pending: "Na fila", sending: "Enviando resposta", done: "Processado", failed: "Falhou",
  uncertain: "Entrega incerta", canceled: "Cancelado", expired: "Expirado",
};
