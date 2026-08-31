# Orçamento Familiar iOS — v2.0 (cópia iOS)

> Cópia do projeto original `orcamento-familiar` adaptada para iOS (PWA).

Aplicativo de **controle mensal de receitas e despesas da família**, 100% offline
(os dados ficam somente no aparelho).

## Objetivos e premissas

- Registrar receitas (fixas e variáveis), despesas fixas (por categoria e item),
  despesas variáveis e aplicações.
- **Ler notas fiscais por foto** (OCR com Tesseract.js, processado no próprio aparelho,
  sem enviar nada para a nuvem).
- **Lançar por voz** (reconhecimento de fala pt-BR).
- Metas (limites) de gasto por categoria, com aviso ao ultrapassar.
- Visão por mês: resumo, evolução de 6 meses, relatórios e síntese de caixa.
- Backup e restauração em JSON + exportação em CSV.
 - Funciona como PWA no navegador, como aplicativo Android (WebView) e como PWA instalável no iOS (Safari → Compartilhar → Adicionar à Tela de Início).

## Estrutura (nova, em ES Modules)

```
index.html            shell único, ícones SVG inline, telas
css/app.css           design system (tokens, componentes, telas)
js/
  data.js             modelo de dados, categorias, cálculos e formatação
  store.js            IndexedDB + estado reativo + migração do v1
  charts.js           gráficos SVG leves (rosca e tendência) — sem Chart.js
  ui.js               utilitários de interface
  ocr.js              OCR local (Tesseract.js) + leitura da nota
  voz.js              interpretação de fala em português
  app.js              orquestração, telas e eventos
vendor/tesseract/     engine de OCR (offline)
assets/               ícones
manifest.webmanifest
```

## Por que a estrutura mudou

- **ES Modules + estado reativo**: telas renderizam a partir de um único estado,
  em vez de scripts globais espalhados.
- **Sem Service Worker**: o v1 sofria com cache obsoleto ("Processando… travado").
  A v2 não registra service worker — atualização sempre vem limpa.
- **Gráficos SVG leves**: remove a dependência de Chart.js (~200 KB) mantendo
  visual profissional.
- **Porta fixa no Android (8765)**: no v1 a porta era aleatória a cada abertura,
  o que zerava os dados (IndexedDB é separado por origem). Na v2 os dados
  persistem entre sessões.
- **Migração automática**: na primeira execução, os dados do v1 são importados
  (nada se perde).

## Como testar no navegador

```
python serve.py
# abra http://127.0.0.1:8000/
```

## Como gerar o APK Android

O projeto Android vive em `D:\apk-build\orcamento` e usa estes assets como
conteúdo do WebView. Após alterar os arquivos aqui, sincronize:

```
robocopy . D:\apk-build\orcamento\app\src\main\assets /MIR /XD .git
```

e faça o build:

```
set JAVA_HOME=D:\apk-build\jdk17
set ANDROID_HOME=D:\apk-build\sdk
set GRADLE_USER_HOME=D:\apk-build\.gradle
D:\apk-build\gradle\gradle-8.9\bin\gradle.bat -p D:\apk-build\orcamento assembleDebug --no-daemon
```

O APK sai em `D:\apk-build\orcamento\app\build\outputs\apk\debug\app-debug.apk`.

## Privacidade

Nada é enviado para a internet. OCR, voz, dados e fotos são processados e
armazenados exclusivamente neste aparelho.