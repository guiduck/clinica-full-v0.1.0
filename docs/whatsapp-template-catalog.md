# Catálogo de modelos WhatsApp para aprovação

Atualizado em 06/11/2026. Estes textos são a fonte de verdade para cadastrar modelos `twilio/text` no Twilio Content Template Builder. Use idioma **Portuguese (Brazil) — pt_BR** e copie o corpo em uma única linha.

## Regras aplicadas no produto

- Envios programados usam apenas `ContentSid` e `ContentVariables`; o worker não envia `Body` livre fora da janela de atendimento.
- Toda variável é normalizada para remover quebras de linha, tabulações e espaços repetidos.
- O campo **Mensagem livre** aceita no máximo 1.600 caracteres por variável. A mensagem final também precisa caber em 1.600 caracteres; a interface mostra os dois contadores.
- A Twilio recomenda variáveis menores que 250 caracteres. O limite técnico maior existe para preservar flexibilidade, mas textos curtos aumentam legibilidade e chance de aprovação.
- Todos os sete modelos podem ser abertos em `wa.me`, com as variáveis já preenchidas. A opção de personalizar o texto completo copia a prévia para o editor manual. O link usa a conta WhatsApp conectada no dispositivo, não o sender Twilio; não passa pela fila nem é registrado automaticamente como enviado no inbox.
- Nomes vêm do cadastro; data, horário e tipo podem vir de uma das próximas 20 consultas do paciente. O profissional pode sobrescrever as variáveis somente nesta mensagem. A data anterior da remarcação deve ser preenchida explicitamente, pois o histórico anterior não é inferido.
- O limite efetivo do campo livre também considera o espaço restante no corpo final de 1.600 caracteres.
- Sandbox não aceita estes sete templates personalizados. Ele serve para testar recebimento e seus próprios modelos de demonstração; programar estes modelos exige um sender próprio ativo e aprovação dos templates.
- Os modelos `personal_message` e `birthday_greeting` são deliberadamente mais flexíveis e podem ser recusados/reclassificados pela Meta por serem genéricos. Se isso ocorrer, mantenha o envio livre manual e use somente os modelos operacionais aprovados.

## 1. Boas-vindas

- Nome: `clinica_full_boas_vindas_v1`
- Categoria sugerida: `UTILITY`
- Variáveis: `{{1}}` paciente, `{{2}}` profissional, `{{3}}` texto complementar
- Exemplo: `{{1}} = Ana Souza`, `{{2}} = Dra. Marina Lima`, `{{3}} = Seu canal de atendimento está pronto.`
- Variável de ambiente: `TWILIO_TEMPLATE_PATIENT_WELCOME`

```text
Olá, {{1}}. Seu cadastro no consultório de {{2}} foi concluído. {{3}}. Para continuar o atendimento, responda a esta mensagem.
```

## 2. Consulta agendada

- Nome: `clinica_full_consulta_agendada_v1`
- Categoria sugerida: `UTILITY`
- Variáveis: paciente, profissional, data, horário, tipo, texto complementar
- Exemplo: `Ana Souza`, `Dra. Marina Lima`, `25/10/2026`, `14:00`, `Sessão individual`, `Chegue com cinco minutos de antecedência.`
- Variável de ambiente: `TWILIO_TEMPLATE_APPOINTMENT_CONFIRMATION`

```text
Olá, {{1}}. Sua consulta com {{2}} foi agendada para {{3}}, às {{4}}. Tipo de atendimento: {{5}}. {{6}}. Responda SIM para confirmar ou NÃO para informar que não poderá comparecer.
```

## 3. Lembrete de consulta

- Nome: `clinica_full_lembrete_consulta_v1`
- Categoria sugerida: `UTILITY`
- Variáveis: paciente, profissional, data, horário, texto complementar
- Exemplo: `Ana Souza`, `Dra. Marina Lima`, `25/10/2026`, `14:00`, `O atendimento será on-line pelo link já enviado.`
- Variável de ambiente: `TWILIO_TEMPLATE_APPOINTMENT_REMINDER`

```text
Olá, {{1}}. Este é um lembrete da sua consulta com {{2}} em {{3}}, às {{4}}. {{5}}. Para confirmar ou pedir uma alteração, responda a esta mensagem.
```

## 4. Consulta remarcada

- Nome: `clinica_full_consulta_remarcada_v1`
- Categoria sugerida: `UTILITY`
- Variáveis: paciente, profissional, data anterior, nova data, novo horário, texto complementar
- Exemplo: `Ana Souza`, `Dra. Marina Lima`, `25/10/2026`, `27/10/2026`, `15:30`, `Agradecemos a compreensão.`
- Variável de ambiente: `TWILIO_TEMPLATE_APPOINTMENT_RESCHEDULED`

```text
Olá, {{1}}. Sua consulta com {{2}}, antes prevista para {{3}}, foi remarcada para {{4}}, às {{5}}. {{6}}. Se precisar de ajuda, responda a esta mensagem.
```

## 5. Consulta cancelada

- Nome: `clinica_full_consulta_cancelada_v1`
- Categoria sugerida: `UTILITY`
- Variáveis: paciente, profissional, data, horário, texto complementar
- Exemplo: `Ana Souza`, `Dra. Marina Lima`, `25/10/2026`, `14:00`, `Podemos ajudar a encontrar um novo horário.`
- Variável de ambiente: `TWILIO_TEMPLATE_APPOINTMENT_CANCELED`

```text
Olá, {{1}}. A consulta com {{2}} prevista para {{3}}, às {{4}}, foi cancelada. {{5}}. Para combinar um novo horário, responda a esta mensagem.
```

## 6. Aniversário

- Nome: `clinica_full_aniversario_v1`
- Categoria sugerida: `MARKETING`
- Variáveis: paciente, profissional, texto livre
- Exemplo: `Ana Souza`, `Dra. Marina Lima`, `Desejo um novo ciclo leve, saudável e cheio de boas realizações.`
- Variável de ambiente: `TWILIO_TEMPLATE_BIRTHDAY_GREETING`

```text
Olá, {{1}}. O consultório de {{2}} preparou uma mensagem especial para você: {{3}}. Se desejar, responda por aqui.
```

## 7. Mensagem pessoal

- Nome: `clinica_full_mensagem_pessoal_v1`
- Categoria sugerida: `MARKETING`
- Variáveis: paciente, profissional, texto livre
- Exemplo: `Ana Souza`, `Dra. Marina Lima`, `Gostaria de saber se podemos conversar sobre o horário do próximo encontro.`
- Variável de ambiente: `TWILIO_TEMPLATE_PERSONAL_MESSAGE`

```text
Olá, {{1}}. O consultório de {{2}} enviou esta mensagem para você: {{3}}. Para continuar a conversa, responda por aqui.
```

## Cadastro e configuração

1. Abra **Twilio Console → Messaging → Content Template Builder**.
2. Crie um modelo `twilio/text`, informe nome, idioma, categoria, corpo e exemplos acima.
3. Salve e envie para aprovação do WhatsApp. Um modelo submetido não pode ser editado; mudanças exigem nova versão/nome.
4. Após aprovação, copie o **Content SID** iniciado por `HX`.
5. Preencha a variável de ambiente correspondente na VPS e reinicie os containers `web` e `worker`.

O app atribui as variáveis em ordem numérica e nunca envia `Body` junto com `ContentSid`, conforme o contrato da API da Twilio.
