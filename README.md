# Orçamento Familiar

Aplicativo PWA (instalável no Android) para controle de despesas mensais de um orçamento familiar, com leitura de notas fiscais por foto. A estrutura de categorias, seções e cálculos segue a planilha **"Orçamento Doméstico — Você S/A"**.

## Funcionalidades

- **Leitura de notas fiscais por foto**: fotografe o cupom/nota com a câmera ou escolha da galeria; o OCR (Tesseract.js) extrai loja, data, total, pagamento e itens — tudo **local, offline e gratuito** (sem chave de API, sem nuvem).
- **Entrada por voz (ditado)**: diga "despesa supermercado cinquenta reais e trinta centavos" ou "recebi o salário de dois mil reais"; o app reconhece a fala (Web Speech API, nativa do Chrome no Android), entende valores por extenso e preenche o lançamento para você confirmar.
- **Lançamento manual**: despesas fixas/variáveis, receitas fixas/variáveis e aplicações (A–D).
- **Categorias da planilha**: Habitação, Saúde, Transporte, Despesas Pessoais, Educação, Lazer, Outros — com todos os itens da planilha (aluguel, energia, supermercado, plano de saúde, combustível, etc.).
- **Auto-categorização**: a loja da nota sugere automaticamente a categoria (ex.: "PADARIA" → Habitação/Padaria).
- **Metas por categoria**: defina um limite mensal por categoria; as barras do início mostram o progresso (vermelho = estourou).
- **Gráficos**: distribuição de despesas (pizza) e evolução de despesas × renda dos últimos 6 meses — Chart.js local/offline.
- **Exportar/importar**: backup completo em JSON (lançamentos + metas + fotos) e exportação em CSV para Excel/planilha.
- **Dashboard mensal**: renda familiar, despesas por categoria, saldo do mês, sobra anterior e fluxo de caixa livre.
- **Relatório mensal**: tabelas no formato da planilha (receitas fixas, receitas variáveis, despesas fixas por categoria, despesas variáveis, investimentos).
- **Offline**: funciona 100% sem internet (dados e fotos ficam no aparelho, IndexedDB).

## Como usar

Como não é possível instalar um PWA por arquivo, o app precisa ser servido (HTTP ou HTTPS). Opções:

### 1. Localmente (testes no computador)

```powershell
# dentro da pasta orcamento-familiar
python -m http.server 8000
```

Abra `http://localhost:8000` no navegador (Chrome/Edge). Dica: use o DevTools > dispositivo móvel para ver como fica no celular.

### 2. No celular Android (instalação real) — APK pronto

O app também foi empacotado como **APK Android** (`D:\Orcamento-Familiar.apk`, ~4,9 MB) usando WebView + servidor HTTP local (necessário para o OCR e o service worker funcionarem dentro do WebView). Para instalar:

1. Copie o arquivo **`Orcamento-Familiar.apk`** para o celular (Google Drive, cabo USB, WhatsApp para você mesmo etc.).
2. No celular, abra o arquivo e toque em instalar.
3. Se pedir, habilite **"Instalar apps desconhecidos"** para o aplicativo usado (Drive/arquivos/navegador).
4. Pronto: o app aparece na tela inicial como **Orçamento Familiar**, 100% offline — dados e fotos ficam no aparelho (IndexedDB).

> **Notas do APK**:
> - O ditado por voz (Web Speech API) **não funciona dentro do WebView** (limitação do sistema Android). O app detecta e avisa; o restante (OCR de nota, manual, gráficos, metas, exportar/importar) funciona normalmente.
> - Para recriar o APK, o build é 100% gratuito e local (JDK 17 + Android SDK + Gradle em `D:\apk-build\`).

> **Alternativa (PWA via HTTPS)**: a câmera e a instalação como PWA exigem um servidor **HTTPS**. Formas gratuitas:
> - **Serveo** (túnel, sem instalar nada): `ssh -R 80:localhost:8000 serveo.net`
> - **Cloudflare Tunnel** (`cloudflared tunnel --url http://localhost:8000`), gratuito.
> - Subir a pasta em **Netlify Drop** ou **GitHub Pages** (gratuitos).
>
> Depois, no celular: abra o endereço HTTPS no Chrome → menu ⋮ → **Adicionar à tela inicial** → **Instalar**.

> **Nota**: no primeiro acesso a leitura de nota baixa/usa o OCR local. Como tudo é armazenado no próprio aparelho (localStorage/IndexedDB), os dados não saem do celular.

## Estrutura

```
orcamento-familiar/
├── index.html            shell do app
├── manifest.webmanifest  configuração para instalação
├── service-worker.js     cache offline
├── css/styles.css        interface (leve e elegante)
├── js/
│   ├── budget.js         categorias e cálculos (baseado na planilha)
│   ├── db.js             persistência local (IndexedDB)
│   ├── ocr.js            Tesseract + parser de nota fiscal
│   ├── voice.js          reconhecimento de fala + interpretação do ditado
│   ├── ui.js             renderização das telas
│   └── app.js            navegação e fluxos (câmera, formulários)
├── vendor/tesseract/     Tesseract.js completo (offline)
├── vendor/chartjs/       Chart.js local (gráficos)
└── icons/                ícones do app
```

## Testes

Os cálculos foram validados contra os valores de exemplo da planilha:

| Métrica | Planilha | App |
|---|---|---|
| Renda familiar total (jan) | R$ 3.960,00 | R$ 3.960,00 |
| Total despesas fixas (jan) | R$ 2.923,82 | R$ 2.923,82 |
| Habitação | R$ 1.580,12 | R$ 1.580,12 |
| Saldo disponível | R$ 1.036,18 | R$ 1.036,18 |

## Próximos passos sugeridos

- Importar/exportar em formato compatível com a planilha original (.xls).
- Despesas recorrentes (assinaturas) automáticas.
- Notificações de alerta quando uma meta estiver perto do limite.
