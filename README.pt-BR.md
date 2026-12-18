# CaptureQA

[English](README.md) · **Português (Brasil)**

[![Build and tests](https://github.com/luizcssantos1/capture-qa/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/luizcssantos1/capture-qa/actions/workflows/release.yml)
[![Unit tests / PR build](https://github.com/luizcssantos1/capture-qa/actions/workflows/ci.yml/badge.svg)](https://github.com/luizcssantos1/capture-qa/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Privacy](https://img.shields.io/badge/privacy-local%20only-15803d)

Extensão open-source para gravar evidências de bugs em vídeo. Processamento local, com foco em privacidade, criada para profissionais de QA e desenvolvimento.

[Baixar em Releases](https://github.com/luizcssantos1/capture-qa/releases) · [Ver CI/CD](https://github.com/luizcssantos1/capture-qa/actions)

<!-- Adicionar uma gravação real em docs/ quando estiver disponível. -->

## Por que CaptureQA?

Evidências em vídeo facilitam a reprodução e investigação de bugs. O CaptureQA foi criado para manter as gravações no seu computador, sem serviço de gravação em nuvem ou acesso amplo a sites.

- **Processamento local:** gravações processadas e salvas localmente.
- **Acesso mínimo:** sem permissões permanentes de acesso a sites ou injeção de scripts nas páginas.
- **Feito para QA:** nome de arquivo com ticket, pausa, retomada, atalhos e salvamento com um clique.

## Funcionalidades

- Gravação da **aba atual** ou de uma **janela selecionada**, para registrar trocas de abas dentro dessa janela.
- Exportação em **WebM** ou **MP4** nativo, quando suportado pelo navegador.
- Painel lateral nativo com cronômetro, tamanho estimado, pausa, retomada e salvamento.
- Ticket ou nome opcional da evidência, ex.: `BUG-412_2026-12-18_14-30-00.mp4`.
- Interface em português brasileiro e inglês.
- Indicadores no ícone da extensão: **REC** durante a gravação e **PAU** durante a pausa.
- Atalhos: `Alt+Shift+P` (pausar/retomar) e `Alt+Shift+S` (parar/salvar), personalizáveis no navegador.

| Modo | Comportamento |
| --- | --- |
| Aba atual | Grava a aba original, inclusive durante navegações nela. Trocar de aba não altera o alvo da captura. |
| Janela | Solicita autorização explícita de compartilhamento de uma janela e registra trocas de abas nessa janela quando suportado. |

> O painel lateral reduz a largura disponível da página e pode alterar layouts responsivos. A captura da janela pode incluir a barra do navegador, o painel lateral e informações sensíveis. Se necessário, feche o painel e utilize os atalhos. Não há gravação de áudio. O limite aproximado de vídeo é 200 MB.

## Instalação (Chrome / Brave)

1. Baixe o ZIP compilado em [Releases](https://github.com/luizcssantos1/capture-qa/releases), não o ZIP do código-fonte.
2. Extraia e acesse `chrome://extensions/` ou `brave://extensions/`.
3. Ative o **Modo do desenvolvedor** e escolha **Carregar sem compactação**.
4. Selecione a pasta extraída que contém o `manifest.json`.

## Como utilizar

1. Clique no ícone do CaptureQA na aba desejada.
2. Selecione **Aba atual** ou **Janela**, escolha o formato e informe um ticket, se desejar.
3. Inicie a gravação. No modo Janela, selecione e autorize a janela no diálogo de compartilhamento.
4. Utilize o painel lateral, o popup ou os atalhos para pausar, retomar, parar e salvar.

Fechar o painel não encerra a gravação; reabra pelo popup. Se o painel ou o compartilhamento da janela não estiver disponível, use o popup e os atalhos ou o modo Aba atual. Iniciar uma nova captura de aba pelo painel pode exigir clicar novamente no ícone da extensão na aba desejada. Comportamento específico do navegador, páginas restritas, navegação e codecs precisam ser validados no navegador real.

## Tecnologias

TypeScript (strict) · Manifest V3 · Vite · APIs Chromium (tabCapture, sidePanel, offscreen, downloads, storage) · MediaRecorder · Vitest + jsdom · GitHub Actions

## Desenvolvimento

Utilize Node.js 22, assim como no CI.

```bash
npm install
npm run build
```

Carregue a pasta gerada `dist/` como extensão sem compactação.

### Testes unitários

```bash
npm test                # execução única
npm run test:watch      # modo contínuo
npm run test:coverage   # relatório de cobertura
npm run test:ci         # relatórios do CI
```

**Baseline verificada — v0.6.0, [execução #36 do CI](https://github.com/luizcssantos1/capture-qa/actions/runs/50218649030) (18/12/2026):**

| Métrica | Resultado |
| --- | ---: |
| Testes | 44/44 aprovados |
| Suítes | 3/3 aprovadas |
| Linhas / instruções | 99,34% |
| Funções | 92,85% |
| Ramificações | 76,92% |

Os valores são resultados medidos na execução vinculada, não badges de cobertura em tempo real. Os testes cobrem mensagens e autorização no background, gravação e salvamento de arquivos e interface do popup/painel. Mocks de APIs e jsdom não substituem testes reais de captura, navegação, gestos do usuário e codecs no Chromium. Ainda não há limite mínimo obrigatório de cobertura.

### CI/CD

- Pushes em branches de desenvolvimento e PRs executam os testes antes da build.
- Pushes na main executam testes, validação TypeScript, build e empacotamento ZIP.
- Falhas nos testes bloqueiam a build e a release.
- Relatórios JUnit XML, HTML, LCOV e JSON são disponibilizados no artefato `unit-test-reports` por 14 dias, com cobertura no resumo da execução.

### Publicação

Execute manualmente [Build and release CaptureQA](https://github.com/luizcssantos1/capture-qa/actions/workflows/release.yml) na `main`, com `publish` habilitado, ou envie uma tag correspondente às versões de `package.json` e `public/manifest.json` (ex.: `v0.6.0`). Incremente ambas as versões antes de publicar uma nova pré-release.

## Roadmap

- [ ] Testes E2E reais com Playwright (carregamento da extensão, captura e codecs)
- [ ] Quality Gate de cobertura mínima
- [ ] Testes de mutação com Stryker
- [ ] Resolução e qualidade de vídeo configuráveis
- [ ] Captura opcional de áudio
- [ ] Captura de screenshots
- [ ] Histórico local de evidências
- [ ] Publicação na Chrome Web Store

## Privacidade

O CaptureQA processa gravações localmente, sem enviar gravações ou dados das páginas. A captura de janela exige autorização explícita. O feedback de download confirma seu início, não sua conclusão.

## Licença

[MIT](LICENSE)
