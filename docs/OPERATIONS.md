# Manual operacional — CaptureQA

Revisão: 25/12/2026. Fonte: README e documentação versionada consultados nesta data. Esta é uma referência operacional, não atestado de execução ao vivo. Confira HEAD, permissões e última CI antes de agir. Não inclua valores de secrets, chaves, dados de clientes ou logs sensíveis no Git.

## Quem usa o quê
- Usuário QA/dev: extensão Chrome/Brave, consentimento explícito de captura da aba ou janela, salva localmente; sem login, servidor ou conta técnica runtime documentados.
- Mantenedor GitHub: versão, PR, tag e autorização de release. GitHub Actions: teste, build e ZIP; não acessa gravações do usuário.
- Chrome/Brave: permissões Manifest V3, tabCapture, sidePanel, offscreen, downloads e storage. Não requer permissões permanentes de host. Evitar gravação de dados sensíveis; janela pode capturar toolbar/painel.

## Processos
| ID | Por quê | Como | Evidência |
|---|---|---|---|
| CAP-01 | Instalar | Baixar ZIP compilado em Releases ou artifact, extrair, chrome://extensions ou brave://extensions, Developer mode, Load unpacked, pasta manifest.json | Extensão aparece, versão correta |
| CAP-02 | Gravar evidência | Abrir ícone na aba, modo Current tab ou Window, formato WebM/MP4 quando suportado, nome/ticket opcional; Start, autorizar compartilhamento de janela | REC, tempo e tamanho; pausa/stop pelo painel/popup/atalhos |
| CAP-03 | Pausar/retomar/salvar | Alt+Shift+P, Alt+Shift+S (configuráveis); painel lateral pode ser fechado | PAU/REC e arquivo salvo; download iniciado não confirma conclusão |
| CAP-04 | Desenvolver/testar | Node.js 22; npm install, npm test, npm run build; carregar dist/ | testes e build; npm run test:coverage ou test:ci |
| CAP-05 | CI | ci.yml em branch/PR; release.yml em main/tag/manual | unit-test-reports 14 dias; falha bloqueia build/release |
| CAP-06 | Release | Incrementar package.json e public/manifest.json igualmente; CI verde; release.yml manual main com publish ou tag vX.Y.Z | ZIP e release; não publicar sem autorização |

Modo aba mantém alvo original; janela pode capturar trocas de abas, sem áudio, limite aprox. 200 MB. Se painel indisponível, popup/atalhos; se MP4 indisponível, WebM; reabrir ícone na aba desejada quando necessário. Validar Chrome/Brave reais, navegação, pausa, codec e download; mocks não substituem. Baseline histórica README v0.6.0 CI 50218649030 44/44, não afirmar cobertura atual. Reverter regressão usando versão anterior validada, sem sobrescrever release; revisar permissões. Não compartilhar gravações sem consentimento/sanitização.

## Continuidade
Antes de modificar um processo, leia README, AGENTS/skill se presentes e o código/workflow correspondente. Em cada alteração, atualizar este manual, documentos específicos e histórico: ID, por quê, executor/conta, ambiente, pré-requisitos, comando, resultado esperado, custo, autorização, falha/rollback e evidência datada. Não inventar estados; diferenciar implementado, testado, publicado e planejado. Sem mudanças de runtime nesta documentação.
