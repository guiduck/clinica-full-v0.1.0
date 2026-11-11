# ADR 0004 — arquivos privados no R2 e PDFs server-side

Data: 01/11/2026. Status: implementado; credenciais e validação real no bucket pendentes.

O bucket fornecido pelo usuário é `clients`; a aplicação usa exclusivamente o prefixo `clinica-full`, dividido entre `documents` e `images`. O endpoint S3 é configurado sem o nome do bucket. Credenciais são privadas do servidor.

Uploads passam por Server Actions com limite total de 12 MB; o servidor verifica proprietário, tamanho e formato real antes de gravar. Imagens PNG/JPEG são decodificadas e normalizadas pelo Sharp. Metadados são persistidos após o PUT; falha de banco tenta compensar apenas o objeto recém-criado. Downloads verificam usuário e documento no PostgreSQL antes de assinar um GET de 60 segundos. Acesso público do bucket continua desativado.

Os PDFs de texto simples são gerados com `pdf-lib`, incluindo paginação e logo PNG no cabeçalho, exclusivamente no servidor. Esta é uma adaptação pontual da intenção `react-pdf` do ADR 0001: não há necessidade de um visualizador/renderizador React no cliente para o editor textual atual. Uma evolução de layout rico pode reconsiderar essa escolha. Caracteres portugueses são suportados pela fonte padrão; caracteres não suportados geram erro explícito, nunca substituição silenciosa.

Sharp foi declarado como dependência direta e atualizado de 0.35.0 para 0.35.1 devido ao problema de exports de tipos da versão 0.35.0, documentado pelo próprio mantenedor. A versão corrigida permanece fixada no override.

`PatientDocument` guarda somente metadados e a chave R2, com vínculos restritivos para evitar apagar silenciosamente metadados ao remover pacientes/usuários. PDFs emitidos são imutáveis. `UserWatermark` aponta para a versão atual; substituição não apaga a imagem anterior enquanto a política de retenção e reconciliação não existir.

R2 fornece criptografia no armazenamento. Não foi adicionada uma segunda camada de criptografia de PDFs na aplicação. Assinatura, texto-fonte versionado, exclusão e auditoria detalhada são o próximo slice. Bucket compartilhado implica que um token padrão restrito a `clients` ainda alcança outros prefixos; o isolamento por prefixo é feito pela aplicação, e isolamento de credenciais requer bucket próprio ou credenciais de escopo reduzido.

Referências: [R2 S3](https://developers.cloudflare.com/r2/get-started/s3/), [URLs assinadas](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [Sharp: correção de tipos 0.35.1](https://github.com/lovell/sharp/issues/4537).
