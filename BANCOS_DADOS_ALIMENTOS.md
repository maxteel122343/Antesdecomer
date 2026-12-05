# Bancos de Dados de Alimentos Integrados

O aplicativo consulta e unifica fontes abertas de dados nutricionais e ingredientes em `FoodDatabasesApi.kt` e `FoodRepository.searchUnifiedFoodDatabases`.

---

## 1. Open Food Facts
- **API v2**: `https://world.openfoodfacts.org/api/v2/`
- **Repositório Servidor**: `github.com/openfoodfacts/openfoodfacts-server`
- **Python SDK (referência para pipelines/scripts)**: `github.com/openfoodfacts/openfoodfacts-python`
- **Como é consultado no app**:
  - `GET /api/v2/search?search_terms={query}&page_size=5&fields=code,product_name,product_name_pt,brands,ingredients_text,ingredients_text_pt,allergens_tags,nutriscore_grade,image_front_small_url,nutriments`
  - `GET /api/v2/product/{barcode}.json`
  - Envia header obrigatório `User-Agent: EscanearAlimento/1.0 (Android)`.
  - Extrai automaticamente alergênicos (`Glúten`, `Lactose`), Nutri-Score, energia (kcal/100g), sódio (mg/100g) e gordura saturada.

## 2. USDA FoodData Central
- **Documentação Oficial**: `https://fdc.nal.usda.gov/api-guide`
- **Endpoint**: `https://api.nal.usda.gov/fdc/v1/foods/search`
- **Como é consultado no app**:
  - `GET /fdc/v1/foods/search?query={query}&api_key={USDA_API_KEY}&pageSize=5`
  - Configurável via `USDA_API_KEY` no `.env.example` (padrão `DEMO_KEY` para testes iniciais).
  - Extrai `fdcId`, descrição oficial, fabricante (`brandOwner`), ingredientes e nutrientes (`Energy`, `Sodium`).

## 3. fooddb (USDA + Open Food Facts Unificados)
- **Referência Open-Source**: `github.com/eait-fit/fooddb`
- **Como o app aplica a unificação**:
  - Na busca paralela (`coroutineScope` com `async` em `FoodRepository.searchUnifiedFoodDatabases`) e após o reconhecimento de imagem da Cloudflare AI, o aplicativo consulta Open Food Facts e USDA simultaneamente, normalizando ambos para o modelo único `ExternalFoodRecord` (`source`, `externalId`, `name`, `brand`, `ingredients`, `nutritionTags`, `caloriesPer100g`, `sodiumMgPer100g`).
  - Na tela **Open Food Facts & USDA** (acessível pelo menu de 3 pontos ou botão voltar), o usuário pode buscar qualquer produto e carregá-lo diretamente na tela principal **Escanear Alimento**.
