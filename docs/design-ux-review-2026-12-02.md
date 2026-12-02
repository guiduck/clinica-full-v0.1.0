# Revisão geral de design e UX — 02/12/2026

Revisão solicitada pelo usuário, realizada por três agentes especializados: UX/acessibilidade, design visual/tokens e onboarding WhatsApp. Fontes: AGENTS.md, plano 003, documentação atual, protótipo/referências Lovable e capturas do usuário. Skills aplicadas: web-design-guidelines, building-components e vercel-react-best-practices. Revisão de código nos domínios abaixo; inspeção de navegador local em desktop/mobile registrada no handoff. Isso não representa homologação integral de cada fluxo em produção.

## Cobertura e correções

| Área | Problema encontrado | Tratamento nesta rodada |
| --- | --- | --- |
| WhatsApp do terapeuta | Formulário não explicava a prova de posse nem guiava o envio do código | Modal com etapas Entender → Seu número → Enviar e verificar; só conclui após consulta autenticada confirmar enabled/verified |
| WhatsApp — retomada | Expiração/fechamento/erros pouco claros | Validade real, timer único, cópia/link, retomada e alert; código vencido não pode ser copiado como vigente |
| Horários de jobs/inbox/dashboard | Fuso implícito do servidor divergia do navegador e provocava React418 | Formatadores brasileiros existentes com America/Sao_Paulo; teste na virada do dia UTC |
| Configuração do assistente | Presença de env era apresentada como conexão funcionando | Estado de preparação separado de vínculo real; Sandbox recusado em produção |
| Financeiro e previsibilidade | Datas parciais eram apagadas ao serializar diretamente na URL | Rascunho local mascarado; URL recebe só data completa válida ou limpeza; erro inline para data impossível |
| Previsibilidade | Totais e valores de despesas tinham verde fixo | Vermelho para despesas, verde para receitas |
| Cancelar lançamento | Ação imediata e resultado apenas para leitor de tela | Confirmação, manutenção do histórico, erro visível e retry; refresh só após sucesso |
| Mensagens programadas | Status em inglês; X cancelava sem confirmação; resultado era ignorado | Status pt-BR, confirmação e feedback real; falha preserva contexto |
| Navegação mobile | Cinco destinos em quatro colunas, sem safe area | Cinco colunas, safe area e aria-current |
| Shell/pacientes/agenda/perfil | Landmarks main aninhados e ausência de salto de navegação | Um main focável e link Pular para o conteúdo; wrappers internos sem main duplicado |
| Pacientes | Busca sem nome acessível | Label associado/nome acessível, tipo search |
| Financeiro | Filtros sem labels associados | Labels para período/status/categoria/pesquisa e datas |
| Alert/Badge | Cores de estado literais e contraste baixo em textos pequenos | Tokens semânticos centralizados; cards suaves preservados |
| Input/Textarea | Campo inválido pouco distinguível; texto mobile 14px | Borda/foco para aria-invalid, borda identificável e 16px no mobile |
| Modais/Sheets | Rolagem podia propagar ao fundo | Contenção de overscroll e área de rolagem |
| Segurança/configurações | Switches sempre ligados sugeriam preferências globais ativas, sem persistência | Estado explícito Em preparação; explica os consentimentos reais do paciente |
| Login/recuperação | Conta Google parecia não existir ao tentar senha | Orientação de senha do aplicativo e reset/OTP na mesma conta; sem enumeração pública de e-mails |
| Documentos e recibos | Dependência nativa podia impedir importação de páginas/ações | Sharp sob demanda; libvips incluído no standalone e conversão PNG obrigatória no runner |
| Landing | Texto dizia que não havia autenticação e WhatsApp seria futuro | Texto alinhado às capacidades atuais; painel ilustrativo identificado como exemplo |

## Contraste dos tokens

Valores aproximados calculados por luminância sRGB a partir dos tokens OKLCH. Não são certificação de contraste de todo o aplicativo.

| Par | Antes | Depois |
| --- | ---: | ---: |
| Texto destrutivo / branco | 4,41:1 | 5,58:1 |
| Texto / card de erro | ~4,08:1 | 5,14:1 |
| Informativo / branco | 4,41:1 | 5,65:1 |
| Borda do campo / cartão | 1,26:1 | 3,09:1 |

## Pendências menos prioritárias

- Conversa/aba da inbox ainda não sincroniza todo contexto com URL.
- Alguns links de notificações usam navegação programática, limitando abertura em nova aba.
- Há cores literais em callouts legados e richColors próprios do Sonner; migrar conforme manutenção dos componentes, sem substituição cega.
- Calendário compartilhado mantém dias de 36px; ampliar alvos mobile em revisão específica.
- Intervalo financeiro invertido precisa orientação própria, além da validação de cada data.
- Recursos indisponíveis de contato, planos, edição geral do paciente, 2FA e outros slices históricos não foram simulados nem declarados completos.
- Completar piloto real WhatsApp/áudio/OTP/assinatura e conferir páginas depois do deploy; healthcheck verde não comprova esses fluxos.

Referência de auditoria: [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines).
