# Quimera Online

Painel online do sistema de RPG **Quimera**, com campanhas, fichas e iniciativa sincronizadas em tempo real.

## Recursos atuais

- cadastro/login simplificado por **nome + senha**;
- várias campanhas por usuário, com criação e entrada por código;
- jogadores com múltiplos personagens;
- ficha automática com CA, CS, PA, perícias, vantagens, bônus, recursos e laços;
- salvamento automático no Supabase e atualização em tempo real;
- iniciativa compartilhada: visível ao grupo e editável apenas pelo mestre;
- painel do mestre com jogadores, NPCs e monstros;
- pastas e subpastas para NPCs/monstros, mover, duplicar e marcar “Em cena”;
- NPCs/monstros com **Edição livre do mestre** opcional ou regras normais da ficha;
- gerador rápido de NPC/monstro por orçamento de PA;
- PA de Criação, retrocesso de nível e descompra de perícias com reembolso;
- bônus/desvantagens de dados e de atributos;
- descrições consultáveis das vantagens;
- filtros opcionais para mostrar apenas perícias e vantagens adquiridas;
- controles rápidos de recursos para NPCs/monstros.

## Build

O build é coordenado por **`build-pipeline.js`**. O `package.json` possui apenas um ponto de entrada (`npm run build`), e a pipeline executa os módulos de transformação em uma ordem explícita, aplica a versão final dos assets e encerra com testes de regressão.

A ideia é manter as features em módulos pequenos sem depender de uma longa cadeia escondida no `package.json`. Scripts antigos que já não faziam parte da aplicação foram removidos para evitar confusão.

Arquivos principais:

- `index.html`: login, campanhas e painel do mestre/jogador;
- `sheet.html`: base da ficha online;
- `build.js`: geração inicial de `dist/`;
- `build-pipeline.js`: ordem central das etapas de build;
- `release-ui.js`: acabamento da release, filtros e versão final dos assets;
- `selftest.js`: testes automáticos de regressão;
- `vercel.json`: rota `/ficha` e cabeçalhos;
- `supabase/migrations`: migrações versionadas do banco.

## Segurança e Supabase

O navegador recebe somente a **publishable key** do Supabase. A proteção dos dados é feita por Row Level Security (RLS): jogadores acessam os próprios personagens, enquanto o mestre administra os dados da campanha, NPCs, monstros e pastas.

A criação de conta usa a Edge Function `friend-signup`, que cria internamente o identificador de autenticação sem expor e-mail ao jogador. A criação de campanha usa a RPC autenticada `create_campaign`.

## CI

O workflow em `.github/workflows/ci.yml` executa `npm run build`. O build falha se alguma feature crítica desaparecer, algum runtime final não compilar ou regras matemáticas essenciais regressarem.

## Novo Quimera · release v34

Ao criar uma campanha, escolha **Quimera Clássico** (padrão) ou **Novo Quimera**.
Campanhas existentes permanecem clássicas; não existe conversão de sistema.
O Novo tem ficha própria, origem/porte, atributos, recursos, perícias,
vantagens, poderes e Chi, equipamentos, combate, progressão, Laços e painel
do mestre. A iniciativa e as rolagens secretas do Novo são privadas, locais
à conta e ao navegador do mestre. Regras dependentes do contexto da mesa
continuam com decisão manual.

As prévias Vercel (inclusive a branch novo-quimera) são demonstrações isoladas
com dados fictícios locais. Apenas o build de produção conversa com o banco
real. Em caso de conflito de edição no Novo, baixe o rascunho antes de reabrir.

### Atualização do banco

Para um banco JÁ EXISTENTE, após revisar seu esquema e validar em ambiente
isolado, aplicar APENAS `20261227000100_campaign_system.sql` — não repetir as
migrações antigas. A migração é transacional: guarda cópia de recuperação
privada dentro do mesmo banco, verifica igualdade integral dos registros
anteriores e adiciona uma coluna opcional, RPC e triggers. Não converte nem
atualiza nenhuma ficha antiga. Se a campanha não tem versão, continua clássica.
A cópia não é um backup externo e não deve ser exposta pela API.

- `npm run build` executa os testes clássicos e Novo.
- `QUIMERA_DEMO=1 npm run build` gera a prévia fictícia.
- `python tests/preview_browser.py` testa duas abas, rascunhos e larguras.
- `tests/database` verifica migração, recuperação e permissões.
- `tests/integration/start-local.sh` é exclusivo do GitHub Actions, com
  Supabase local descartável, Auth, REST, Realtime e concorrência.

### Ajustes pós-publicação · etapa 15

- PA de criação: orçamento editável no formulário de personagem/NPC/monstro,
  com +5 automático para Humano. O PDF não define um valor-base universal;
  começa em 0 e pode ser ajustado conforme a mesa. A reserva continua separada
  dos PA de jogo, com indicação no Resumo e editor explícito do saldo restante
  em Atributos durante a criação. Encerrar a criação preserva o saldo.
- PV, PS e PD têm detalhes expansíveis no Resumo, com fórmulas, faixas,
  marco atual e consequências cumulativas. Não altera cálculos nem decisões
  de distribuição dos marcos que já estavam salvas.
- Vantagens organizadas em atributo → grupo temático → vantagem, preservando
  busca, filtros, aquisição, descompra, maestrias e Sorte.
- Sem nova migração: a atualização reaproveita creation.extra das fichas Novo;
  abrir uma ficha não recalcula esse valor e nenhum dado Clássico é alterado.

### Etapa 16 — resumo dos status e limite negativo global

- Um único painel expansível no Resumo reúne fórmulas, marcos e efeitos
  de PV, PS e PD; abrir ou fechar não altera a ficha.
- O orçamento de atributos permite no máximo cinco pontos negativos
  acumulados na distribuição base, antes de bônus de origem. Aumentar um
  negativo libera espaço, enquanto devolver pontos positivos continua
  permitido. Fichas Novo antigas acima do limite não são recalculadas:
  há aviso, correção manual e bloqueio de novo excesso/encerramento da
  criação enquanto excedido. Sem alteração no Clássico, nem migração.

### Consulta de efeitos e lembretes (Novo Quimera)
No Resumo, cada efeito do Estado atual abre a descrição, duração/fonte quando disponível e contexto da regra, sem alterar a ficha. No painel do mestre, a Sessão ao vivo e a aba de jogadores oferecem a mesma consulta por personagem e lembretes privados. Os lembretes são texto local do navegador, isolado por conta/campanha/personagem, sem persistência no Supabase ou sincronização entre aparelhos. A ficha clássica e seus dados permanecem inalterados.

### Dados físicos e extras de poderes (Novo Quimera)
Dados físicos são o padrão; a preferência local por rolagens digitais não altera fichas. A aba Testes mantém fórmulas, permite informar os dados físicos opcionalmente e registrar ações/gastos de ataques sem rolagem. Poderes e modificações corporais têm opções de extras simples (+1 PA) e complexos (+2 PA), inclusive efeitos personalizados e contadores não detalhados de poderes legados. O campo interno `tactical` mantém compatibilidade com os poderes salvos.


### Correção do PA de criação

- Perícias, vantagens, poderes, evoluções de poderes e reversão passam a usar
  automaticamente a reserva da fase atual: criação aberta usa PA de criação,
  inclusive quando o saldo é zero; encerrada usa PA de jogo.
- Gastos insuficientes são bloqueados, sem transferir pontos entre reservas.
  Perícias e vantagens devolvem PA à reserva registrada na compra; para
  corrigir compras de criação, reabra a criação explicitamente.
- O saldo restante continua editável na criação; o Resumo informa os custos
  registrados nos recibos, sem recalcular saldos de fichas antigas.
- Não altera a criação do Clássico, SQL nem fichas existentes automaticamente.

### Retorno de NP (Novo Quimera)

- Em Atributos > Aprendizado, o botão Voltar para NP desfaz um avanço por vez.
  Os novos avanços mantêm recibos de PA de jogo e devolvem exatamente o gasto
  confirmado, sem alterar PA de criação. Não retorna abaixo de NP 1.
- Sem recibo anterior, a correção de NP exige confirmação e não devolve
  PA presumidos. O jogador pode corrigir os PA de jogo conforme a mesa.
- Bloqueia retorno se exceder o teto de PA, atributos ou a capacidade de
  poderes sem marca. A confirmação indica recursos limitados ao novo máximo.

### Controle de NP de NPCs e monstros (Novo Quimera)

- O mestre tem botões de NP no Resumo e em Atributos, inclusive no NP 1.
  NPCs e monstros não precisam adquirir níveis com PA: o ajuste direto
  é confirmado, preserva os dados, e só altera o NP e os máximos calculados.
- Reduções que deixem atributos, PA ou poderes acima de limites de
  referência apresentam avisos sem apagar os valores já registrados.
  Gastos de perícias podem consumir um saldo de PA acima do teto;
  reembolsos continuam sujeitos ao teto.
- Personagens de jogador mantêm o avanço por PA e o retrocesso com recibo.
