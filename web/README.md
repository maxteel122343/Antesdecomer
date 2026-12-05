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
   - `VITE_CLOUDFLARE_ACCOUNT_ID=<seu_account_id>`
   - `VITE_CLOUDFLARE_API_TOKEN=<seu_api_token>`
   - `VITE_USDA_API_KEY=DEMO_KEY`
3. Inicie o servidor de desenvolvimento:
   ```bash
   npm run dev
   ```
   Acesse `http://localhost:5173` no navegador do PC ou celular na mesma rede.

## Recursos incluídos na Versão Web
- Feed vertical estilo TikTok (`scroll-snap-type: y mandatory`) alternando entre posts de vários usuários.
- Modal completo de **Comentários** idêntico ao aplicativo mobile (`Críticos`, `Alertas`, `Positivos`, miniaturas, curtidas com coração, respostas, `é um decisor?`, destaque verde `Marcado como decisivo`, `Análise IA`, e barra inferior).
- Persistência completa no Supabase (`food_scans`, `comments`, `post_likes`, `comment_likes`, `comment_decisors`, `decisions`, `user_preferences`, Storage `food-scans` e Realtime).
- Proxy de desenvolvimento `/api/cf-ai` em `vite.config.ts` para evitar bloqueio CORS nas chamadas à Cloudflare Workers AI durante desenvolvimento local.
