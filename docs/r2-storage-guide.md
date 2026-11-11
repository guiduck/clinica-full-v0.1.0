# Cloudflare R2 — documentos e marca d’água

> Atualização de 11/11/2026: fontes cifradas, versões, assinatura simples do paciente e recibos estão implementados. Desenvolvimento também aceita driver local privado, bloqueado em produção. As credenciais R2 continuam necessárias para homologação real/VPS. Ver `docs/release-documents-whatsapp.md`; não copiar `.data` nem o driver local para produção.

Configuração do projeto em 01/11/2026.

## Dados do bucket

```dotenv
R2_ENDPOINT=https://a9cf0f539d37afe46de8c5d1aec58cdf.r2.cloudflarestorage.com
R2_BUCKET=clients
R2_PREFIX=clinica-full
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
```

O endpoint do SDK não inclui `/clients`. Esse nome vai em `R2_BUCKET`.
Os dados conhecidos já foram preenchidos nos arquivos locais `.env` e `.env.local`, além dos exemplos versionados. As duas credenciais ficam vazias até serem geradas no painel. No desenvolvimento, `.env.local` tem precedência sobre `.env`: preencha as credenciais no `.env.local`.

Os objetos são organizados assim:

```text
clients/
  clinica-full/
    documents/<userId>/<patientId>/<uuid>.pdf
    documents/<userId>/<patientId>/<uuid>.png
    images/<userId>/<uuid>.png
```

As pastas que você criou podem ser mantidas. No R2 elas são prefixos de nomes, e a aplicação cria os caminhos automaticamente. Nomes de pacientes e CPFs não aparecem nas chaves dos objetos.

## 1. Gerar credenciais

1. No painel Cloudflare, abra **Storage & databases → R2 object storage → Overview**.
2. Em **API Tokens**, clique em **Manage** e **Create Account API token** (ou **Create User API token**, conforme sua conta).
3. Nome sugerido: `clinica-full-storage`.
4. Permissão: **Object Read & Write**.
5. Em **Apply to specific buckets only**, selecione apenas **clients**.
6. Crie e copie **Access Key ID** e **Secret Access Key**. A secret é exibida uma única vez.
7. Preencha as duas variáveis privadas no `.env.local` para desenvolvimento e no `.env` da VPS para produção. Não use o token Bearer do painel no lugar dessas credenciais S3.

Nenhuma variável R2 deve ter prefixo `NEXT_PUBLIC_`. O código usa o SDK S3 com região `auto`. A permissão do token padrão abrange o bucket `clients`; o prefixo da aplicação protege o acesso pelo código, mas não restringe essa credencial no Cloudflare. Como existe também a pasta `tratti`, compartilhe a credencial somente com o backend autorizado. Para isolamento de credencial por projeto, prefira futuramente buckets separados ou credenciais temporárias restritas por caminho.

## 2. Manter o bucket privado

Em **clients → Settings**:

- deixe **Public Development URL** desativada;
- não conecte um domínio público ao bucket de documentos clínicos;
- não adicione regras automáticas de expiração de documentos sem definir a retenção do produto.

A aplicação autoriza o usuário e verifica o proprietário do documento antes de gerar um GET assinado válido por **60 segundos**. Quem tiver esse link consegue baixar durante esse intervalo; links não são persistidos no banco. A marca d’água é servida por uma rota autenticada da própria aplicação.

## 3. Configurar CORS

Abra **R2 → clients → Settings → CORS Policy → Add/Edit → JSON**.

O fluxo atual envia arquivos do navegador para a aplicação e da aplicação para o R2. Portanto, o upload atual não precisa de CORS no R2. Downloads usam uma navegação para um GET assinado; requisições JavaScript diretas ao R2 poderão usar esta regra de leitura:

```json
[
  {
    "AllowedOrigins": [
      "https://clinica-full.gfig.space",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["GET", "HEAD"],
    "AllowedHeaders": ["Range"],
    "ExposeHeaders": ["ETag", "Content-Length", "Content-Type", "Content-Disposition"],
    "MaxAgeSeconds": 3600
  }
]
```

Se já houver regras para `tratti` ou outros projetos, acrescente a regra acima à lista existente em vez de substituir toda a configuração. CORS é definido por bucket e não por pasta. Use as origens reais, sem caminhos e sem barra final. Se trocar o domínio da aplicação, atualize a origem. Em produção, pode remover `localhost`.

Se no futuro implementarmos **PUT assinado diretamente pelo navegador**, acrescente `PUT` em `AllowedMethods` e `Content-Type` em `AllowedHeaders`. Isso não é necessário nesta versão, que valida os bytes no servidor. Não habilite acesso público para corrigir erro de CORS; CORS não substitui autenticação.

Clique em **Save**. A propagação pode levar alguns segundos.

## 4. Aplicar a migration e testar localmente

Em `apps/web`:

```powershell
npm.cmd install
npm.cmd run db:generate
npx.cmd prisma migrate deploy
npm.cmd run storage:check
npm.cmd run dev
```

O comando `storage:check` cria um PNG mínimo em `clinica-full/images/storage-check/`, lê o mesmo arquivo e remove somente o objeto criado pelo próprio teste. Não lista nem altera os documentos existentes. Sem as duas credenciais, ele informa configuração incompleta sem exibir segredos.

Teste pela interface:

1. **Configurações → Contato e endereço → Marca d’água**: envie um PNG/JPG de até 2 MB. O envio salva automaticamente e mostra a prévia.
2. **Paciente → Documentos**: abra um dos seis modelos, revise o texto e clique em **Salvar** ou **PDF**.
3. Após a confirmação de salvamento, use **Baixar PDF salvo** ou **Baixar** na lista.
4. Confira no R2 o objeto em `clinica-full/documents/<userId>/<patientId>/`.
5. Recarregue a página: o documento e a marca d’água devem permanecer disponíveis.

Uploads aceitam PDF, JPG e PNG de até 10 MB. PDFs têm limite de 100 páginas; imagens, de 16 megapixels. A marca d’água é convertida para PNG e reduzida a no máximo 1200×600, sem ampliar a original. Imagens enviadas como documentos também são normalizadas para PNG. Os PDFs gerados preservam os caracteres portugueses; emojis e caracteres fora da fonte padrão geram um erro explícito para revisão.

## 5. Publicar na VPS

Depois de disponibilizar estas alterações no Git:

```bash
cd /srv/projects/clinica-full-v0.1.0
git status --short
git pull --ff-only origin master
cd apps/web
nano .env
```

Adicione as cinco variáveis do início deste guia e preencha as duas credenciais. Preserve as senhas e a chave clínica existentes. Faça o backup PostgreSQL descrito em `docs/vps-twilio-queue-guide.md` antes de aplicar migrations.

```bash
docker compose -f docker-compose.prod.yml --env-file .env config --quiet
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
docker compose -f docker-compose.prod.yml --env-file .env ps -a
docker compose -f docker-compose.prod.yml --env-file .env logs --tail=100 migrate web
```

O serviço `migrate` aplica `20261101000100_private_document_storage` antes de iniciar `web`. O Compose repassa as credenciais somente ao processo web, responsável pelos uploads e PDFs. Reiniciar um container antigo não recarrega variáveis: use `up -d --build` para recriá-lo.

Os arquivos ficam no R2, e o banco guarda seus metadados e vínculos com paciente/profissional. Preserve os dois no plano de backup: restaurar somente o PostgreSQL não restaura um objeto apagado no bucket. O código não fornece exclusão de documentos nesta entrega. Ao substituir a marca d’água, a versão anterior é mantida no bucket para evitar quebra de leituras concorrentes; limpeza e retenção serão tratadas no próximo slice.

## Limites desta entrega

- Assinatura eletrônica e recibos do financeiro continuam pendentes.
- O texto do editor é salvo como um PDF imutável; reedição/versionamento do conteúdo não foi incluída.
- A listagem mostra os 100 documentos mais recentes por paciente.
- Documentos são privados no R2, que aplica sua criptografia de armazenamento. Não foi adicionada criptografia de PDF na aplicação.
- Sem as credenciais, não é possível validar uma gravação real no seu bucket; os testes automatizados usam um adaptador simulado.

Fontes oficiais: [SDK JavaScript S3 no R2](https://developers.cloudflare.com/r2/examples/aws/aws-sdk-js-v3/), [credenciais S3](https://developers.cloudflare.com/r2/get-started/s3/), [CORS](https://developers.cloudflare.com/r2/buckets/cors/), [URLs assinadas](https://developers.cloudflare.com/r2/api/s3/presigned-urls/).
