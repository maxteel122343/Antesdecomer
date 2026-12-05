# Integração Mercado Pago PIX — Escanear Alimento

Este guia descreve a integração completa de compra de créditos de IA via **PIX (Mercado Pago)** usando **Supabase Edge Functions**, **PostgreSQL + RLS**, **RPC atômico idempotente** e **Supabase Realtime**.

---

## 1. Arquitetura de Segurança (Sem Exposição de Credenciais)

- **`MERCADOPAGO_ACCESS_TOKEN`**, **`MERCADOPAGO_WEBHOOK_SECRET`** e **`SUPABASE_SERVICE_ROLE_KEY`** residem **exclusivamente** nas Supabase Edge Functions (`supabase secrets`).
- Nenhum segredo do Mercado Pago ou `service_role` é empacotado no APK Android (`BuildConfig`) ou no frontend Web (`VITE_*`).
- Os pacotes e preços são validados no servidor na tabela `public.credit_packages` — o frontend envia apenas o `package_id` (`pkg_5`, `pkg_20`, `pkg_50`), impedindo adulteração de preço ou quantidade de créditos.

---

## 2. Regra de Créditos do App

- **Saldo inicial:** Todo novo usuário inicia com **50 créditos** (`profiles.credits = 50`).
- **Consumo de IA:** Cada chamada de IA (**Analisar foto com IA**, **Analisar comentário com IA** ou **Chat com IA**) consome **5 créditos** (= **10 acessos** iniciais com 50 créditos).
- **Ações gratuitas:** Tirar/enviar foto do alimento, visualizar comentários similares reais e publicar comentários ou decisões (`BOM PARA MIM` / `RUIM PARA MIM`) **não** consomem créditos.
- **Pacotes disponíveis (`public.credit_packages`):**
  - `pkg_5` — **Pacote Inicial**: R$ 5,00 → **50 créditos** (10 análises)
  - `pkg_20` — **Pacote Popular**: R$ 20,00 → **250 créditos** (+25% bônus, 50 análises)
  - `pkg_50` — **Pacote Pro**: R$ 50,00 → **750 créditos** (+50% bônus, 150 análises)

---

## 3. Variáveis e Segredos Necessários

| Variável | Onde configurar | Obrigatória | Descrição |
| --- | --- | --- | --- |
| `MERCADOPAGO_ACCESS_TOKEN` | Supabase Edge Functions | Sim | Token privado (`APP_USR-...` ou `TEST-...`) para criar e consultar `/v1/payments`. |
| `MERCADOPAGO_PUBLIC_KEY` | Supabase Edge Functions / opcional web | Opcional | Chave pública do app no Mercado Pago. |
| `MERCADOPAGO_WEBHOOK_SECRET` | Supabase Edge Functions | Sim | Assinatura secreta para validar o header `x-signature` HMAC-SHA256 dos webhooks. |
| `SUPABASE_URL` | Supabase Edge Functions | Sim | `https://njiirklbznqexqkittsb.supabase.co` |
| `SUPABASE_ANON_KEY` | Supabase Edge Functions / Secrets AI Studio | Sim | Chave anônima do projeto Supabase. |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Edge Functions | Sim | Chave administrativa para registrar transações e chamar `credit_user_from_transaction`. |

### Como obter as credenciais no Mercado Pago Developers

1. Acesse [mercadopago.com.br/developers/panel](https://www.mercadopago.com.br/developers/panel) e faça login.
2. Clique em **Suas integrações → Criar aplicação** (ex.: `Escanear Alimento`).
3. Escolha **Pagamentos online → Checkout Transparente / API**.
4. No menu lateral esquerdo, entre em **Credenciais de produção** (ou **Credenciais de teste** para Sandbox):
   - Copie **Access Token** → `MERCADOPAGO_ACCESS_TOKEN`.
   - Copie **Public Key** → `MERCADOPAGO_PUBLIC_KEY`.
5. No menu **Webhooks**:
   - Informe a URL de notificação:
     `https://njiirklbznqexqkittsb.supabase.co/functions/v1/mercadopago-webhook`
   - Marque o evento **`Pagamentos` (`payment`)**.
   - Salve para gerar a **Assinatura secreta** e copie para `MERCADOPAGO_WEBHOOK_SECRET`.

---

## 4. Fluxo Ponta a Ponta do Pagamento PIX

1. O usuário abre **Adicionar Créditos** (pelo saldo no topo ou quando `credits < 5` ao tentar usar IA) e escolhe um pacote (`pkg_5`, `pkg_20` ou `pkg_50`).
2. O app (Android ou Web) chama `POST /functions/v1/create-pix-payment` enviando o JWT do usuário logado no header `Authorization: Bearer <access_token>` e `{ "package_id": "pkg_20" }`.
3. A Edge Function `create-pix-payment`:
   - Autentica o usuário via `auth.getUser()`.
   - Busca `price`, `credits_amount` e `name` em `credit_packages`.
   - Cria pagamento PIX dinâmico na API oficial do Mercado Pago (`POST https://api.mercadopago.com/v1/payments`) com `payment_method_id: "pix"` e `notification_url` apontando para o webhook.
   - Salva o registro `pending` em `public.transactions` e retorna `transaction_id`, `qr_code`, `qr_code_base64` e `ticket_url`.
4. O modal exibe o **QR Code PIX** e o botão **Copiar código PIX** (`copia e cola`).
5. **Confirmação em tempo real (dupla camada):**
   - **Webhook (`mercadopago-webhook`):** Valida HMAC-SHA256 (`x-signature`), consulta `GET /v1/payments/{id}` no Mercado Pago e, quando `status === "approved"`, chama `credit_user_from_transaction(p_payment_id)`.
   - **Polling + Realtime:** O app escuta mudanças em `transactions` e `profiles` via Supabase Realtime e também consulta `POST /functions/v1/check-pix-status` a cada 3 segundos enquanto o QR Code estiver aguardando pagamento.
6. A função SQL `credit_user_from_transaction` usa `SELECT ... FOR UPDATE` para garantir **idempotência** (nunca credita duas vezes o mesmo pagamento) e soma `credits` na tabela `profiles`.

---

## 5. O que já está implementado no repositório

- **Migração SQL:** `supabase/migrations/003_credits_mercadopago.sql`
  - Coluna `profiles.credits` (padrão `50`) + atualização da trigger `handle_new_user()`.
  - Tabelas `credit_packages` e `transactions` com **Row Level Security (RLS)**.
  - RPCs `consume_ai_credits(p_cost)` e `credit_user_from_transaction(p_payment_id)`.
  - Publicação Realtime em `transactions` e `profiles`.
- **Edge Functions:**
  - `supabase/functions/create-pix-payment/index.ts`
  - `supabase/functions/mercadopago-webhook/index.ts`
  - `supabase/functions/check-pix-status/index.ts`
- **Apps Android (Jetpack Compose) e Web (React/Vite):**
  - Modal **Adicionar Créditos**, exibição de QR Code PIX, cópia do código PIX, acompanhamento em tempo real e histórico de transações.

---

## 6. Comandos para Publicar no Supabase

```bash
# 1. Aplicar migrações no banco Postgres do Supabase
supabase link --project-ref njiirklbznqexqkittsb
supabase db push

# 2. Definir os segredos no ambiente das Edge Functions
supabase secrets set \
  MERCADOPAGO_ACCESS_TOKEN="APP_USR-..." \
  MERCADOPAGO_PUBLIC_KEY="APP_USR-..." \
  MERCADOPAGO_WEBHOOK_SECRET="sua_assinatura_secreta" \
  SUPABASE_URL="https://njiirklbznqexqkittsb.supabase.co" \
  SUPABASE_SERVICE_ROLE_KEY="seu_service_role_key"

# 3. Publicar as 3 Edge Functions
supabase functions deploy create-pix-payment
supabase functions deploy check-pix-status
# O webhook precisa aceitar requisições externas do Mercado Pago (sem JWT de usuário; valida x-signature HMAC):
supabase functions deploy mercadopago-webhook --no-verify-jwt
```

---

## 7. Exemplo de Payload de Webhook (Mercado Pago)

O Mercado Pago envia um `POST` para `mercadopago-webhook` com headers `x-signature` (`ts=...,v1=...`) e `x-request-id`:

```json
{
  "id": 1234567890,
  "live_mode": true,
  "type": "payment",
  "date_created": "2026-12-05T14:20:00Z",
  "user_id": 987654321,
  "api_version": "v1",
  "action": "payment.updated",
  "data": {
    "id": "9988776655"
  }
}
```

A função verifica o HMAC-SHA256 da string `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`, consulta `GET /v1/payments/9988776655` com `MERCADOPAGO_ACCESS_TOKEN` e só credita os pontos quando `status == "approved"`.
