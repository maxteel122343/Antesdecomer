# Integração Supabase — Escanear Alimento (Android + Web)

## Projeto Configurado
- **Project URL**: `https://njiirklbznqexqkittsb.supabase.co`
- **Anon Key**: Configurada via `SUPABASE_ANON_KEY` (Secrets Panel / `.env` no Android e `VITE_SUPABASE_ANON_KEY` em `web/.env`).

---

## O que já está integrado (Android Kotlin + Web React)

1. **Autenticação (Supabase GoTrue Auth)**
   - Cadastro com e-mail, senha e nome de exibição (`POST /auth/v1/signup`).
   - Login com e-mail e senha (`POST /auth/v1/token?grant_type=password`).
   - Logout remoto + persistência local de sessão (`DataStore` no Android / `@supabase/supabase-js` `localStorage` na Web).

2. **Banco de Dados Postgres + RLS**
   - `profiles`: perfil e pontuação de leitura consciente (30s+).
   - `foods` e `food_scans`: catálogo e posts do feed estilo TikTok (`author_name`, `author_handle`, `likes_count`, `comments_count`).
   - `comments`: comentários (`critical`, `alert`, `positive`), `likes_count`, `decisor_count` e respostas aninhadas (`parent_comment_id`).
   - `post_likes`, `comment_likes` e `comment_decisors`: persistência por usuário das curtidas em posts, curtidas em comentários e marcações **é um decisor?**.
   - `decisions`: listas pessoais Verde (`good`) e Vermelha (`bad`).
   - `user_preferences`: respostas de alergias/intolerâncias.
   - `ai_analyses`: explicações científicas geradas ao cruzar comentário × ingredientes.

3. **Storage & Realtime**
   - Bucket `food-scans` para upload das fotos capturadas no Android e na Web.
   - Bucket `profile-avatars` para fotos de perfil; cada usuário pode enviar arquivos apenas para sua própria pasta.
   - As fotos de perfil ficam no Auth e em `profiles`, e são refletidas nos posts do autor.
   - Canal Realtime escutando `INSERT` em `comments`, `post_likes` e `comment_likes`.

---

## Ações no SQL Editor do Supabase

Execute em ordem no **SQL Editor** do painel Supabase:
1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_feed_likes_comments.sql`
3. `supabase/migrations/003_credits_mercadopago.sql`
4. `supabase/migrations/004_food_ate_likes.sql`
5. `supabase/migrations/005_profile_avatars.sql`
6. `supabase/migrations/006_credits_mercadopago.sql`
7. `supabase/migrations/007_default_ai_credits.sql`

Para configurar os pagamentos PIX e publicar as Edge Functions, siga
[`MERCADO_PAGO_INTEGRACAO.md`](./MERCADO_PAGO_INTEGRACAO.md).
