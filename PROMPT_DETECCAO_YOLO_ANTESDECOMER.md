# Prompt: Nova Função de Detecção Multi-Item com Ultralytics YOLO no Antesdecomer

**Arquivo gerado para uso como prompt de implementação.**  
**Importante:** Este documento **não altera** nenhum arquivo do repositório `Antesdecomer`. É apenas especificação + prompt.

---

## Repositório Ultralytics (referência obrigatória)

Esta nova função deve ser implementada **usando o repositório Ultralytics YOLO**.

- **Fork oficial do projeto:** https://github.com/maxteel122343/ultralytics  
- **Repositório original:** https://github.com/ultralytics/ultralytics  
- Documentação: https://docs.ultralytics.com/

Todo o modelo de detecção, exportação (LiteRT / ONNX / TFLite) e exemplos de uso devem partir deste repositório.

---

## Imagens de referência (exemplos de escaneamento)

As imagens ilustrativas foram geradas para exemplificar a experiência desejada:

1. **Mockup da tela do app** (câmera ao vivo com caixas de detecção + pontos positivos/negativos)
2. **Foto de prato brasileiro** com overlay de detecção YOLO (feijão, arroz, frango, brócolis)

Coloque essas imagens na pasta de documentação ou assets de referência do projeto quando for implementar.

---

## Contexto atual do Antesdecomer (análise)

- App Android (Kotlin + Jetpack Compose) + versão web.
- Tela principal de escaneamento: `ScanFoodScreen.kt` + `ScanViewModel`.
- Fluxo atual de IA (Cloudflare Workers AI):
  - ResNet-50 para classificação rápida da imagem inteira.
  - Llama 3.2 Vision (`@cf/meta/llama-3.2-11b-vision-instruct`) para nome, descrição, ingredientes e tags nutricionais.
  - Depois consulta Open Food Facts + USDA FoodData Central.
- Persistência no Supabase (`food_scans`, etc.).
- Já existe câmera, galeria, créditos de IA e abas de Críticos / Alertas / Positivos.

**Limitação atual:** A análise trata a foto como um único alimento. Não detecta itens individuais no prato (ex.: feijão + arroz + frango separados).

---

## Objetivo da nova função

Quando o usuário escolher **“Escanear Alimento”** e apontar a câmera:

1. **Detecção em tempo real (ou quase)** com Ultralytics YOLO dos itens de comida presentes.
2. Desenhar caixas delimitadoras + labels em português sobre cada item.
3. Ao clicar/tocar em um item detectado, exibir **pontos positivos e negativos** daquele alimento específico (gerados por IA).
4. Exemplos:
   - Feijão → “Rico em ferro”, “Fonte de proteína vegetal”, “Pode conter alto teor de sódio se temperado”…
   - Peixe / Salmão → “Rico em ômega-3”, “Fonte de proteína magra”, “Atenção a mercúrio em excesso”…
   - Arroz branco → “Fonte de energia”, “Baixo em fibras”, etc.

**Fluxo desejado:**
```
Câmera → YOLO (Ultralytics) detecta itens (local ou edge) → Usuário toca em um item 
→ Recorta a região ou usa o label → IA (Cloudflare existente) gera pontos positivos/negativos 
→ Exibe cards verdes (positivos) e vermelhos (negativos) abaixo ou em modal
```

---

## Prompt de implementação (copie e cole no Cursor / Claude / Grok / etc.)

```
Você é um engenheiro sênior Android (Kotlin + Jetpack Compose) e especialista em visão computacional.

Contexto do projeto:
- Repositório Antesdecomer (app de escaneamento de alimentos).
- Já existe integração com Cloudflare Workers AI (ResNet-50 + Llama Vision + Llama texto).
- **REPOSITÓRIO ULTRALYTICS (obrigatório):** Use o fork https://github.com/maxteel122343/ultralytics (original: https://github.com/ultralytics/ultralytics) para toda a parte de detecção YOLO.
- NÃO altere arquivos existentes de forma destrutiva. Crie novos arquivos / novos componentes / nova função.

Tarefa:
Implementar uma NOVA função de “Detecção Multi-Item em Tempo Real” no fluxo de “Escanear Alimento” usando o repositório Ultralytics.

Requisitos funcionais:

1. Detecção com Ultralytics YOLO
   - Usar modelo YOLO (preferencialmente YOLO11n ou YOLO26n exportado para LiteRT/TFLite ou ONNX Runtime) a partir do repositório Ultralytics.
   - Rodar preferencialmente on-device para baixa latência e menor consumo de créditos.
   - Detectar múltiplos alimentos no frame da câmera (feijão, arroz, frango, peixe, salada, brócolis, etc.).
   - Desenhar bounding boxes + labels em português sobre o preview da câmera (CameraX).
   - Filtrar apenas classes relacionadas a comida (ou treinar/fine-tune depois em dataset de alimentos).

2. Interação
   - Usuário aponta a câmera e vê as caixas aparecendo em tempo real.
   - Ao tocar em uma caixa (item detectado), abrir painel ou bottom sheet com:
     - Nome do alimento
     - Lista de **Pontos Positivos** (verde)
     - Lista de **Pontos Negativos** (vermelho / alerta)
     - Opcional: link para consulta Open Food Facts / USDA

3. Geração dos pontos positivos e negativos (IA)
   - Após a detecção, chamar a IA já existente (Cloudflare) passando o nome do item detectado + crop da região (se possível).
   - Prompt sugerido para a IA:
     “Você é nutricionista. Para o alimento ‘{nome}’, liste:
      - 3 a 5 pontos POSITIVOS (nutrientes, benefícios)
      - 2 a 4 pontos NEGATIVOS ou de atenção (excesso, alergias comuns, processado, etc.)
      Responda apenas em JSON:
      {
        \"positivos\": [\"Rico em ferro\", \"Fonte de proteína vegetal\"],
        \"negativos\": [\"Pode ser alto em sódio se temperado\"]
      }”
   - Exibir os resultados de forma clara, reutilizando o visual das abas Críticos / Alertas / Positivos já existentes.

4. Integração com o app atual
   - Nova tela ou modo dentro do fluxo de câmera (CameraScannerScreen ou nova tela).
   - Manter o fluxo antigo de análise de imagem inteira como opção.
   - Salvar os scans com os itens detectados no Supabase (nova estrutura ou campo adicional).
   - Respeitar o sistema de créditos (detecção local não consome crédito; geração de pontos positivos/negativos sim).

5. Tecnologias recomendadas
   - CameraX para preview.
   - Modelo YOLO exportado a partir do repositório Ultralytics: `yolo export model=yolo11n.pt format=litert` ou ONNX.
   - LiteRT (antigo TFLite) ou ONNX Runtime para Android.
   - Compose Canvas ou Overlay para desenhar as caixas.
   - Reutilizar CloudflareAiClient para a parte generativa.

6. Entregáveis esperados
   - Novos arquivos Kotlin (Detector, ViewModel, Composable de overlay).
   - Instruções de como colocar o modelo .tflite / .onnx em assets.
   - Exemplo de prompt final usado na IA.
   - (Opcional) Script de export do modelo a partir do fork Ultralytics.

Exemplos de resultado esperado:
- Prato com feijão → caixa “Feijão” → ao clicar: Positivos: Rico em ferro, Fibras, Proteína vegetal | Negativos: Alto sódio (se enlatado), Gases.
- Peixe → Positivos: Rico em ômega-3, Proteína de alta qualidade | Negativos: Atenção a mercúrio, Pode ter alto teor de gordura dependendo do preparo.

Mantenha o código limpo, seguindo a arquitetura atual (ViewModel + Repository + Cloudflare) e sempre referenciando o repositório Ultralytics para a parte de detecção.
```

---

## Próximos passos sugeridos

1. Clonar ou usar o fork do Ultralytics: https://github.com/maxteel122343/ultralytics
2. Exportar um modelo YOLO leve:
   ```bash
   pip install ultralytics
   yolo export model=yolo11n.pt format=litert imgsz=640
   ```
3. Colocar o `.tflite` em `app/src/main/assets/models/`.
4. Implementar o detector on-device + overlay Compose.
5. Conectar o toque no item à chamada existente da Cloudflare para gerar positivos/negativos.
6. Testar com pratos reais (feijão, arroz, peixe, etc.).

---

**Arquivo criado apenas como documentação/prompt.**  
Nenhum código do repositório Antesdecomer foi modificado.
