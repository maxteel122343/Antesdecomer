# Créditos de IA e pagamentos PIX com Mercado Pago

A Web e o Android usam o mesmo saldo Supabase, os mesmos pacotes e as mesmas Edge Functions. O navegador nunca recebe o Access Token do Mercado Pago nem a `service_role` do Supabase.

## Regras do produto

- Contas novas e visitantes Web recebem 150 créditos (30 análises a 5 créditos cada). Visitantes não podem comprar até entrar em uma conta; saldos já existentes não são alterados.
- Cada análise ou mensagem iniciada pelo usuário com IA custa 5 créditos.
- A publicação do comentário continua gratuita. Se houver saldo, a análise automática que acompanha o envio custa 5 créditos; sem saldo, o comentário é salvo e a análise é ignorada.
- Pacotes: R$ 5 por 50 créditos, R$ 20 por 250 créditos e R$ 50 por 750 créditos.
- O saldo comprado só é atualizado depois da confirmação autoritativa do pagamento pelo Mercado Pago.

## Arquitetura

1. A Web solicita um pacote por `package_id` usando a sessão autenticada.
2. `create-pix-payment` consulta preço e créditos no banco e cria o PIX pela API do Mercado Pago.
3. O QR Code e o código PIX são devolvidos ao modal Web; o saldo não é alterado nesta etapa.
4. `mercadopago-webhook` valida a assinatura HMAC, consulta o pagamento diretamente no Mercado Pago e confere valor, moeda, pacote, usuário e referência antes de creditar.
5. `check-pix-status` repete a consulta autenticada durante a espera. A Web combina polling a cada 3 segundos com Supabase Realtime.
6. `credit_user_from_transaction` bloqueia a linha da transação e credita uma única vez. O cliente não pode atualizar diretamente `profiles.credits` nem executar essa RPC.

## Preparação do Supabase

Execute as migrations em ordem, no projeto Supabase correto:

1. `supabase/migrations/001_initial_schema.sql`
2. `supabase/migrations/002_feed_likes_comments.sql`
3. `supabase/migrations/003_credits_mercadopago.sql`
4. `supabase/migrations/004_food_ate_likes.sql`
5. `supabase/migrations/005_profile_avatars.sql`
6. `supabase/migrations/006_credits_mercadopago.sql`
7. `supabase/migrations/007_default_ai_credits.sql`

Configure no Supabase os secrets `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`. As Edge Functions também precisam das variáveis Supabase `SUPABASE_URL`, `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY`; o Supabase normalmente as disponibiliza no ambiente das Functions. Nunca coloque o Access Token, a assinatura do webhook ou a `service_role` em `.env` da Web, Vercel, Android ou código-fonte.

Publique as três Functions:

```powershell
supabase functions deploy create-pix-payment --remote=njiirklbznqexqkittsb
supabase functions deploy check-pix-status --remote=njiirklbznqexqkittsb
supabase functions deploy mercadopago-webhook --no-verify-jwt --remote=njiirklbznqexqkittsb
```

O webhook precisa aceitar chamadas externas do Mercado Pago; a validação é feita pela assinatura HMAC obrigatória, não por JWT de usuário.

## Preparação do Mercado Pago

No painel de desenvolvedores do Mercado Pago:

1. Crie ou selecione a aplicação de pagamentos e use as credenciais de produção ou de teste adequadas.
2. Configure a URL de notificação como `https://njiirklbznqexqkittsb.supabase.co/functions/v1/mercadopago-webhook`.
3. Ative notificações do tipo `payment`.
4. Copie o Access Token para o secret `MERCADOPAGO_ACCESS_TOKEN` e a chave de assinatura para `MERCADOPAGO_WEBHOOK_SECRET`.

Não é necessária uma chave pública do Mercado Pago para exibir o PIX Copia e Cola retornado pela API.

## Web e Vercel

A Web chama as Edge Functions via `supabase.functions.invoke`, usando a sessão do usuário. A Vercel precisa apenas das variáveis públicas de conexão Supabase já usadas pelo app (`SUPABASE_URL` e `SUPABASE_ANON_KEY`, ou os equivalentes `VITE_*`). Não adicione credenciais Mercado Pago à Vercel.

## Verificação após publicar

1. Confirme no Supabase que `profiles.credits` existe e os três pacotes estão ativos.
2. Confirme que as três Edge Functions foram publicadas e que os secrets estão configurados.
3. Em ambiente de teste do Mercado Pago, entre na Web com uma conta autenticada e gere um PIX.
4. Confirme o pagamento de teste, aguarde o status `Aprovado` e verifique se o saldo aumenta exatamente uma vez.
5. Reenvie a mesma notificação ou consulte o status novamente: a operação deve continuar idempotente.
6. Verifique que um usuário não autenticado não consegue criar pagamentos e que um usuário não consegue consultar a transação de outra conta.
