# Plano: reconhecimento de alimentos e busca de similares

**Status:** planejamento; não implementar neste momento.  
**Escopo futuro:** versão web. Android/ML Kit fica para uma etapa posterior.

## Objetivo

Reduzir chamadas e custos desnecessários, aproveitar o contexto fornecido pelo usuário e melhorar a busca de alimentos e de fotos semelhantes da comunidade.

## Situação atual observada

- O fluxo web de envio de foto chama modelos de visão da Cloudflare, incluindo ResNet-50 e Llama Vision. A análise está associada ao consumo de créditos da ação de IA.
- A galeria de fotos da comunidade usa embeddings de texto BGE-M3. Ela compara título, descrição, ingredientes e rótulos; não compara diretamente as imagens.
- A busca textual consulta Open Food Facts e USDA FoodData. Não há cache persistente dos resultados dessas consultas.
- Há deduplicação de requisições e estados de carregamento em memória, mas esses dados podem ser consultados novamente após recarregar a página.
- ML Kit, CLIP e SigLIP não estão integrados no fluxo web atual.

## Direção proposta

### 1. Usar primeiro dados já disponíveis

Antes de chamar IA, aproveitar:

- título e descrição informados pelo usuário;
- resultados já armazenados ou em cache;
- consulta por código de barras para produtos embalados;
- Open Food Facts e USDA;
- metadados de análises anteriores, quando existirem.

O envio da foto e a criação do post devem continuar possíveis sem análise automática por IA.

### 2. Tornar a análise de imagem opcional

Oferecer a análise de IA apenas quando os dados existentes não forem suficientes ou quando o usuário pedir. Antes da chamada, informar o custo de créditos e pedir confirmação explícita. Os resultados devem indicar claramente quando forem estimativas.

### 3. Evitar buscas repetidas

Adicionar cache persistente para resultados das APIs, usando uma chave normalizada que considere consulta, fonte e código de barras. Definir prazo de validade e permitir atualizar dados expirados ou solicitar nova consulta.

Guardar resultados de similaridade associados ao post e à versão do modelo, para reutilizá-los em vez de recalcular ao abrir a galeria. A alteração do título, descrição ou imagem deve invalidar os dados de similaridade relacionados.

### 4. Melhorar a similaridade da galeria

Manter título, descrição e ingredientes como sinais de contexto, mas avaliar um modelo de embedding visual — por exemplo, CLIP ou SigLIP — para comparar fotos diferentes do mesmo tipo de alimento. Calcular e guardar a representação uma vez por imagem; comparar com os posts existentes ao publicar, não a cada visualização.

O resultado deve excluir o post atual e priorizar posts de outros usuários. Hash perceptual pode complementar a busca para detectar imagens duplicadas ou quase idênticas, mas não substitui embeddings visuais para reconhecer alimentos em fotos diferentes.

Antes de implementar embeddings visuais, escolher explicitamente onde o modelo será executado e como serão tratados custo, credenciais, armazenamento e privacidade. Não assumir que ML Kit fornece essa capacidade para a versão web.

## Critérios de aceite futuros

- É possível publicar uma foto sem consumir créditos de IA.
- Nenhuma análise de IA ou débito ocorre sem confirmação do usuário.
- Buscas repetidas dentro do prazo de cache reutilizam resultados.
- A galeria continua mostrando resultados textuais enquanto a similaridade visual não estiver disponível.
- Com embeddings visuais, posts semelhantes são encontrados sem recalcular a representação a cada abertura.
- A galeria não recomenda o próprio post nem posts do mesmo autor quando a busca for por conteúdo de outros usuários.
- Erros de API ou de modelo são informados e permitem tentar novamente.

## Fora do escopo desta etapa

- Implementar as mudanças descritas acima.
- Integrar ML Kit ou um modelo CLIP/SigLIP.
- Alterar o aplicativo Android.
- Aplicar novas migrações ou mudar o fluxo de produção.
