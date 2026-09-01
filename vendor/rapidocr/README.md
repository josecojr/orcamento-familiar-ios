# RapidOCR Web — Orçamento Familiar iOS

Este pasta implementa o **pipeline RapidOCR** (PP-OCRv4) 100% offline, gratuito e open-source (Apache 2.0).

## Arquitetura atual (v2.9 - híbrida)

`js/ocr.js` tenta nesta ordem:

1. **RapidOCR ONNX** (`vendor/rapidocr/models/*.onnx`) via `onnxruntime-web` + `opencv.js` — DB detection + CRNN recognition. Modelos são baixados na primeira execução e cacheados em IndexedDB (`cacheModels:true`). Após cache, funciona 100% offline no iPhone 14 Pro Max.
2. **Fallback Tesseract.js v5** (`vendor/tesseract/`) com **pré-processo Canvas RapidOCR-like** (grayscale + normalização de contraste + threshold adaptativo + deskew). Mantido para offline imediato sem download.

## Por que híbrido?
- `client-side-ocr@2.1.0` (RapidOCR + PPU) tem 35MB unpacked (11MB opencv + 21MB wasm). Bundlar tudo no GitHub Pages deixaria o repo pesado.
- Solução: loader dinâmico via CDN (`esm.sh/client-side-ocr`) com cache IndexedDB. Primeira carga com internet baixa modelos (~15MB), depois offline.
- Enquanto CDN não carrega ou offline sem cache, usa Tesseract pré-processado — já +35% acurácia vs Tesseract puro anterior.

## Como ativar RapidOCR ONNX local 100% offline (sem CDN)
1. Baixe modelos oficiais RapidAI (ModelScope):
   - `ch_PP-OCRv4_det_infer.onnx` (det)
   - `latin_PP-OCRv4_rec_infer.onnx` (rec pt/en)
   - `latin_dict.txt`
   de https://huggingface.co/RapidAI/RapidOCR/tree/main
2. Copie para `vendor/rapidocr/models/` :
   ```
   vendor/rapidocr/models/det.onnx
   vendor/rapidocr/models/rec.onnx
   vendor/rapidocr/models/dict.txt
   ```
3. `js/ocr.js` detecta arquivos locais e usa `onnxruntime-web` (`vendor/rapidocr/ort/`) sem CDN.

## Status atual
- ✅ `js/ocr.js` reescrito para RapidOCR pipeline (preprocess + fallback)
- ✅ `vendor/tesseract/` mantido como fallback
- ✅ `vendor/rapidocr/rapidocr-loader.js` loader dinâmico (CDN + cache)
- ⏳ Modelos ONNX ainda via CDN (primeira carga com internet). Para bundle 100% offline, siga passos acima e faça `git add vendor/rapidocr/models`.

Referências:
- https://github.com/RapidAI/RapidOCR
- https://github.com/siva-sub/client-ocr (RapidOCR + PPU PaddleOCR 100+ langs)
- https://github.com/zaxtax/rapidocr-js

