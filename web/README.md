# Escanear Alimento — Versão Web (PC e Navegador Mobile)

## Como executar no PC / Navegador

1. Entre na pasta `web/`:
   ```bash
   cd web
   npm install
   ```
2. Copie `.env.example` para `.env` e preencha suas chaves:
   ```bash
   cp .env.example .env
   ```
   - `VITE_SUPABASE_URL=https://njiirklbznqexqkittsb.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<sua_anon_key>`
   - `CLOUDFLARE_ACCOUNT_ID=<seu_account_id>` (somente no servidor)
   - `CLOUDFLARE_API_TOKEN=<seu_api_token>` (somente no servidor; sem prefixo `VITE_`)
   - `USDA_API_KEY=DEMO_KEY` (server-side; use a personal key here if you have one)
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:5173` no navegador do PC ou celular na mesma rede.

## Recursos incluídos na Versão Web
- Feed vertical estilo TikTok (`scroll-snap-type: y mandatory`) alternando entre posts de vários usuários.
- Modal completo de **Comentários** idêntico ao aplicativo mobile (`Críticos`, `Alertas`, `Positivos`, miniaturas, curtidas com coração, respostas, `é um decisor?`, destaque verde `Marcado como decisivo`, `Análise IA`, e barra inferior).
- Persistência completa no Supabase (`food_scans`, `comments`, `post_likes`, `comment_likes`, `comment_decisors`, `decisions`, `user_preferences`, Storage `food-scans`/`profile-avatars` e Realtime). A migration `../supabase/migrations/005_profile_avatars.sql` habilita upload seguro de avatar e a atualização da foto nos posts do autor.
- A galeria compara o nome, a descrição e os ingredientes identificados pela IA com posts recentes da comunidade usando embeddings multilíngues BGE-M3. Uma proteção por família alimentar evita, por exemplo, combinar pizza com hambúrguer; selecionar uma foto da comunidade abre o post original e seus comentários. A comparação é semântica do alimento descrito pela IA, não comparação de pixels.
- Cada post oferece as abas **Comentários**, **Informações** e **Chat**. O Chat resume dados nutricionais cadastrados e aceita perguntas de acompanhamento; calorias e porções ausentes são mostradas como indisponíveis, sem estimativas da IA. Ao selecionar uma correspondência da API, o resumo e a conversa passam a usar esse produto; ao abrir um post comunitário similar, o Chat usa os dados do post original.
- O botão de joinha ao lado de **JÁ COMI** registra uma confirmação por usuário e alimento no Supabase. Aplique a migration `../supabase/migrations/004_food_ate_likes.sql` antes de usar esse recurso; é necessário estar autenticado.
- Carteira de créditos com pacotes PIX Mercado Pago. Novas contas e visitantes recebem 150 créditos (30 análises); a Web usa as Edge Functions compartilhadas com o Android. Aplique `../supabase/migrations/006_credits_mercadopago.sql` e `../supabase/migrations/007_default_ai_credits.sql` e siga [`../MERCADO_PAGO_INTEGRACAO.md`](../MERCADO_PAGO_INTEGRACAO.md) para publicar as Functions e configurar os secrets no Supabase.
- Proxy de desenvolvimento `/api/cf-ai` em `vite.config.ts` para evitar bloqueio CORS nas chamadas à Cloudflare Workers AI durante desenvolvimento local.
- A rota `api/cf-ai.js` faz o proxy seguro da Cloudflare AI em produção; o token nunca é enviado ao navegador.
- A rota `api/usda.js` consulta o USDA no servidor; a chave USDA não é enviada ao navegador. A busca também consulta o Open Food Facts.

## Deploy na Vercel

Configure o diretório raiz do projeto como `web`, com o comando de build `npm run build` e a pasta de saída `dist`. Cadastre estas variáveis no projeto Vercel:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `CLOUDFLARE_ACCOUNT_ID` (somente no servidor; sem prefixo `VITE_`)
- `CLOUDFLARE_API_TOKEN` (marcada como segredo; não use o prefixo `VITE_`)
- `USDA_API_KEY` (marcada como segredo; sem prefixo `VITE_`, opcional — usa `DEMO_KEY` se não estiver definida)

Os tokens Cloudflare e USDA são usados apenas pelas funções serverless e não devem ser colocados em variáveis `VITE_*`.

As credenciais privadas do Mercado Pago e a `SUPABASE_SERVICE_ROLE_KEY` ficam somente nos secrets das Supabase Edge Functions; não as cadastre na Vercel nem no bundle Web.
