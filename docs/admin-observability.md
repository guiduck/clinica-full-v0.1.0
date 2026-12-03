# Administração e observabilidade — 02/12/2026

O operador acessa `/admin` para acompanhar os serviços e o uso de IA sem consultar mensagens ou arquivos de pacientes. O painel é separado da área profissional e sua autorização é conferida no servidor em cada leitura/ação. Login: `/admin/login`.

## Autorização

`ADMIN_USERNAME` (padrão `admin`), `ADMIN_PASSWORD` (sem padrão; vazio desativa esse login) e `ADMIN_EMAILS` (lista separada por vírgulas) são aplicados ao web. O operador solicitou senha de teste `admin123` e os e-mails `guiduck02@gmail.com,fullclinica@gmail.com`; os valores locais foram preparados, mas a VPS precisa recebê-los no ambiente existente. O código não inclui senha nem e-mails pessoais como fallback. O usuário local é persistido como `admin@ia-prova.local`, papel `admin`, após autenticação correta; não ganha senha pelo cadastro público. A lista por e-mail exige `emailOwnershipVerifiedAt` (prova real via Google/OTP, independente do cadastro de teste) e não altera o papel de outros clientes. A sessão normal HttpOnly é reutilizada; o banco é consultado novamente no guard. Cinco tentativas inválidas do login local bloqueiam essa credencial por quinze minutos, com contador durável/lock transacional. Cadastro público não aceita papel administrativo.

`emailOwnershipVerifiedAt` só é preenchido após Google verificado, link de verificação válido ou recuperação de senha confirmada. Cadastro com verificação desativada não preenche esse campo, mesmo que o flag legado de acesso ao app esteja liberado. A migration `20261202000200_verified_admin_identity` preserva contas Google existentes por vínculo/e-mail correspondentes, sem confiar em flags automáticos de cadastro. O endereço interno do admin é reservado: cadastro/login público recusam-no; login administrativo remove senha pública e sessões antigas desse endereço antes de criar a sessão autorizada.

## Saúde

Abrir o painel lê resultados armazenados e contagens atuais. **Atualizar verificações** executa sondagens com limite de cinco segundos e grava códigos/latência/data em `ServiceCheck`. Web/PostgreSQL, Redis/PING, R2/HeadBucket, sender/callbacks Twilio e acesso aos modelos OpenAI de extração, transcrição e resumo de acompanhamento têm testes de leitura. Google e e-mail são indicados apenas como configurados, sem validar login ou entrega. Não há envio de mensagem, inferência ou objeto de teste nessas sondagens.

O worker grava `ServiceHeartbeat` durante recuperação e a cada quinze segundos, indicando as quatro filas e FFmpeg/FFprobe. Mais de sessenta segundos sem heartbeat resulta em indisponibilidade, não sucesso pelo simples fato de existir uma configuração. Resultados externos com mais de cinco minutos ficam antigos/desconhecidos. Filas consultam estados persistidos; falha do banco mostra indisponibilidade. Contadores não são métrica de tamanho físico do Redis. O histórico remoto é manual (botão); heartbeat é automático. Não há ainda scheduler de sondagens, alertas externos ou métricas do host Docker/CPU/memória.

## Uso e custos de IA

`AiUsageEvent` é criado antes de cada request pago com origem, operação, modelo, proprietário e ID do job. Falha ao iniciar esse registro impede a chamada. A finalização guarda status HTTP, código seguro, ID de request permitido, duração, tokens/cache ou segundos e estimativa decimal USD. O registro usa Prisma global, fora da transação do assistente: rollback da operação não apaga a tentativa paga. Falha ao finalizar preserva `started`, sem forçar outro request apenas para preencher métricas.

Origens: `whatsapp_assistant` (extrações administrativas/transcrição), `clinical_audio` (transcrição de sessão) e `clinical_summary` (resumo de sessão/síntese longitudinal). As filas clínicas entram nos contadores persistidos de pendências e falhas. Cada tentativa tem registro próprio, inclusive retries. Não são gravados prompt, resposta, transcrição, áudio, chave, telefone ou dados de paciente neste livro. `sourceRef` permite correlação interna, sem exposição do payload. O status `succeeded` indica sucesso HTTP, sem afirmar que o usuário confirmou ou que houve gravação de negócio.

Relatório em janelas móveis de 7/30/90 dias, totais e agrupamento de todo o período por origem/operação/modelo, com eventos paginados em 50 itens. `null` significa custo desconhecido. Não há importação de gastos anteriores, reconciliação com fatura, câmbio BRL ou cobertura de chamadas feitas fora destes adapters. O custo é estimado, sem equivalência garantida à cobrança final.

Tarifas verificadas em 02/12/2026 e salvas em snapshot por evento: `gpt-4.1-mini`, USD0,40 entrada /0,10 entrada em cache /1,60 saída por milhão de tokens ([OpenAI pricing](https://developers.openai.com/api/docs/pricing)); `gpt-transcribe`, USD0,0045 por minuto ([modelo](https://developers.openai.com/api/docs/models/gpt-transcribe)). Sem tokens de cache informados, preço/modelo conhecido ou duração válida, o valor permanece desconhecido. A duração de áudio usa `usage.seconds` quando fornecido; senão, duração PCM do WAV administrativo ou duração do áudio de sessão preparado, explicitamente marcada como estimativa. Troca de modelo requer adicionar/revalidar preço; não assume tarifa de outro modelo.

## Identificação jurídica e implantação

Dados do responsável ausentes/placeholder geram aviso administrativo e indicação nas páginas públicas. Não bloqueiam testes, criação de sessão ou atualização; não é preciso criar empresa para satisfazer um requisito técnico. CPF e CNPJ com dígitos verificadores são aceitos quando preenchidos; CNPJ também admite formato alfanumérico conforme [Receita Federal](https://www.gov.br/receitafederal/pt-br/centrais-de-conteudo/publicacoes/documentos-tecnicos/cnpj).

As migrations `20261202000100_admin_observability` e `20261202000200_verified_admin_identity` são aditivas (parte do corte atual de 15 com a migration clínica). Ambiente/backup/build/recriação e verificação estão em `docs/vps-update-2026-12-02.md`. Sem deploy executado pelo agente; a execução anterior do usuário parou na pré-validação e não aplicou os containers novos.
