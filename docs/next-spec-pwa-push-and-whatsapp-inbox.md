# Próxima Spec — Web Push persistente e inbox WhatsApp em tempo real

Crie uma especificação de feature para completar a infraestrutura PWA e tornar a inbox WhatsApp realmente reativa na Clínica Full.

## Contexto

O app já possui manifest, experiência de instalação e service worker sem cache de dados clínicos. O worker aceita eventos `push`, mas ainda não existem assinatura VAPID, persistência de dispositivos nem disparo server-side. A inbox persiste mensagens recebidas e enviadas, porém depende de recarregamento para mostrar atualizações.

## Resultado desejado

Um profissional autenticado pode autorizar notificações do navegador em um dispositivo, receber alertas acionáveis de novas respostas/falhas/aniversários/consultas e acompanhar a inbox atualizada sem recarregar, mantendo PostgreSQL como fonte de verdade.

## Escopo

- solicitar permissão apenas após gesto e explicação contextual do usuário;
- criar, renovar e revogar assinaturas Web Push por usuário e dispositivo;
- armazenar endpoint e chaves cifradas ou minimizadas, com isolamento por `userId`;
- usar VAPID e enfileirar notificações pelo worker atual;
- remover automaticamente endpoints expirados (`404`/`410`);
- atualizar a inbox por SSE ou WebSocket autenticado, com reconexão e fallback para atualização manual;
- deep links seguros para conversa, consulta ou cobrança correspondente;
- preferências por tipo de notificação e horário silencioso;
- métricas de entrega sem conteúdo clínico em logs.

## Restrições

- não armazenar páginas privadas, APIs, prontuários ou payloads clínicos no cache do service worker;
- push deve conter somente texto operacional mínimo; dados completos são buscados após autenticação;
- sessão, autorização e isolamento de tenant devem ser revalidados no servidor;
- não duplicar a fila: PostgreSQL continua sendo a fonte durável e BullMQ/Redis o transporte;
- o app deve continuar funcional quando Push, SSE/WebSocket ou permissão do navegador estiverem indisponíveis;
- não usar polling agressivo como mecanismo principal.

## Critérios de aceitação

- assinatura e revogação funcionam em dois dispositivos independentes;
- logout/revogação impede novos alertas naquele dispositivo;
- uma resposta Twilio persistida aparece na inbox aberta e gera push em dispositivos elegíveis;
- endpoint expirado é removido sem repetir falhas indefinidamente;
- clicar na notificação abre uma rota same-origin autorizada;
- testes cobrem isolamento entre usuários, payload mínimo, retry/idempotência e fallback sem Push;
- auditoria confirma que nenhuma resposta de API autenticada é colocada no Cache Storage.

## Fora de escopo

- aplicativo nativo ou wrapper WebView;
- FCM nativo;
- conteúdo clínico completo em notificações;
- chatbot, IA ou automação de respostas;
- onboarding de sender próprio por profissional, que permanece em `docs/next-spec-whatsapp-senders-per-professional.md`.

## Perguntas para a etapa de clarificação

- SSE é suficiente para a primeira versão ou a resposta pelo inbox exigirá WebSocket bidirecional?
- quais tipos de notificação podem exibir nome do paciente na tela bloqueada?
- qual política de retenção e limite de dispositivos por usuário será adotada?
