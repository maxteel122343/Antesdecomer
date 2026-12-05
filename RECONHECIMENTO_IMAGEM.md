# Reconhecimento de Imagem & Análise IA — Cloudflare Workers AI

## Endpoint Base Utilizado
```
https://api.cloudflare.com/client/v4/accounts/{CLOUDFLARE_ACCOUNT_ID}/ai/run/{model}
```
Implementado em `app/src/main/java/com/example/data/remote/CloudflareAiApi.kt`.

---

## Modelos Utilizados

1. **Classificação Rápida**: `@cf/microsoft/resnet-50`
   - Recebe os bytes JPEG (`application/octet-stream`) da foto capturada e retorna rótulos preliminares de categoria alimentar com confiança.
2. **Reconhecimento Multimodal e Descrição**: `@cf/meta/llama-3.2-11b-vision-instruct`
   - Recebe a imagem em Base64 (`data:image/jpeg;base64,...`) junto com os hints do ResNet-50 e retorna JSON estruturado com:
     - `food_name` (nome do alimento em português)
     - `description` (resumo nutricional)
     - `ingredients` (lista de ingredientes prováveis)
     - `nutrition_tags` (ex: *Alto em sódio*, *Glúten*, *Calorias elevadas*, *Gordura saturada*)
3. **Cruzamento Científico (Comentário × Ingredientes)**: `@cf/meta/llama-3.1-8b-instruct`
   - Chamado sempre que o usuário publica um comentário ou experiência ("JÁ COMI", ex: *"me deixou com náusea"*).
   - Cruza o relato com os ingredientes do alimento e retorna `scientific_explanation`, `accuracy_percent` (0–100%) e `matched_ingredients`, exibidos em notificação destacada na tela e gravados em `ai_analyses`.

---

## Variáveis de Ambiente Necessárias (Secrets Panel)

Definidas em `.env.example` e injetadas via `Secrets Gradle Plugin` em `BuildConfig`:
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

---

## O que já está integrado vs. o que ainda falta

### Integrado no Código
- Pipeline completo em `FoodRepository.scanFoodPhoto`:
  1. Compressão JPEG + upload no Supabase Storage (`food-scans`).
  2. Chamada sequencial/integrada ao `@cf/microsoft/resnet-50` e `@cf/meta/llama-3.2-11b-vision-instruct`.
  3. Consulta automática em **Open Food Facts** e **USDA FoodData Central** com o nome identificado.
  4. Persistência do resultado na tabela `food_scans` do Supabase.
  5. Inserção automática da foto tirada na galeria horizontal **Fotos similares** com efeito de flash de câmera.
- Cruzamento científico de comentários em `FoodRepository.postCommentAndAnalyze` usando `@cf/meta/llama-3.1-8b-instruct`.

### O que falta para execução real em produção
- Inserir `CLOUDFLARE_ACCOUNT_ID` e `CLOUDFLARE_API_TOKEN` válidos no painel **Secrets** do AI Studio.
- Para distribuição pública em loja (produção), recomenda-se mover as chamadas da Cloudflare Workers AI para uma **Supabase Edge Function** para não expor o `CLOUDFLARE_API_TOKEN` no APK do cliente.
