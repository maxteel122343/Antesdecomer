# Funcionalidades Implementadas — Escanear Alimento (Android + Versão Web)

## Versão Android (Kotlin + Jetpack Compose) & Versão Web (`/web/` React + Vite + Tailwind)

1. **Feed Vertical Estilo TikTok**
   - Navegação vertical (`VerticalPager` no Android / `scroll-snap-type: y mandatory` na Web) permitindo deslizar entre posts reais de diferentes usuários (`@nutri.juliana`, `@rafael.costa`, `@marina.fit`, `@chef.lucas` e novos scans da comunidade).
   - Curtidas no post com coração e contador sincronizados no Supabase (`post_likes`).

2. **Tela Principal ("Escanear Alimento")**
   - Cabeçalho com voltar/busca em bases externas, título **"Escanear Alimento"**, câmera e menu 3 pontos.
   - Abas **Críticos** (vermelho), **Alertas** (amarelo) e **Positivos** (verde).
   - Tags nutricionais acima da foto + seção **JÁ COMI** / **Deixe seu comentário...** sobreposta na foto.
   - Coluna de comentários sobreposta à foto parando antes da galeria **Fotos similares**.
   - Timer de leitura com recompensa aos **30+ segundos**, música clássica opcional, botões **BOM PARA MIM / RUIM PARA MIM** e pergunta rápida no rodapé.

3. **Modal Completo de Comentários**
   - Aberto ao tocar em **ver mais**, **Ver X comentários** ou **Análise IA**.
   - Topo **"Comentários"** com voltar e denúncia + abas sublinhadas **Críticos / Alertas / Positivos**.
   - Cards com miniatura do alimento à esquerda, avatar, `@usuario`, tempo, texto, curtidas com coração (`comment_likes`), contagem de respostas, indicador colorido, botão **é um decisor?**, lista de avatares **Decisor**, destaque verde **"Marcado como decisivo"**, **Responder...**, **Análise IA**, compartilhar e barra inferior (`Feed | Comentários | Avaliações | Perfil`).

4. **IA, Câmera & Bases Nutricionais**
   - Cloudflare Workers AI (`@cf/microsoft/resnet-50`, `@cf/meta/llama-3.2-11b-vision-instruct`, `@cf/meta/llama-3.1-8b-instruct`).
   - Open Food Facts API v2 + USDA FoodData Central unificados.
   - Autenticação completa e listas pessoais Verde/Vermelha persistidas no Supabase.
