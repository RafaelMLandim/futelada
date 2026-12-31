# Dois ou Dez — Plano do Projeto

> Documento vivo: vamos atualizando conforme as regras forem sendo definidas.

> **Nome do app: Dois ou Dez** (a regra clássica da pelada: 2 gols ou 10 minutos).
> **Logo:** cronômetro com um campo de futebol no mostrador, "2 OU 10" no meio, pontilhados e a fatia do tempo passado, sobre fundo amarelo (ícones em `public/`).
> **No ar:** https://dois-ou-dez.web.app (PWA no Firebase Hosting; publicar com `npm run build && npx firebase-tools deploy --only hosting`).

## 1. Objetivo

Substituir o papel usado hoje para organizar a pelada: lista de chegada, montagem
dos times e rodízio de quem joga / quem espera.

## 1.1 Padrão dos nomes
- Todo nome cadastrado fica em **MAIÚSCULAS** (jogadores, goleiros, times e o nome do
  torneio), já enquanto digita.
- Nenhuma barra de rolagem aparece: as telas rolam arrastando, como em apps de celular.

## 2. Como funciona hoje (papel)

Referência: `Captura de tela de 2026-10-03 13-56-26.png`

```
Lista de chegada | Time 1   | Time 2   | Time 3
-----------------+----------+----------+---------
1. João          | João     | Rafael   | Mano
2. Carlos        | Carlos   | Daniel   | Lucas
3. Bruno         | Bruno    | Junior   | (vaga)
4. Marcos        | Marcos   | Landim   | (vaga)
5. Rafael        |
6. Daniel        |
7. Junior        |
8. Landim        |
9. Mano          |
10. Lucas        |
```

- Os nomes entram na lista **na ordem de chegada**.
- Define-se quantos jogam **na linha** (ex.: 4). **Goleiro não conta.**
- Os times são preenchidos em blocos na ordem da lista (1–4 → Time 1, 5–8 → Time 2, ...).
- O último time pode ficar **incompleto** (no exemplo, Time 3 só tem 2).

## 3. Regras de rodízio

### 3.1 Princípio: uma fila única de jogadores
A espera não é uma fila de times, e sim uma **fila de jogadores** (a lista).
Os times de fora são só essa fila **cortada em blocos** do tamanho da linha (ex.: 4).
Com isso:
- Só o **último bloco** pode ficar incompleto → nunca há dois times incompletos.
- Tudo que entra na fila entra **no final**, mantendo a ordem.

### 3.1.1 Sorteio do primeiro jogo (contra panelinha)
- Antes do **primeiro jogo do dia**, os jogadores dos **dois primeiros times** da lista
  (Time 1 e Time 2) são **misturados aleatoriamente** ("Sortear e apitar").
- Só os dois primeiros times; o resto da lista fica na ordem de chegada.
- A mistura não marca ninguém como "subiu". Dá para desligar nos Ajustes
  ("Sortear o primeiro jogo"; vem ligado).

### 3.2 Quem perde
- Os jogadores do time que perdeu vão para o **final da fila**, na ordem da lista
  do time (de cima para baixo).
- Se o último bloco estava incompleto, os primeiros do time que perdeu o completam
  e o resto forma um novo bloco (cascata natural).
- Se todos os times de fora já estão completos, o time que perdeu vai inteiro
  para o fim como um novo bloco. É raro: normalmente sempre falta 1 ou 2 em algum.
- O primeiro bloco da fila entra em campo contra quem ganhou.

Exemplo: fila [M, N] e o Time 1 (A, B, C, D) perde →
fila [M, N, A, B, C, D] → blocos **[M, N, A, B]** e **[C, D]**.

### 3.2.1 Tamanho do time é dinâmico
- Quantos jogam na linha depende do campo (futsal 4, society 5–6, campo 10...).
- É configurado na sessão; toda a lógica usa esse número N (blocos de N na fila).

### 3.2.2 Número dos times
- O número do time vem da **lista**: 18 pessoas com 4 na linha = Times 1 a 5.
- Quem perde vai para o fim da fila **com o mesmo número**, mesmo cedendo jogadores
  para completar o time incompleto. Ex.: Time 1 perde, João e Carlos completam o
  Time 3, e Bruno e Marcos seguem como **Time 1** (incompleto), que depois é
  completado pelo próximo que perder.
- Time novo (número novo) só nasce quando **chega gente** e não há time incompleto.
- Se o último time da fila fica sem ninguém (alguém foi embora), o número some.

### 3.2.3 Marca "subiu"
- Quem muda de time fica marcado com **↑ T1** (veio do Time 1): ao completar um time
  incompleto, ao subir na fila porque alguém foi embora ou ao entrar em campo no lugar
  de alguém.
- Vale só para a **última movimentação**: na próxima vez que alguém mudar de time, as
  marcas são refeitas. Gol e cartão não mexem nas marcas; atrasado não é marcado;
  mudar o tamanho da linha limpa as marcas (é só a lista sendo recortada de novo).

### 3.3 Atrasados
- Entram no **final da fila**, completando o último bloco (ou formando um novo).

### 3.4 Empate
- **Com dois times completos esperando:** saem os dois. Os dois vão para o fim
  da fila e o **cara ou coroa** define qual entra na fila primeiro.
- **Sem dois times completos esperando:** sai só um, decidido no **cara ou coroa**.

### 3.5 Fim da partida
- Acaba por **tempo** ou por **gols**, o que acontecer primeiro.
- Padrão: **10 minutos ou 2 gols**. Configurável na sessão. A opção **"Gols terminam a
  partida"** pode ser desligada (aí vai até o fim do tempo); na pelada vem **ligada**.

- **Chegou no limite de gols:** o placar mostra "FIM DE JOGO!", apita e vibra, mas a
  partida **não encerra sozinha**: o vencedor é escolhido no botão.
- **Acabou o tempo:** apita, vibra e abre o modal "Acabou o tempo" com o placar:
  **Encerrar** (quem está ganhando vence; empatado vai para a moeda), **Dar acréscimos**
  (se ligado) ou **Voltar ao jogo**.
- **Acréscimos** (configuração liga/desliga, pelada e torneio; padrão ligado): ao acabar o
  tempo, "Dar acréscimos" pergunta os minutos na hora (1–10, padrão 2) e já solta o relógio.
  O tempo principal fica parado em 10:00 e embaixo corre "+0:35 DE +2 MIN ACRÉSCIMOS".
  Gol nos acréscimos aparece como tempo + acréscimo ("10+1'"). Quando os acréscimos acabam,
  apita e abre o fim de jogo de novo (acréscimos só uma vez por partida).
- **Um botão só para encerrar, que segue o placar** (pelada): com alguém ganhando,
  "Time N venceu · chamar o próximo" (na cor do colete de quem ganha); empatado,
  "Empatou · ir para a moeda". Assim não dá para dar a vitória para o time errado: se faltou
  um gol, corrige o placar antes. Encerrar antes do tempo pede confirmação (mostra o placar).
- **Cartões na escalação, compactos:** expulso mostra só o vermelho (sem o tempo do azul);
  cartões repetidos viram um com a contagem (amarelo ×2).
- **Gol contra:** no "Gol do Time X" tem "Foi gol contra" (a lista passa a mostrar o outro time) e,
  tocando no jogador, a opção "Gol contra". Conta no placar de quem se beneficiou, o goleiro do
  time de quem fez sofre o gol, aparece no resumo como "NOME (contra)" no lado de quem ganhou o
  gol e **não entra na artilharia** (não soma nem subtrai os gols do jogador). Vale para pelada e torneio.
  O som é o mesmo do gol.
- **Escalações sem bolinhas de gol:** os gols aparecem só no resumo de gols (em cima); ao
  lado do nome ficam só a marca "subiu" e os cartões, para a linha não estourar.
- **Resumo de gols** (abaixo do placar, como nos placares de futebol): a bola no meio,
  quem fez de cada lado e o **minuto** ("LUCAS 6', 9'"; depois do tempo, "10+1'").
- **Gol marcado errado:** tocar no **jogador** no resumo de gols abre um modal para remover
  (com mais de um gol, escolhe qual),
  com confirmação; sai do placar, da artilharia e do goleiro menos vazado.
- **Sons de apito** (gerados pelo próprio app, funcionam offline): um silvo no play e
  dois curtos + um longo no fim. A cada gol, o áudio de gol (`public/sons/goal.mp3`, por enquanto só um);
  no gol que decide, o apito final vem depois do áudio.
  Se o áudio não tocar, usa uma fanfarrinha de 8 bits. No empate, a moeda tem som
  (peteleco, girando no ar e caindo). Dá para desligar tudo nos Ajustes.
- **Tela sempre ligada** na pelada e no torneio (Wake Lock): o celular não bloqueia no meio do
  jogo. Com o celular bloqueado na mão, o navegador congela o app e o apito não toca: só um app
  nativo (notificação agendada com som de apito) resolveria isso.

- **Transição de fim de partida (na própria tela de Jogo, nas escalações):** por ~4 s,
  cada coluna mostra **venceu / perdeu / empatou**; a de quem fica brilha; na de quem
  sai, um **X vermelho** se desenha sobre os nomes, que dão lugar aos do time que entra
  (mesmo colete, "↑ entra").

### 3.5.1 Resumo da pelada e compartilhar
- **Seleção da pelada:** contador de **vitórias por jogador** (em qualquer time; o time muda,
  a vitória fica com o jogador). A seleção são os N com mais vitórias (N = jogadores na linha);
  desempate: mais gols, menos jogos. Painel na Tabela; tocar no jogador gera a **ficha** dele.
- **Compartilhar resumo** (botão no topo da Tabela; também "Compartilhar e encerrar" ao encerrar a
  pelada): gera a imagem e **abre direto o compartilhar do celular** (sem modal, sem texto):
  - **Seleção da pelada** (1080×1920, 9:16 = tela inteira do celular, status/stories): a seleção
    ocupa a imagem toda, num campo em
    perspectiva com fundo de estádio; cada jogador é uma peça (camisa sem número, plaquinha do
    nome; a bolinha aparece só no artilheiro, se ele está na seleção) e o goleiro menos vazado fica no gol (sem goleiro fixo, a
    peça do gol aparece só com o "G", sem nome). As peças se ajustam
    ao tamanho do time (testado de 2 a 10 na linha, com e sem foto).
  - **Campo (10/11, no estilo do "Time da semana" do Sofascore):** perspectiva leve, o campo inteiro na imagem
    (laterais e linha de fundo), linhas brancas fortes com as medidas reais (área 40,3 × 16,5 m, pequena área,
    meia-lua e marca do pênalti; meio círculo central achatado no alto). O goleiro fica dentro da área, na
    frente do gol; com goleiro fixo, sobe só o necessário para a plaquinha do nome caber.
  - **Formação com o 4-3-3 como prioridade** (defesa-meio-ataque): 10 = 4-3-3, 9 = 4-3-2, 8 = 3-3-2,
    7 = 3-2-2, 6 = 3-3, 5 = 3-2, 4 = 2-2, 2 e 3 = uma fileira; mais de 10: 3 no ataque e o resto dividido.
    Quem tem mais vitórias fica no ataque (fileira de cima). Vale também para o Time do ano.
  - Embaixo do campo, na mesma imagem, a **Chuteira de Ouro** (artilheiro e gols) e a **Luva de
    Ouro** (goleiro menos vazado e gols sofridos): troféus dourados desenhados no app, em pedestal.
- **Artilheiro: sai um só.** Desempate: mais gols → **menos jogos** (melhor média) → **mais
  vitórias** → **menos cartões** (o vermelho dos 2 amarelos não conta de novo) → **quem chegou
  primeiro** ao número de gols (nunca empata). Gol contra não conta. Quando houve empate em gols,
  a imagem e o texto mostram o critério ("2 gols · desempate: menos jogos"); a Tabela lista a ordem.
- Os destaques de zoeira (Pé de Rato, Açougueiro etc.) foram testados e **retirados**.
- **Ficha do jogador (retirada em 07/11, a carta agora fica no perfil, seção 17.4)** = cartinha preta e dourada: "nota" no canto = vitórias,
  "SEL" se está na seleção (senão a posição no dia), camisa com a inicial, nome entre filetes
  dourados e atributos em duas colunas (VIT JOG GOL | EMP CRT APR).

### 3.6 Limite de vitórias seguidas (opcional)
- Desligado por padrão. Se ativado, define-se quantas vitórias seguidas.
- Ao atingir o limite, **sai só o time vencedor** (vai para o fim da fila); o perdedor fica.

### 3.7 Goleiro
- Por padrão **não há goleiro fixo** e goleiro **não entra na contagem** da linha.
- Dá para cadastrar **vários goleiros fixos**; aparecem como **(G)**.
- **Encerrar a pelada** apaga a lista, os goleiros, os times e a tabela do dia; as outras
  configurações (tempo, gols, coletes, sons...) continuam para a próxima.
  Se tem **partida em andamento**, ela termina com o placar do momento (quem está na frente vence, o outro perde;
  igual, empate para os dois) e conta em tudo: histórico, tabela, seleção (a imagem do encerramento sai igual à do
  histórico), cartas e turma. Só fica de fora a que nem começou (sem gol e cronômetro zerado). O "Encerrar a pelada?"
  avisa: "A partida em andamento (Vermelho 1 x 2 Azul) termina agora e conta como vitória do Azul."
- **Um em cada gol.** Quando um time perde, o goleiro **fica em campo** e defende
  o time que entra. O vencedor pode **trocar** de goleiro com o outro gol.
- **Só um goleiro:** ele fica com o time que continua em campo; o outro gol fica
  sem goleiro fixo (alguém da linha se vira, como hoje).
- **Mais de dois:** os extras ficam de reserva e podem ser escolhidos para um gol.

### 3.8 Alguém vai embora
- Se estava **em campo**: o primeiro da fila entra no lugar dele.
- Se estava **na fila**: sai da fila.
- Em ambos os casos a fila **sobe uma posição** e os blocos se reorganizam sozinhos.

### 3.8.1 Coletes
- Cada lado do campo tem uma **cor de colete**, escolhida no início (padrão: **Vermelho x Azul**).
- O time que entra **veste o colete do time que saiu**, então em campo é sempre
  Vermelho contra Azul (ou as cores escolhidas).
- Na tela aparece **Time N** e, embaixo, a camisa e o nome da cor do colete.
- Times na fila não têm colete: aparecem com camisa cinza e "Próximo", "2º da fila"...
- A Tabela do dia continua numerando os times (Time 1, Time 2...).

### 3.8.1.1 Cor dos times x cor dos coletes
- **Em campo** o time aparece com o **colete** (vermelho/azul): é o que ele está vestindo.
- **Na Tabela**, cada time (Time 1, Time 2…) tem **cor própria**, sempre diferente das cores
  dos coletes, nos resultados e na classificação.
- Quadro **"Vermelho x Azul"** no topo da Tabela: vitórias de cada colete na pelada e empates.

### 3.8.2 Artilharia e goleiro menos vazado
- Ao marcar um gol, o app pergunta **quem fez** (jogadores do time) ou "Não sei".
- **Artilharia:** gols por jogador no dia, incluindo a partida em andamento.
- **Goleiro menos vazado:** cada gol conta contra o goleiro fixo do outro gol.
  Ranking pela **média de gols sofridos por jogo** (partidas terminadas).

### 3.8.3 Cartões
- Toque no jogador em campo → menu com Gol, Amarelo, Vermelho, Azul e Foi embora.
- **Vermelho:** sai só da partida (time joga com um a menos); depois segue normal na fila.
- **Dois amarelos** na mesma partida viram vermelho.
- **Azul:** fica fora por um tempo (padrão 2 min, ajustável); contagem ao lado do nome
  (anda com o cronômetro da partida) e o celular vibra quando ele pode voltar.
- A Tabela mostra os cartões do dia por jogador.

### 3.8.4 Machucado e substituto
- Toque no jogador em campo → **Machucou**: o **primeiro da fila** entra no lugar e o machucado vai para a lista
  **Machucados** (não sobe na fila). Ícones: **cruz** no machucado (como no Winning Eleven) e **setas de troca**
  no substituto.
- **Voltou na mesma partida:** volta para o lugar dele e o substituto volta para o lugar dele na fila — a lista
  fica exatamente como era (vale também com dois machucados, em qualquer ordem).
- **Fim da partida com substituto em campo:**
  - o time dele **venceu** (ou empatou e ficou): ele **fica** no time, sem pergunta;
  - o time dele **saiu de campo**: quem organiza decide — **fica no time** (vai para o fim da fila com ele) ou
    **volta para o time antigo** (o lugar dele na fila; em geral entra em campo já). Proteção para quem entrou
    no fim de um jogo perdido não perder a vez. O ícone de troca some depois da decisão.
- **Depois que a partida dele acabou**, o machucado só volta para o **fim da fila** (mesmo que o time tenha ganhado).
  A cruz some quando ele sai da lista de machucados (voltou ou foi embora).
- Conta como **presente**: a partida em que se machucou fica no histórico com ele (e com o substituto).

### 3.8.5 Correções no meio da pelada

- **Marcar quem fez depois:** gol marcado com "Não sei" fica "Sem autor". Tocando no autor (na tela do jogo, ou na Tabela → tocar na partida que já acabou) dá para marcar ou trocar quem fez, inclusive como gol contra. Placar e resultado não mudam; a artilharia muda.
- **Inverter coletes:** botão "⇄ Inverter coletes" embaixo do placar, com confirmação. Os dois lados trocam de cor (o app estava ao contrário do campo); times, gols e placar continuam iguais.
- **Desfazer:** botão ↶ na barra do topo (Jogo e Lista). Pergunta o que vai desfazer ("o fim da partida 3 (vitória do Time 2)") e volta a lista e o jogo como estavam. Guarda as últimas 10 ações do jogo (gol, fim de partida, machucado, cartão, entrada/saída na lista, coletes, goleiro). Desfazer um fim de partida volta também o relógio dela; nas escalações, o time certo desce de cima empurrando o errado de volta para a fila ("↶ Voltou" / "↶ Desfeito"). Pagamentos, link de pagamento, caixa e ajustes (tempo, som…) não voltam junto. Ao encerrar ou cancelar a pelada, some.

### 3.8.6 Gol do goleiro

- A linha **G** aparece sempre nas escalações. Com goleiros fixos, escolhe-se quem está no gol; sem goleiro fixo, fica escrito só "Goleiro".
- No "Quem fez?" há o botão **🧤 Goleiro**, que também vale para o gol contra, com o goleiro do outro time.
  - Com goleiro fixo, o botão mostra o nome dele e o gol vai direto para ele. O id é `goleiro:<nome>`, e cada partida em que ele fez gol conta como um jogo no desempate da artilharia.
  - Sem goleiro fixo, quem vai para o gol é **sempre alguém da lista**. O botão abre uma busca entre a lista do dia, a turma e os goleiros fixos. Não dá para criar um nome novo. O gol entra no id do jogador e na artilharia dele.

### 3.9 Regra geral
- **Nunca existem dois times incompletos** ao mesmo tempo (garantido pela fila única).

### 3.10 Exemplo completo (4 na linha, 10 jogadores)

Início:
- Time 1: João, Carlos, Bruno, Marcos
- Time 2: Rafael, Daniel, Junior, Landim
- Time 3: Mano, Lucas *(faltam 2)*

Partida 1: Time 1 x Time 2 → **Time 1 perde**
- Time 3 completa com os 2 primeiros do Time 1 → **Mano, Lucas, João, Carlos**
- Sobra do Time 1 vai para a fila → **Bruno, Marcos** *(faltam 2)*

Partida 2: Time 2 x Time 3 (novo) — fila: [Bruno, Marcos]

Se chegar o Pedro agora → entra no time de Bruno e Marcos (faltando 1).

### 3.11 Registro no papel (para reproduzir no app)
- Cada coluna é um time formado; as divisões representam as partidas.
- Vai escrevendo para a direita; quando acaba a folha, continua embaixo.
- No app isso vira o **histórico da sessão** (sequência de partidas/times).

## 4. Perguntas em aberto


### Respondidas
- [x] Cascata → a espera é uma fila única de jogadores cortada em blocos.
- [x] Limite de vitórias atingido → sai só o vencedor.
- [x] Goleiros fixos → vários; um em cada gol, ficam em campo; vencedor pode trocar.
- [x] Padrão de partida → 10 min ou 2 gols.
- [x] Time incompleto → completa com quem perdeu (só os que faltam, ordem da lista).
- [x] Sobra do time que perdeu → vira um novo time incompleto no fim da fila.
- [x] Empate → saem os dois se houver 2 completos fora; senão cara ou coroa decide quem sai.
- [x] Fim de partida → por tempo ou por gols.
- [x] Limite de vitórias → opcional, configurável.
- [x] Goleiro → não conta; opção de goleiro fixo marcado como (G).
- [x] Alguém vai embora → a lista sobe em cascata.
- [x] Atrasado → completa o time que está faltando gente.
- [x] Nunca há dois times incompletos.
- [x] Usuário → só o organizador, no celular.

## 5. Funcionalidades (rascunho)

### MVP
1. Criar a sessão do dia e definir jogadores na linha.
2. Adicionar nomes na lista de chegada (com reordenação/remoção).
3. Gerar os times automaticamente pela ordem de chegada.
4. Tela "Em campo": Time A x Time B + fila de espera.
5. Botões "Time A perdeu" / "Time B perdeu" / "Empate" → aplicam o rodízio automaticamente.
6. Empate → animação de cara ou coroa.
7. Adicionar atrasado a qualquer momento (completa o time incompleto).
8. Remover quem foi embora (lista sobe em cascata).
9. Cronômetro e placar da partida (fim por tempo ou gols).
10. Configurações da sessão: jogadores na linha, tempo, gols, limite de vitórias
    (opcional), goleiro fixo (opcional).
11. Histórico das partidas da sessão.
12. ~~Desfazer última ação~~ (removido: bagunçava a fila; gol errado se remove na lista de gols).

### Depois
- Cadastro de jogadores fixos (autocomplete na lista).
- Histórico e estatísticas.
- Compartilhar a tela para o grupo (link / WhatsApp).

## 6. Tecnologia (decidido: PWA)

- Uso: **só o organizador, no celular, na quadra**.
- **Sem banco de dados**: funciona por sessão (a pelada do dia).
- Proposta: app web (PWA) instalável no celular, funcionando offline, guardando a
  sessão no armazenamento do próprio navegador (para não perder tudo se fechar a
  aba ou a tela apagar). Botão "Nova sessão" limpa tudo.
- Stack a confirmar (ex.: React + Vite, ou HTML/JS puro).

## 6.1 Visual (decidido)

Estilo inspirado no **Brasfoot** (jogo de técnico de futebol), sem copiar:
- fundo de gramado listrado verde;
- barras azul-marinho (#10223A) com títulos amarelos (#FFD23F);
- times como tabelas brancas com linhas alternadas e número do jogador;
- camisa colorida por time;
- placar estilo painel (fundo preto, dígitos amarelos);
- botões grossos com sombra (visual retrô);
- tela "Tabela" com resultados e classificação do dia (J, V, E, D).
- Fontes: Barlow Condensed (títulos/números) + Barlow (texto).

## 6.2 Telas (protótipo)

https://claude.ai/artifact/33Ay4WiDStBbBRTJi3hJkP

1. Configuração da pelada (linha, tempo, gols, limite de vitórias, goleiro fixo) —
   aparece ao criar a pelada e depois fica na aba **Ajustes** da barra de baixo
2. Lista de chegada (times montados automaticamente em blocos de N)
3. Em campo (cronômetro, placar, quem venceu / empate, próximo time)
4. Fila de espera (próximo time, time incompleto, atrasado, "foi embora")
5. Empate (cara ou coroa animado)
6. Histórico da sessão

## 7. Andamento

- [x] Lógica do rodízio (`src/logic/pelada.ts`) com testes (`npm test`)
- [x] Telas: Ajustes, Lista/Fila, Jogo (cronômetro, placar, empate com moeda), Tabela
- [x] Pelada salva no celular (localStorage)
- [ ] Deixar instalável (PWA: manifest, ícone, offline)
- [ ] Publicar num endereço para abrir no celular

## 8. Estrutura do código

```
src/
  types/        tipos do domínio (pelada.ts) e do app (app.ts)
  logic/        regras puras, uma por assunto: sessao, jogadores, fila,
                partida, empate, goleiros, campo (movimentação), lado
    __tests__/  testes de cada regra
  store/        estado do app: reducer, cronômetro, armazenamento, hook usePelada
  utils/        formatação, nomes, cores dos times
  components/   peças visuais reutilizáveis (Barra, Camisa, Icone, Passo, Chave, Aviso)
  telas/        Config, Lista, Tabela e jogo/ (Jogo, Placar, Escalacoes, Empate)
```

## 9. Torneio (planejamento)

### 9.1 Decisões até aqui
- **Formato escolhido na hora**, ao criar o torneio: **pontos corridos**, **mata-mata** ou
  **grupos + mata-mata**.
- **Times cadastrados time a time** (não são sorteados): nome, cor e jogadores. Os
  primeiros nomes (quantos jogam na linha) são os **titulares**; os demais são **reservas**
  daquele time. Um botão **"Fechar time"** confirma que acabaram os jogadores dele.
  Dá para **editar** o time depois (fora de um jogo em andamento).
- **Sorteio aleatório** do que depende de sorte: grupos, chave do mata-mata e ordem dos jogos.
- **Empate no mata-mata: pênaltis**, registrados cobrança a cobrança.
- **Cada time tem nome e cor**, escolhidos na criação (o app sugere "Time 1", "Time 2"…
  e cores diferentes; dá para trocar). Todas as mensagens usam o nome do time:
  "**Galácticos venceu**", "Pênaltis: **Galácticos** 4 x 3 **Real Várzea**".
- **30 cores** para os times. Desde 11/11/2026 a cor pode repetir entre os times (o uniforme e o nome diferenciam); o time novo
  já vem com a cor menos usada. Os botões de gol do jogo mostram "Gol {nome do time}". Só no torneio (a pelada usa os coletes).
- **Reservas:** cada time tem titulares (os da linha) e reservas.
- **Substituição durante o jogo:** "Substituir" → escolhe quem sai (em campo) → escolhe quem
  entra (reserva). Quem sai **não é removido do time**: só vai para o banco de reservas e
  pode voltar numa próxima substituição.
- **Duração: depende da competição.** O torneio fica salvo no celular até ser encerrado,
  então pode durar um dia ou várias semanas. É separado da pelada do dia: dá para ter
  uma pelada e um torneio guardados ao mesmo tempo.

### 9.2 Como entra no app
- Tela inicial nova: **Pelada** ou **Torneio** (continuar o que estiver em andamento ou criar).
- Torneio tem as próprias abas: **Jogos**, **Jogo**, **Tabela** (classificação/chave),
  **Ajustes**.

### 9.3 Fluxo
1. **Criar:** nome do torneio, formato, jogadores na linha, tempo da partida e, opcional,
   **"Gols terminam a partida"** (desligado por padrão: a partida vai até o fim do tempo).
2. **Regras do torneio** (configuráveis): turno único ou ida e volta, nº de grupos e
   quantos passam, disputa de 3º lugar, nº de cobranças de pênalti, limite de substituições.
3. **Times:** cadastra cada time (nome, cor, goleiro, jogadores em ordem: titulares e reservas) →
   "Fechar time" → próximo. Dá para editar depois.
4. **Sorteio:** grupos / chave / ordem dos jogos, com "sortear de novo" antes de confirmar.
5. **Tabela de jogos:** o app gera todos os jogos da fase (ordem pensada para ninguém
   jogar duas seguidas, quando possível).
6. **Jogar:** escolhe o próximo jogo → mesma tela de Jogo da pelada (placar, cronômetro,
   gols com autor, cartões, goleiro, sons), com o nome e a cor de cada time e o botão
   **Substituir** (titular ⇄ reserva).
7. **Fim do jogo:** resultado entra na classificação / chave; no mata-mata, empate abre
   os pênaltis.
8. **Campeão:** tela de campeão + artilheiro e goleiro menos vazado do torneio.

### 9.4 Regras de cada formato
- **Pontos corridos:** todos contra todos (turno único; opção de turno e returno).
  Vitória 3, empate 1, derrota 0. Desempate (como o Brasileirão, sem gols pró e confronto
  direto): pontos → vitórias → saldo de gols → menos vermelhos → menos azuis → menos
  amarelos → sorteio.
- **Mata-mata:** chave a partir do sorteio. Se o número de times não for potência de 2,
  alguns passam direto na 1ª rodada ("bye"). Empate → pênaltis.
- **Grupos + mata-mata:** times sorteados nos grupos; pontos corridos dentro do grupo;
  os N primeiros de cada grupo vão para o mata-mata (1º de um grupo x 2º do outro).

### 9.5 Pênaltis
- Alternado, número de cobranças configurável (ex.: 3 ou 5); depois, alternadas até
  alguém errar.
- Cada cobrança: quem bateu e **gol / perdeu**. O app avisa quando já está decidido.
- Não conta para artilharia nem para goleiro menos vazado.

### 9.4.1 Mata-mata em ida e volta (opcional)
- Como na **Libertadores**: cada confronto tem **ida e volta** com o **mando invertido**; vale o
  **placar agregado** (não existe gol fora de casa). A ida pode empatar (sem pênaltis); se o
  **agregado** empatar, **prorrogação** (se ligada, 9.4.2) e/ou **pênaltis no fim da volta**. A volta só é liberada depois da ida.
- **Final em jogo único** (padrão, como na Libertadores) ou também ida e volta. Disputa de 3º
  lugar sempre jogo único. Vale para "mata-mata" e para o mata-mata de "grupos + mata-mata".
- Na tela: "Semifinal 1 · ida/volta"; no jogo de volta aparecem a ida e o **agregado**; na chave,
  cada confronto numa caixa com **ida · volta · agregado**.

### 9.4.2 Tempos, intervalo e prorrogação
- **Tempos regulamentares:** quantos (1, 2, 3…), a duração de cada um e o **intervalo** entre eles
  (0 = sem intervalo). Cada tempo conta do zero no relógio; acabou um tempo: "Fim do 1º tempo"
  com **Intervalo** (contagem e apito no fim), **Começar o 2º tempo** ou **Dar acréscimos**.
- **Prorrogação no mata-mata** (opcional): quantos tempos e a duração de cada um. Só entra quando o
  desempate exige, no fim do último tempo regulamentar:
  - **Jogo único** empatado: prorrogação (se ligada) ou direto para os **pênaltis** (se desligada).
  - **Ida e volta:** a **ida** nunca tem prorrogação nem pênaltis (pode terminar empatada). Na
    **volta** vale o **agregado** (ida + volta, **sem gol fora de casa**): empatado → prorrogação
    (ligada) ou pênaltis (desligada); com vencedor no agregado, acaba.
  - Empatou também na prorrogação (no placar, ou no agregado na volta): **pênaltis**.
- O gol guarda em que tempo saiu ("2ºT 7'", "Pror. 1ºT 3'"); o cartão azul conta o jogo todo
  (o intervalo não conta). Fase de grupos e pontos corridos nunca têm prorrogação.

### 9.4.3 Chave como na Copa e mata-mata em tela cheia
- **Chave como na Copa** (grupos + mata-mata; ligada por padrão): dois lados que só se encontram na final.
  - **Passam 2**, com 2, 4 ou 8 grupos: igual à Copa (lado 1: 1ºA x 2ºB, 1ºC x 2ºD…; lado 2: 1ºB x 2ºA,
    1ºD x 2ºC…). O 1º e o 2º do mesmo grupo ficam em lados opostos.
  - **Passam 2**, outros números de grupos: lado 1 = 1º dos grupos A, C, E… e 2º dos B, D…; lado 2 o
    contrário. Sobram vagas: **W.O.** para os 1º com **melhor campanha** daquele lado.
  - **Passa 1**: 1ºA x 1ºB, 1ºC x 1ºD… (2 grupos = direto a final); não fechando, W.O. para os campeões
    de grupo com melhor campanha.
  - **Melhor campanha** (entre grupos): pontos por jogo, vitórias por jogo, saldo por jogo, disciplinar,
    sorteio (por jogo, porque os grupos podem ter tamanhos diferentes). A vaga só sai quando os grupos acabam.
  - 3 ou mais passando por grupo, ou a opção desligada: cruzamento simples de antes.
- **1 grupo só** (grupos + mata-mata com 1 grupo) = pontos corridos com mata-mata no fim: passam de 2 a 8
  (com 2+ grupos, de 1 a 4 por grupo) e a chave segue a tabela: 1º x 2º na final; 1º x 4º e 2º x 3º nas
  semis; 1º x 8º, 4º x 5º, 2º x 7º, 3º x 6º nas quartas. "Chave como na Copa" e "Cada grupo no seu campo"
  somem com 1 grupo.
- **Tela cheia** ("Ver chave do mata-mata" em Jogos, "Tela cheia" na Tabela): lado 1 à esquerda, lado 2 à
  direita, final no meio com o troféu e o campeão; 3º lugar embaixo; quem passa por W.O. aparece tracejado.
  Abre ajustada à tela (zoom mínimo legível) e centralizada na final; botões − / +; deitar o celular mostra tudo.
- **Depois:** melhores terceiros (a "melhor campanha" já serve para isso).

### 9.5.1 Substituições e cartões no torneio
- **Substituições:** ilimitadas por padrão ou com um máximo por jogo (configurável).
  Quem sai vai para o banco e pode voltar.
- **Cartão vermelho:** sai do jogo **sem poder ser substituído** (o time fica com um a menos)
  e fica **suspenso no próximo jogo** do time.
- **Dois amarelos no mesmo jogo** viram vermelho; o vermelho **zera** os amarelos acumulados.
- **Amarelos acumulam no torneio:** ao chegar no **3º amarelo**, fica **suspenso no próximo
  jogo** e a contagem **zera**.
- O app avisa quem está suspenso e não deixa ele entrar em campo naquele jogo.
- **Assistências (opcional, desligadas por padrão):** nas regras, "Marcar assistências". Ligado, depois de um gol
  com autor (não vale gol contra) o app pergunta quem deu o passe, entre os companheiros em campo, ou "Ninguém · não sei".
  As Estatísticas do torneio ganham o quadro **Assistências (Troféu Garçom)**, com o time de cada um.

### 9.5.2 Jogos simultâneos
- Regra **Campos** (1 a 4): quantos jogos podem acontecer ao mesmo tempo (padrão 1).
- Cada jogo em andamento fica num campo ("Campo 1", "Campo 2"), com placar, cronômetro,
  gols, cartões e substituições próprios.
- **Um time não joga dois jogos ao mesmo tempo**: o app só oferece jogos sem time ocupado.
- Aba **Ao vivo**: faixa no topo para trocar entre os jogos em andamento. Ao encerrar um,
  continua no outro que ainda está rolando.
- **Cada grupo no seu campo** (grupos + mata-mata com 2+ campos, ligado por padrão):
  Grupo A sempre no Campo 1, Grupo B no Campo 2… (mais grupos que campos: revezam).
  A lista mostra o próximo jogo de cada campo livre. O mata-mata usa qualquer campo.

### 9.5.3 Goleiro no torneio

- **O goleiro é um jogador do time**, marcado com `goleiro: true`. Cada time tem exatamente um goleiro, obrigatório no cadastro. Como é um jogador comum, cartão, suspensão, substituição, pênalti, artilharia e estatísticas valem para ele sem regra especial.
- **No jogo**, ele começa em campo, no gol. O jogo guarda qual jogador em campo está no gol de cada lado, em `partida.goleiros`.
  - **Do banco:** o reserva que substitui o goleiro, pela substituição normal, vira o goleiro.
  - **Da linha:** "Ir para o gol" nas ações do jogador faz quem está na linha virar o goleiro. Os dois trocam de posição, sem contar substituição.
  - **Goleiro expulso:** o gol fica vazio e o app já pergunta quem vai para o gol. Só alguém da linha pode ir, e o time fica com um a menos, porque ninguém entra no lugar de expulso.
  - **Goleiro suspenso:** o jogo começa com o gol vazio. Alguém da linha vai para o gol, ou um reserva entra direto no gol, sem contar substituição.
- **Gols sofridos e "goleiro menos vazado"** usam quem estava no gol na hora.
- **Torneios antigos**, que guardavam `goleiro: "NOME"` fora da lista, são convertidos ao abrir: o nome vira um jogador do time com o id `<time>-goleiro`. Cada celular converte do mesmo jeito.
- **Sem "marcar o gol depois".** No torneio o gol é sempre dado ao jogador na hora.
- **Sem "desfazer" geral** (vários celulares acompanham pela nuvem). As correções são pontuais (11/11/2026, `logic/torneio/correcoes.ts`):
  - **Gol:** tocar no gol no resumo do jogo remove.
  - **Cartão:** nas ações do jogador, "Tirar o cartão…". O 2º amarelo e o vermelho que ele gerou saem juntos; sem o vermelho, o jogador volta ao jogo.
  - **Regra "Quem saiu pode voltar"** (`regras.reentrada`, padrão ligado = como hoje; sem o campo, pode): desligada, quem jogou e saiu
    fica no banco marcado "saiu" e não entra mais (nem no gol vazio), como num campeonato.
  - **Substituição:** só com a volta proibida (com ela permitida, corrige-se substituindo de novo). "desfazer" no cabeçalho do time
    (ou nas ações de quem entrou) desfaz a última do time: quem saiu volta ao mesmo lugar,
    quem entrou volta ao banco, a substituição deixa de contar (e de contar como "jogou", se era a 1ª vez dele); o goleiro volta ao gol.
    Só enquanto quem entrou está em campo e quem saiu está no banco (`substituicoesFeitas` na partida).
  - **Resultado encerrado:** só o organizador, pelo lápis do jogo na lista de jogos: tira/acrescenta gols (o placar sai dos gols), tira
    cartões e, no mata-mata empatado, os pênaltis. Se um jogo que depende dele já começou (o seguinte da chave ou o 3º lugar, a volta da
    ida, ou o mata-mata, para jogos dos grupos), o **placar e os pênaltis travam**, mas quem fez os gols e os cartões ainda se corrigem
    (`placarTravado`). Tabela, artilharia, suspensões, chave e campeão são recalculados. O gol acrescentado fica sem minuto e sem passe.
  - **Regras do Firestore:** o mesário só **cria** o resultado ao encerrar o jogo que está no campo dele; mudar ou apagar um resultado
    (corrigir, reabrir) é só do organizador. Testado em `testes-regras/isolamento.mjs`.
- **Sigla do time** (3 letras, como no Brasileirão), no cadastro ao lado do nome; vazia, sai do nome (`siglaAutomatica`: "Vermelho FC" → VER,
  "Time 3" → T3). Aparece nos botões de gol ("Gol RUB") e na correção do resultado.

### 9.6 O que reaproveita da pelada
| Já temos | No torneio |
|---|---|
| Lista de jogadores + aviso de nome repetido | Cadastro dos jogadores de cada time |
| "Foi embora" (troca com o 1º da fila) | Substituição (troca com um reserva, que fica no time) |
| Tela de Jogo (placar, cronômetro, sons, fim por tempo/gols) | Cada jogo do torneio |
| Gols com autor, remover gol, bolinhas | Igual |
| Cartões (amarelo, vermelho, azul) | Igual + suspensões (ver 9.5.1) |
| Goleiros fixos | Cada time tem o próprio goleiro (cadastrado no time) |
| Coletes, camisas coloridas | Cor fixa de cada time, escolhida na criação |
| Artilharia, goleiro menos vazado, cartões do dia | Estatísticas do torneio |
| Moeda (cara ou coroa) | Sorteio de quem começa os pênaltis |
| Modal de confirmação, salvar no celular, migração de dados | Igual |

O que muda: na pelada os times **se refazem** a cada partida (fila); no torneio os
times são **fixos** e os jogos vêm de uma **tabela**. A lógica nova fica em
`src/logic/torneio/` (sorteio, tabela de jogos, classificação, chave, pênaltis).

### 9.7 Ordem de construção
1. ✅ Lógica pura + testes (`src/logic/torneio/`, tipos em `src/types/torneio.ts`): sorteio,
   tabela de jogos (pontos corridos), classificação com desempates, chave do mata-mata
   com byes, grupos, pênaltis, substituições e suspensões.
2. ✅ Tela inicial Pelada/Torneio e criação do torneio (formato, regras, times, sorteio).
3. ✅ Tela de jogos (próximo jogo, jogar, em andamento, campeão) e o Jogo do torneio
   (placar e lista de gols reaproveitados, banco, suspensos, substituição, fim de jogo e pênaltis).
4. ✅ Aba Tabela: classificação (pontos corridos e grupos, com quem passa destacado), chave do
   mata-mata (colunas por rodada, rolando de lado, 3º lugar embaixo) e pênaltis no placar.
5. ✅ Campeão (painel em Jogos e Tabela) e estatísticas do torneio: artilharia (com o time),
   goleiro menos vazado e cartões (amarelos acumulados x/3 e quem está suspenso).

### 9.8 Perguntas em aberto
- [x] Times: cadastrados time a time; primeiros nomes = titulares, resto = reservas;
      "Fechar time"; editável.
- [x] Cores e nomes: cada time escolhe na criação; mensagens usam o nome do time.
- [x] Substituições: ilimitadas ou máximo configurável; quem sai vai pro banco.
- [x] Turno/returno, grupos, 3º lugar, cobranças de pênalti: configuráveis.
- [x] Vermelho suspende o próximo jogo; 3 amarelos acumulados suspendem e zeram.
- [x] Sorteio (grupos/chave/ordem): aleatório.
- [x] Expulso não pode ser substituído: o time fica com um a menos.
- [x] 2 amarelos no jogo = vermelho; o vermelho zera os amarelos acumulados.
- [x] Cada time tem o próprio goleiro, cadastrado à parte (não conta na linha).

## 10. Torneio compartilhado (nuvem)

### 10.1 Por quê
Com jogos simultâneos, cada campo tem alguém marcando. Salvo só no celular, cada um
veria só o seu jogo. O torneio passa a ficar na **nuvem (Firebase)**, sincronizado em tempo
real e **funcionando sem internet** (as marcações sobem quando o sinal voltar).
A **pelada continua só no celular**.

### 10.2 Papéis
- **Organizador:** cria o torneio, cadastra times, sorteia, muda regras, vê e controla tudo.
  Compartilha um **código** (ou link) para os outros entrarem.
- **Mesário de campo:** entra com o código, escolhe o campo dele e marca os jogos daquele
  campo (gols, cartões, substituições, encerrar, pênaltis). Vê tudo dos outros campos ao vivo.
- **Mais grupos que campos** (cada grupo no seu campo): os grupos se revezam (A→1, B→2, C→1…),
  mas o campo que termina os jogos dos seus grupos passa a pegar jogos dos outros grupos (não fica
  parado esperando o mata-mata).
- **Campo travado:** quem pega um campo trava para os outros mesários (aparece "Campo 2 · Nome"
  em cinza). Para trocar de mesário: ele toca em "Só acompanhar" (libera) ou o organizador toca
  em **Liberar** na lista de mesários (Ajustes). Nuvem: `torneios/{código}/campos/{n}`; as regras
  garantem que só o dono ou o organizador soltam.
- Precisa entrar com o Google (desde 06/10): conta anônima não lê nem marca o torneio.

### 10.3 Como os dados ficam na nuvem (sem conflito entre celulares)
- `torneios/{código}`: base do torneio (regras, times, grupos, jogos) — só o organizador grava.
- `torneios/{código}/partidas/{jogo}`: jogo em andamento (placar, gols, cartões, escalação,
  cronômetro, campo) — cada mesário grava só o do seu campo.
- `torneios/{código}/resultados/{jogo}`: resultado de jogo encerrado (com a hora em que
  acabou, que define a ordem para as suspensões).
- Cada celular junta as três partes e usa a mesma lógica de hoje (`src/logic/torneio`).

### 10.4 Etapas
1. ✅ Lógica de sincronização (separar / juntar / o que mudou) + testes (`logic/torneio/sincronia.ts`).
2. ✅ Camada "nuvem" (`src/nuvem/`): Firebase e uma de teste (servidor local
   `testes-e2e/servidor-nuvem.mjs`), escolhida pelo `.env.local` / localStorage.
3. ✅ Telas: criar (já compartilhado) / entrar com código ou link de convite, campo do
   mesário, travas por papel, faixa com código e "sem internet".
4. ✅ Teste com dois "celulares" (organizador + mesário) no navegador.
5. Ligar no Firebase de verdade (projeto do usuário) e testar.

## 12. Campo pago (pelada)
- **Ajustes → Campo pago:** valor do campo; divisão **proporcional** (campo ÷ quem está na
  lista, arredondado para cima no centavo; ex.: R$ 120 ÷ 12 = R$ 10) ou **valor por pessoa**
  (ex.: R$ 15; o que passa do campo é sobra para o caixa); **chave Pix** e nome de quem recebe
  (a cidade do Pix vai sempre "BRASIL": o banco não confere); opção **"Já paguei" já vale como pago** (sem conferir).
- **Pix copia e cola + QR Code** gerados no próprio app (BR Code do Banco Central), com o valor.
  O dinheiro vai **direto** de quem paga para o organizador: **sem taxa**, o app não toca no dinheiro.
- **Lista:** faixa "💰 Campo · R$ 10 cada · 7/12 pagos" → janela com o QR, "Copiar Pix",
  **"Link p/ grupo"** e todos os pagantes (toque = pago/desfaz; amarelo = avisou).
- **Link de pagamento** (`?pagar=CÓDIGO`, sem instalar nada): mostra o valor, o QR e os nomes; a
  pessoa paga e toca no **próprio nome → "Já paguei"** → no app do organizador fica amarelo
  ("avisou · confirmar") na hora; ele confere no banco e confirma (verde, aparece no link também).
- **Nuvem:** `cobrancas/{código}` (o organizador publica) + `avisos/{jogador}`. Regras: quem tem
  o link só marca "avisou" (ou "pago" com a confirmação automática); só o organizador confirma;
  ninguém de fora desfaz um "pago".
- Quem foi embora depois de pagar continua na conta. **Depois:** confirmação automática via
  empresa de pagamento (com taxa).

### 12.1 Login com Google e caixa da pelada
- **Login com Google é a primeira tela** (quem já entrou vai direto para o início). Exceção: o link
  de pagamento (`?pagar=`) abre sem login. Ao entrar, a conta anônima do celular **vira** a conta
  Google (mesmo uid: torneios e cobranças continuam seus); se essa conta já existe (outro celular),
  troca para ela. "Sair" volta para a tela de login.
- **Sem janela nova** (no celular a janela separada trava): login de um toque do Google (folha por
  cima do app, Google Identity Services); se o celular não mostra a folha, vai para a página do
  Google **na mesma tela** e volta (redirect). O `authDomain` no site é o próprio domínio
  (`dois-ou-dez.web.app/__/auth/`), senão Safari/Chrome bloqueiam a volta. No cliente OAuth
  (Google Cloud → Credenciais): origem `https://dois-ou-dez.web.app` e redirecionamento
  `https://dois-ou-dez.web.app/__/auth/handler`.
- **Foto do Google** ao lado da logo em todas as telas.
- **Caixa da pelada** (cartão na tela inicial, precisa de login): **saldo** + lançamentos
  (data, descrição, +entrada / −saída); botões "+ Entrada" e "− Saída"; tocar apaga.
- No campo pago: **"Lançar no caixa"** (uma vez por pelada) → entra o que foi pago e sai o campo
  (ex.: R$ 180 − R$ 120 = +R$ 60).
- **Um caixa por turma (06/11):** cada lançamento guarda a turma; o caixa filtra por turma (Todas mostra o saldo total), e o "Lançar no caixa" usa a turma da pelada. Lançamentos antigos ficam em "Sem turma".
- Nuvem: `usuarios/{uid}/caixa/{id}`; regra: só o dono lê e escreve. Fica no perfil: troca de
  celular, entra com o Google e o caixa está lá.

### 12.1.1 Cancelar a pelada
- **"Cancelar pelada"** no fim da tela "Nova pelada" e no fim dos Ajustes (com a pelada rolando):
  descarta tudo do dia (lista, jogos, pagamentos) **sem salvar**: nada vai para o histórico nem
  para o caixa, e o link de pagamento é apagado (quem abrir vê "Link não encontrado").
- Os **ajustes voltam a ser os de antes** daquela pelada (ex.: o campo pago ligado só para teste).
  Diferente de **Encerrar** (na Tabela), que guarda no histórico e mantém os ajustes.
- **Encerrar ou cancelar a pelada volta para a tela inicial.** No torneio, quando sai o campeão
  (final confirmada), o app volta para o início, e o cartão do torneio mostra "🏆 campeão" ("Ver");
  abrir de novo um torneio encerrado mostra a tabela e a chave normalmente.

### 12.2 Histórico das peladas e temporada
- Ao **encerrar** a pelada (com login), ela vai para `usuarios/{uid}/peladas/{id}`: data, dia e o
  estado só com as partidas terminadas (a em andamento e o campo pago ficam de fora). Peladas
  encerradas antes disso não voltam.
- Tela **Histórico** (cartão no início): aba **Temporada** (vitórias, artilharia com 👑 vezes
  artilheiro do dia, goleiros por média de gols sofridos) e aba **Peladas** (toca para ver os
  jogos e destaques, compartilhar a seleção de novo ou apagar).
- O mesmo jogador em peladas diferentes é reconhecido **pelo nome** (sem acento/maiúsculas).

## 13. App de loja (Capacitor)

O **mesmo código** do site vira app Android (e iPhone depois) com o Capacitor; o site continua
no ar para quem não instalar.
- **Identificador:** `app.doisoudez` (dá para trocar até publicar na loja; depois, nunca mais).
- **Login do Google:** no app, pela tela de contas do próprio celular (`@capacitor-firebase/authentication`;
  o Google não deixa entrar pelo navegador interno). App Android registrado no Firebase com a impressão
  digital (SHA-1/SHA-256) da chave de teste; `android/app/google-services.json`.
- **Links** (pagamento, convite do torneio) apontam para `https://dois-ou-dez.web.app` (no app o
  endereço interno é "localhost"). **Compartilhar** (imagens e textos) usa o do celular.
- Service worker só no site (no app já está tudo dentro).
- **Ferramentas** (na pasta do usuário, sem instalar no sistema): Node 22, Java 21 e Android SDK em
  `~/.local/opt` e `~/Android/Sdk`; `source ~/.local/opt/android-env.sh`. Gerar o APK de teste:
  `npm run android` → `android/app/build/outputs/apk/debug/app-debug.apk`.
- **Ícone e abertura:** gerados da logo (`assets/` → `npx @capacitor/assets generate --android`).
- **Próximos:** apito com o celular bloqueado (notificação agendada com som), chave de assinatura
  da loja (a de teste não serve para publicar) e conta na Play Store (US$ 25).
- **iPhone (App Store):** projeto em `ios/` (11/11/2026), só iPhone, `npm run ios` atualiza. No iPhone, o login
  tem **Entrar com a Apple** em primeiro (a Apple exige quando há login do Google); ao excluir a conta, confirma
  com a Apple e cancela a autorização. Compras: chave `VITE_REVENUECAT_IOS` e códigos com ponto
  (`pelada_premium.mensal`…), que o servidor aceita junto com os da Play. Passos que faltam: `ios/LEIA-ME.md`.

## 11. Melhorias para comercializar (depois)

Hoje já dá para usar. Antes de vender para clientes:

**Indispensável**
1. **Conta de verdade do organizador** (Google / e-mail) no lugar do login anônimo: não
   perde o torneio ao trocar de celular; vê os torneios dele em qualquer aparelho.
2. **Mesários aprovados pelo organizador**: quem entra com o código fica aguardando; só
   aprovados marcam jogos (garantido pelas regras do Firebase).
3. **Código de convite separado do torneio**: id longo e secreto para o torneio; o código
   curto é só convite, que o organizador pode trocar/desativar se vazar.
4. **App Check**: só o app oficial acessa o Firebase (evita abuso e custo inflado).

**Operação**
5. Dois projetos Firebase: **teste** e **produção**.
6. **Custos**: alerta de gastos, limpeza de torneios antigos, modelo de preço (assinatura?).
7. **LGPD**: política de privacidade, termos de uso, excluir dados a pedido.
8. **Monitoramento de erros** e **backup**.

**Mais à frente**
9. Pelada na nuvem também (histórico e estatísticas ao longo das semanas). (Feito: 12.2.)
10. **Cobrança:** ver seção 14 (sem anúncios; planos pagos pela loja).

## 14. Plano pago (app de loja)

Decidido em 07/10: **sem anúncios**; o app é vendido como **aplicativo de loja** (Play Store
primeiro, App Store depois). Só o **organizador** paga; mesários e jogadores usam de graça.

### 14.1 Planos (decidido em 07/10: sem plano grátis para sempre)

| Plano | Preço | O que libera |
|---|---|---|
| **10 peladas grátis** | R$ 0 | Tudo liberado nas 10 primeiras peladas (por conta **e** por celular) |
| **Pelada Premium** | R$ 14,90/mês ou **R$ 119/ano** | Peladas ilimitadas com tudo: estatísticas, imagens, Pix + caixa, histórico e ranking, elenco |
| **Torneio avulso** | R$ 34,90 por torneio | 1 torneio **compartilhado** (mesários, vários campos, ao vivo), times ilimitados (o crédito não vence). **O 1º é grátis** (até 8 times) |
| **Liga / Arena** (2ª fase) | R$ 49,90/mês | Torneios ilimitados + Pelada Premium + vários organizadores na mesma conta |

- **Só o organizador paga.** Mesários e jogadores nunca pagam (link do Pix, acompanhar o torneio…).
- **O que conta como 1 pelada:** o 1º "Apitar" do dia. Montar a lista e cancelar não gasta. Pelada
  aberta de um dia para o outro é encerrada na virada do dia (a seguinte conta como nova).
- **Contador no servidor** (`usuarios/{uid}/plano.peladasUsadas`) e **por celular** (código do app no
  aparelho, que não muda ao reinstalar; não é dado pessoal): 10 por conta e 10 por celular, o que acabar
  primeiro. Sem internet a pelada funciona e conta quando a conexão voltar.
- No app: "Pelada 7 de 10 grátis"; aviso na 9ª e na 10ª; na 11ª, a tela de assinatura. **Nada se perde**:
  histórico e peladas antigas continuam visíveis.
- Turma revezando organizador (cada um com o seu celular e conta) não é bloqueado: dá trabalho e cada
  um vira um usuário que conhece o app.
- **Imagens para o WhatsApp** sempre com a marca do app (é a propaganda que os jogadores veem).

### 14.2 Como o pagamento funciona
- Dentro do app, assinaturas e compras digitais **têm que** passar pela loja (Google Play Billing /
  Apple In-App Purchase; taxa de 15%). O Pix do campo pago continua direto entre jogadores e
  organizador (serviço do mundo real: as lojas permitem).
- **RevenueCat** entre o app e as lojas: um código só para Android e iPhone; cuida de teste grátis,
  renovação, cancelamento e reembolso. Grátis até US$ 2.500/mês de receita. O usuário no RevenueCat
  é o **uid do Firebase** (a conta Google do organizador).
- **Produtos na loja:**
  - assinatura `pelada_premium` com dois planos: mensal (R$ 14,90) e anual (R$ 119) — o "grátis" são as
    10 peladas, controladas pelo app (sem pedir cartão);
  - compra avulsa `premium_12_meses` (R$ 119), **consumível**: 12 meses de Premium **sem renovação** —
    existe para quem quer pagar no **Pix** (no Google Play, o Pix só vale para compras avulsas, não para
    assinaturas; decidido em 08/10). Comprar de novo soma mais 12 meses a partir do vencimento;
  - compra avulsa `torneio_avulso` (R$ 34,90), **consumível**: cada compra vira 1 crédito de torneio
    (aceita Pix);
  - (2ª fase) assinatura `liga` (R$ 49,90/mês).
- **Formas de pagamento** (quem cuida é a loja): assinatura com cartão, saldo do Google Play, PayPal,
  Mercado Pago, PicPay; compras avulsas (Premium 12 meses, Torneio avulso) também com **Pix**.
- **Quem decide se a pessoa pagou é o servidor, nunca o celular:** o RevenueCat avisa o Firebase
  (extensão oficial do RevenueCat para Firebase ou um webhook numa Cloud Function), que grava em
  `planos/{uid}` → `{ premiumAte: <data>, assinatura: true|false, creditosTorneio: n, liga: até <data> }`
  (`assinatura: false` = Premium avulso de 12 meses, que não renova sozinho).
  As regras do Firestore **proíbem o app de escrever** nesse documento.
- **Usar um crédito de torneio** (compartilhar o torneio) é uma função no servidor
  (`usarCreditoDeTorneio`): confere o saldo, desconta 1 e marca o torneio como pago (`torneios/{código}.pago`).
  As regras só deixam mesários entrarem em torneio pago (ou no 1º grátis até 8 times).

### 14.3 Travas no app (o que muda nas telas)
- **Começar pelada** (o 1º "Apitar"): sem Premium e sem peladas grátis sobrando, abre a tela
  "Pelada Premium" (o que libera, preço mensal/anual). Contador "Pelada n de 10 grátis" no início.
- **Compartilhar torneio** (e "Convidar mesários"): sem crédito, abre "Torneio avulso" (R$ 34,90) ou
  "Liga". O 1º torneio até 8 times passa direto.
- **Torneio no celular com mais de 8 times:** pede o torneio avulso.
- **Tela "Meu plano"** (no menu da foto): plano atual, validade, créditos de torneio, "Restaurar compras"
  e "Gerenciar assinatura" (abre a loja).
- Quem já usava antes do plano pago: **período de cortesia** (ex.: 30 dias de Premium) para não perder nada.

### 14.4 O que precisa antes de cobrar
1. **Conta do Play Console como pessoa física** (decidido em 16/10). A conta de organização pedia o número
   D-U-N-S, e o pedido grátis pelo Dunsguide (CIAL) exigia uma planilha comercial, os 3 últimos balanços e
   SPED contábil: burocrático demais. A conta pessoal:
   - custa US$ 25 e pede verificação de identidade com documento;
   - mostra o nome de quem publica na loja;
   - por ser **conta pessoal nova**, precisa de **teste fechado com 12 testadores por 14 dias** antes de publicar em produção.
   **Recebimento:** o perfil de pagamentos fica no CPF. Ver com o contador como declarar (receita do exterior,
   carnê-leão) ou migrar para a ME depois. Dá para transferir o app para uma conta de organização no futuro.
   (Plano antigo: conta de organização no CNPJ da ME, com D-U-N-S. O pedido no Dunsguide ficou incompleto em
   16/10; nada foi enviado na etapa de dados da empresa.)
2. **Firebase no plano Blaze** (pago por uso; necessário para as funções do servidor). Custo perto de zero no início.
3. **Conta no RevenueCat** ligada ao Play Console.
4. **Termos de uso e política de privacidade** (página no site) e o formulário de "segurança de dados".
   Feito (09/10, local): `public/termos.html`, `public/privacidade.html` (LGPD; controladora: a ME). Links no
   login ("Ao entrar, você concorda…") e no menu da foto. Falta o formulário de segurança de dados no Play Console.
5. **Excluir conta dentro do app** (exigência da Play Store para apps com login) + página no site para pedir.
   Feito (09/10, local): menu da foto → "Excluir conta" (pede o Google de novo se o login for antigo; apaga
   histórico, turmas, caixa, torneios e cobranças do dono e a conta; ficam `contadores`/`aparelhos`, sem nome,
   e `planos`, registro de compra). Página `public/excluir-conta.html` (link para o Play Console).
6. **Chave de assinatura oficial** do app (a de teste não serve).
7. **Teste fechado:** 12 testadores (contas Google) com o app instalado pela Play Store durante 14 dias seguidos,
   antes de pedir a publicação em produção (exigência para conta pessoal nova).
8. **Material da loja pronto (16/10), na pasta `loja/`:**
   - textos e respostas dos formulários;
   - ícone, imagem de destaque e 8 capturas;
   - o roteiro do teste fechado e a lista de verificação para quando a conta for aprovada.

   O app de loja sai com `npm run android:loja` (`.aab` assinado com a chave de upload, que fica em
   `~/.config/dois-ou-dez/`, fora do Git, e já está cadastrada no Firebase). Depois do 1º envio, cadastrar no
   Firebase a chave de assinatura do Google (está em `loja/README.md`).

### 14.5 Ordem de implementação
1. ✅ **Conta com plano** (08/10): `planos/{uid}` (só o servidor grava; o dono lê) + tela **"Meu plano"** no
   menu da foto.
2. ✅ **Travas** (08/10), com a cobrança **desligada** até o lançamento (`config/cobranca.ativa`, muda no
   console do Firebase, sem versão nova do app):
   - 1º "Apitar" da pelada: conta 1 (conta em `contadores/{uid}.peladas` e celular em `aparelhos/{código}`);
     sem Premium e sem grátis sobrando, abre a tela "Pelada Premium" e a pelada não começa.
   - Início: "Pelada 3 de 10 grátis" / "Peladas grátis usadas".
   - Torneio: o 1º é grátis e nasce com `limiteDeTimes: 8` (o 9º time abre o "Torneio avulso"); do 2º em diante,
     sem crédito, abre o "Torneio avulso". Com crédito, por enquanto cria sem descontar (falta o passo 3).
   - O **contador não precisa de servidor**: as regras só deixam somar 1 (não zera, não pula, não apaga) —
     testado no emulador (`npm run test:regras`). Código do celular: `@capacitor/device` (não muda ao
     reinstalar); no navegador, um código guardado no navegador (mais fraco).
   - Enquanto a cobrança está desligada, nada é contado (ninguém gasta as grátis antes do lançamento).
3. **Funções no servidor** (Blaze ativo em 09/10, teste grátis do Google Cloud até 08/01/2027 — antes disso,
   "Fazer upgrade" para conta paga — **feito em 07/11/2026**: conta completa, créditos restantes valem até 08/01/2027; alerta de orçamento "Firebase Project dois-ou-dez" de R$ 50/mês, avisos em 50%, 90% e 100%, só alerta, sem limite): `functions/` (Node 22, região `southamerica-east1`).
   - `avisoDeCompra`: webhook do RevenueCat (senha no cabeçalho, segredo `REVENUECAT_WEBHOOK`); grava
     `planos/{uid}` com `functions/plano.js` (assinatura: data da loja; 12 meses: soma 365 dias; torneio: +1
     crédito; reembolso desfaz). Cada aviso conta uma vez (`avisosDeCompra/{id}`). O `app_user_id` no
     RevenueCat tem de ser o uid do Firebase.
   - `usarCreditoDeTorneio` (chamada do app): desconta 1 crédito; o app só cria o torneio se der certo.
   - Testes: `cd functions && npm test` (regras) e emulador (aviso → Premium, senha errada → 401).
   - **Publicado em 09/10.** Endereço do webhook (colar no RevenueCat):
     `https://southamerica-east1-dois-ou-dez.cloudfunctions.net/avisoDeCompra`, cabeçalho
     `Authorization: Bearer <senha>`; a senha fica só em `~/.config/dois-ou-dez/revenuecat-webhook.txt`.
   - **RevenueCat (10/10):** conta criada, projeto "Dois ou Dez", app "Dois ou Dez (Android)" (`app.doisoudez`,
     sem a credencial do Play ainda) e webhook "Servidor Dois ou Dez" (produção e sandbox, todos os eventos)
     — evento de teste chegou e passou na senha. Falta: credencial (conta de serviço) do Play, produtos,
     entitlement e o SDK no app (passo 4).
4. **RevenueCat + Play Billing** no app Android (produtos de teste no Play Console) e as telas de compra.
   - **02/11/2026:** planos renomeados: **Dois ou Dez Pro** (o antigo Pelada Premium) e **Dois ou Dez Ultimate**
     (R$ 49,90/mês: tudo do Pro + torneios ilimitados, sem limite de times; "vários organizadores" fica para depois).
   - Produtos criados e **ativos** no Play Console: `pelada_premium` (planos `mensal` R$ 14,90 e `anual` R$ 119),
     `ultimate` (`mensal` R$ 49,90), produtos únicos `premium_12_meses` (R$ 119) e `torneio_avulso` (R$ 34,90).
   - App: `src/store/compras.ts` (RevenueCat 13.7.4, chave pública em `VITE_REVENUECAT_ANDROID` no `.env.local`);
     `TelaPremium` e `MeuPlano` compram e restauram de verdade; com a cobrança desligada, só avisam.
   - Servidor (`functions/plano.js`): entende o `ultimate` (grava `ultimateAte`; vale como Premium). Publicado em 02/11/2026
     junto com o site (termos e privacidade com os nomes novos).
   - Versão 4 (1.0.3) **enviada para revisão** no teste fechado (02/11/2026).
   - Recebimento: o perfil para pagamentos da conta agora é da **LANDIM DIGITAL CONSULTING LTDA** (CNPJ), o mesmo do Zulp;
     nome na fatura "KAIROS APPS".
   - **RevenueCat ligado à Play (02/11/2026):** conta de serviço `revenuecat@dois-ou-dez.iam.gserviceaccount.com`
     no Google Cloud do projeto `dois-ou-dez` (APIs Android Publisher e Play Developer Reporting ativas; papéis
     Administrador pub/sub e Visualizador de monitoramento). Chave JSON **fora do projeto**, em
     `~/.config/dois-ou-dez/revenuecat-play.json`, e enviada ao app Android no RevenueCat. No Play Console ela entra
     em Usuários e permissões, com permissões da conta (ver app, ver dados financeiros, gerenciar pedidos e
     assinaturas); por serem da conta, serve também para o Zulp. Notificações em tempo real: tópico
     `projects/dois-ou-dez/topics/Play-Store-Notifications` (Play → Configuração de monetização, com produtos únicos);
     a notificação de teste chegou.
   - Produtos no RevenueCat: `pelada_premium:mensal`, `pelada_premium:anual`, `ultimate:mensal`, `premium_12_meses`
     (não consumível) e `torneio_avulso` (consumível). Entitlements `pro` (os do Pro + Ultimate) e `ultimate`. Oferta
     `default` (a atual) com os 5 pacotes: `$rc_monthly`, `$rc_annual`, `ultimate_mensal`, `pro_12_meses`,
     `torneio_avulso`. O app acha cada um pelo código do produto, não pelo pacote.
5. **Contador das 10 peladas** (conta + celular), cortesia de quem já usava, excluir conta, termos e política.
6. Teste fechado na Play Store → lançamento. Depois: iPhone e a Liga / Arena.

## 15. A turma: reaproveitar a lista e o relatório da temporada

Objetivo: o mesmo jogador ser reconhecido de uma pelada para a outra, para o app montar o
**relatório da temporada** (artilheiro do ano, time do ano…) e para a lista sair mais rápido.
Sem dado pessoal: só o **apelido** (o mesmo que já se digita hoje). Fica no perfil do organizador.

### 15.1 Jogadores da turma (reaproveitar a lista)
- **Turmas:** `usuarios/{uid}/turmas/{turmaId}` → `{ nome, criadaEm }`. Todo nome que joga uma pelada
  vira um **jogador da turma**: `usuarios/{uid}/turmas/{turmaId}/jogadores/{id}` →
  `{ nome, peladas, ultimaPelada, arquivado }`. O `id` é o mesmo em todas as peladas daquela turma.
- **Na Lista, ao digitar** ("JU…"): sugestões da turma (sem acento/maiúsculas; começa igual ou uma letra
  trocada), com "12 peladas". Tocar adiciona com o id dele.
- ~~**"Quem costuma vir"**~~: removido em 07/11/2026. A presença agora é confirmada pelo link da pelada;
  ao digitar, as sugestões da turma continuam aparecendo.
- **Nome novo parecido** com alguém da turma: "Parece com JOÃO S. — é ele?" (Sim / Não, é outra pessoa).
- **Dois iguais de verdade** (dois "JOÃO"): pede para diferenciar ("JOÃO PEDRO"), como a lista já faz.
- **Tela "Turma"** (no Histórico): renomear, juntar duplicados, arquivar quem parou de vir (o histórico
  dele fica).
- **Peladas antigas:** na 1ª vez, o app monta a turma com os nomes do histórico, junta os iguais (sem
  acento/maiúsculas) e mostra os parecidos para você decidir (juntar ou separar).

### 15.2 Relatório da temporada (no Histórico → Temporada)
- **Temporada = o ano** (2026, 2027…), com um seletor de ano.
- **Artilheiro do ano:** mais gols (desempate: menos peladas, depois mais vezes artilheiro do dia).
- **Time do ano:** os jogadores que **mais vezes entraram na Seleção da pelada** (a seleção do dia já existe
  para cada pelada), um time inteiro (tamanho da linha) + o **goleiro do ano**. Mostra "9× na seleção".
  Desempate: mais vitórias, mais gols, mais presença.
- **Goleiro do ano:** menor média de gols sofridos por jogo (com um mínimo de jogos).
- **Mais vitórias**, **mais presente** (peladas) e o ranking completo (o que já existe).
- **Imagem para compartilhar** "Time do ano 2026" no campo, igual à seleção da pelada (com a marca do app).
- Como o histórico guarda todos os jogos de cada pelada, o relatório vale **também para as peladas que já
  aconteceram** (reconhecidas pelo nome até a turma existir; depois, pelo id).

### 15.3 Decisões (07/10)
- **Presença mínima** para o Time do ano e o Goleiro do ano: **65% das peladas** da turma no ano (gente assídua; antes era 25%).
- **Time do ano** (07/10): quem mais veio às peladas; no empate, mais gols, depois mais vitórias.
- **Várias turmas** desde o começo ("Pelada de terça", "Pelada de sábado"): cada uma com seus jogadores,
  histórico e relatório. A pelada nova escolhe a turma (fica a última usada). Peladas antigas vão para
  uma turma "Minha pelada".
- **Temporada = o ano.**
- Entra no Premium (14.1): nas 10 peladas grátis e depois no Premium.

### 15.4 Ordem de implementação
1. ✅ Turma montada a partir do histórico + `id` estável nas peladas novas (sugestões na Lista).
2. ✅ "Quem costuma vir" e "É ele?" para nomes parecidos.
3. ✅ Relatório: seletor de ano, artilheiro, time do ano, goleiro do ano + imagem do Time do ano.
4. ⏳ Tela "Turma" (renomear, juntar, arquivar). Já dá para **remover a turma** nos Ajustes (apaga os jogadores e as peladas dela, com confirmação).

Feito em 07/10: turmas na nuvem (`usuarios/{uid}/turmas/{id}` + `jogadores/`), escolha da turma nos
Ajustes, importação automática das peladas antigas para "Minha pelada", Histórico com abas Temporada /
Peladas por turma e ano. Testes: `turma.test.ts`, `relatorio.test.ts` + e2e no navegador.

## 16. Pelada compartilhada (acompanhar e passar o controle)

**Por quê:** numa pelada o celular de quem organizava descarregou e tudo parou. Compartilhar a pelada resolve isso. O recurso é **grátis**, porque serve para ajudar quem monta a pelada.

### 16.1 Papéis (o mesmo modelo dos mesários do torneio, seção 10.2)
- **Dono:** quem criou a pelada. Compartilha dois links.
- **Quem acompanha** (`?ver=CÓDIGO`):
  - **Abre sem login**, como o link de pagamento.
  - Vê **Fila, Jogo e Tabela ao vivo**: placar, cronômetro, gols e a fila.
  - Não vê Ajustes e não tem nenhuma ação: não marca gol, não dá cartão, não encerra, não desfaz nem mexe na lista.
- **Quem assume o controle** (link de controle, com uma chave secreta):
  - Pede login.
  - Vira quem marca a pelada. **Só um celular controla por vez**, como o campo travado do mesário. O celular anterior passa a só acompanhar.
  - O dono retoma o controle com um toque.
- **Encerrar a pelada:** o encerramento vai sempre para o **histórico, o caixa e a turma do dono**, nunca para os de quem ajudou.

### 16.2 Nuvem
- **`peladas/{código}`:** `{ dono, nomeDoDono, controlador, nomeDoControlador, app (estado + cronômetro), encerrada, atualizadaEm }`.
  - Qualquer celular com o login anônimo lê.
  - Só o `controlador` grava. A pilha do desfazer não vai para a nuvem: quem assume começa sem ter o que desfazer.
- **`peladas/{código}/privado/chave`:** a chave do link de controle. Só o dono lê.
- **Assumir o controle:** quem tem o link grava a chave em `pedidos/{uid}` e troca o `controlador`. A regra confere se a chave bate. O dono retoma sem chave.
- O cronômetro vai como horários (início e acumulado). Cada celular calcula o tempo pelo próprio relógio.
- **Quem assume não mexe na pelada salva no próprio celular:** a pelada de outra pessoa fica só na memória.
- **Na tela:**
  - **Pelada encerrada:** quem assiste e quem ajudou caem direto na **Tabela final**, com a faixa "Pelada encerrada" e a data do dia da pelada. Fica só para ver, sem ação nenhuma, sem as abas Fila e Jogo e sem levar ao resto do app (quem recebeu o link não usa a plataforma). A Tabela já tem resultados, classificação, artilharia, seleção, cartões e o botão de compartilhar o resumo.
  - O dono vê a mesma tela quando quem ajudou encerra, com o botão "Fechar".
  - Quem está no controle aparece numa faixa no topo.
  - O dono que não está no controle só acompanha, com o botão "Retomar o controle".
  - **Quem ajudou encerrou:** o celular do dono guarda sozinho no histórico e na turma dele, porque só ele grava na própria conta. Depois mostra o resultado final com "guardada no seu histórico". Se o celular do dono estiver desligado nessa hora, a pelada fica na nuvem e é guardada quando ele abrir o app.

### 16.2.1 Links no app instalado (App Links, 18/10)
- **Com o app instalado:** os links do site (`?ver=`, `?controle=`, `?pagar=`, `?entrar=`) abrem dentro do app, já logado na conta da pessoa.
- **Sem o app:** os links abrem no navegador. Para acompanhar, a pessoa entra como anônima, sem login.
- **Como funciona:**
  - o manifesto Android declara os links do site;
  - o site publica `/.well-known/assetlinks.json` com as impressões digitais das chaves (por isso o `firebase.json` deixa passar a pasta `.well-known`);
  - `src/utils/linksDoApp.ts` põe os parâmetros do link no endereço antes de o App carregar.
- **Chaves no `assetlinks.json`:** hoje, a de upload e a de teste (debug). **Depois do 1º envio à Play Store, incluir a chave de assinatura do Google.**

### 16.3 Etapas
1. ✅ Link para acompanhar (`?ver=`): o dono publica e quem acompanha vê só para leitura.
2. ✅ Passar o controle (`?controle=…&chave=…`):
   - chave secreta e um celular por vez;
   - retomar o controle;
   - encerramento indo para o histórico do dono;
   - QR code para passar de um celular para o outro.
3. Testar no Firebase de verdade, depois de publicar as regras (`firestore.rules`).

## 17. Conta do jogador: carta, foto e link da pelada (planejado)

Decidido em conversa em 06/11/2026, ainda não feito. **Só começa depois do pedido de produção na Play Store.**

**Objetivo:** hoje só o organizador tem motivo para instalar o app. A conta do jogador dá a quem só joga um motivo
próprio (a carta dele), sem obrigar ninguém a baixar nada. Ideia de presença veio de olhar o OrganizaFUT (concorrente).

### 17.1 Regras
- **Jogador nunca paga.** Só o organizador paga para montar pelada e torneio (seção 14). Nada muda nos planos.
- **Ninguém é obrigado a ter conta nem o app.** Quem não quiser continua só com o nome, como hoje.
- **Uma conta para todas as peladas:** o mesmo jogador pode estar em várias turmas, de organizadores diferentes.
- **Dados de hoje:** estamos em teste, então os jogadores e estatísticas atuais não são migrados. A carta começa do zero.

### 17.2 Link da pelada
- O organizador manda **um link** no grupo. Sem o app, abre no navegador (também no iPhone, como o link do Pix);
  com o app instalado no Android, abre direto no app.
- Quem abre tem duas opções: **entrar com a conta** ou **só digitar o nome**.
- **Só o nome:** ao digitar, aparecem os nomes da turma para tocar (como na Lista do organizador, seção 15.1); só vira
  nome novo se a pessoa não achar o dela. Não tem carta nem histórico pessoal (17.3).
- Quem não abriu o link o organizador adiciona pelo nome, como hoje. A lista continua na mão dele (pode tirar alguém).
- **Feito (07/11):** `?lista=CÓDIGO` e a parte de Confirmados na Lista (`listas/{código}/confirmados/{id}`). A pessoa cai em Confirmados, e o organizador toca em quem chegou: entra no fim da fila. Quem não veio fica ali e some ao encerrar. Quem é digitado e já confirmou vira a mesma pessoa.
- **Nomes (07/11):** as estatísticas seguem a conta; o nome é só como a pessoa aparece. Apelido no perfil (até 20 letras; sugere o primeiro nome; o e-mail nunca aparece). Nome igual ao de alguém da lista: o app pergunta se é a mesma pessoa (liga a conta) ou outra (o organizador inclui o sobrenome). Digitou um nome com dois confirmados: mostra os dois.
- **O link só coloca a pessoa na lista.** A ordem de chegada (que define os times) continua sendo do organizador: é ele quem diz quem chegou primeiro.
- Entrou com a conta: não precisa de aprovação, o nome aparece na lista e a conta **fica salva na turma**. Na próxima
  pelada, ele aparece nas sugestões já com foto e ligado à conta.
- **Abriu no navegador:** aparece a chamada **"Baixe o app e tenha todo o seu histórico de jogos!"** com o botão da
  Play Store, sem bloquear nada (dá para fechar e seguir). No iPhone, só quando o app estiver na App Store.
- **Presença (depois):** o mesmo link vira "Quem vem?": confirmar antes do jogo, limite de vagas e lista de espera.
  Ao chegar, um toque põe na ordem de chegada.

### 17.3 Com conta x só o nome
- **Decidido: não existe "este sou eu".** Quem entra com a conta não escolhe nome na lista: a conta entra direto. Ligar
  conta a nome antigo geraria duplicados e erros nas estatísticas.
- **Só com a conta há histórico pessoal.** Quem usa só o nome não tem registro: a estatística fica naquela pelada.
  Esse é o motivo para criar a conta e ter o app.
- Quem cria a conta depois começa do zero: a carta conta a partir do primeiro jogo com a conta.
- **O ranking do ano da turma continua como está** (seção 15, parte do Premium): soma todo mundo da turma, com conta ou só
  com o nome. Ele é do organizador; o histórico pessoal é que fica só para quem tem conta.
- **Carta e histórico pessoal ficam no app** (Android agora, iPhone quando sair na App Store). No navegador, o link serve
  para entrar na lista e mostra a chamada para baixar.

### 17.4 Perfil e carta
- Tela de perfil com **foto** (trocar a foto) e a **carta do jogador**: as estatísticas de todas as peladas, com
  **filtro por pelada/turma**. Só contam os jogos com a conta ligada.
- Parte da carta que já existe na Tabela (seção 3), mas com **identidade própria do Dois ou Dez**: sem o nome FIFA e sem
  copiar a carta deles, nem no app nem na Play Store.
- A carta mostra números (jogos, vitórias, gols, assistências…). Uma "nota" não pode depender só de quem marca.
- **Compartilhar a carta** como imagem, sempre com a marca do app (propaganda no WhatsApp e no Instagram).
- **Toda carta leva a logo do Dois ou Dez** (na tela e na imagem de compartilhar): é importante para a marca.
- **Layout decidido (06/11):** veio da ficha do jogador que ficava na Tabela (escudo vertical): a foto entra
  no lugar da camisa, a carta inteira muda de cor com as conquistas (`nivelDaCarta`) e o desenho de fundo são marcações de campo.
  Acima do ouro existe a **diamante** (bronze 0, prata 6, ouro 12 e diamante 16 pontos; insígnia bronze vale 1, prata 2, ouro 3; máximo 18).
  No topo, a **lendária**, preta e dourada como a ficha original: pede 18 pontos e 8 insígnias no ouro na mesma temporada (um gol contra já tira).
  Materiais: bronze, prata e ouro em metal escovado; diamante holográfico com facetas (cromado e martelado foram testados e ficaram de fora).
  O número grande é o aproveitamento. Foram testados e recusados: Placar, Figurinha, Ingresso e os escudos A a D.
- **Conquistas:** insígnias de bronze, prata e ouro abaixo da carta, sobre todas as peladas da temporada (o filtro por turma não muda):
  Artilheiro, Garçom, Vencedor, Assíduo (metas por temporada, abaixo),
  Dia inspirado (3/5/8 gols em uma pelada), Rodado, Aproveitamento (50/60/75%, com 20+ jogos), Muralha
  e Dia de paredão (2/3/5 jogos sem levar gol em uma pelada; não precisam ser seguidos). Metas ainda podem ser ajustadas. A cor da carta soma só as **6 melhores**
  conquistas, para goleiro e linha terem as mesmas chances.
- **Insígnias em forma de flâmula, uma imagem por conquista** (cor e ícone próprios; listras e franjas sobem com o nível). Ícones do Phosphor (MIT, aviso em `iconesDasConquistas.ts`).
- **Mais conquistas (06/11):** Rei do Camarote (2/5/15 vezes na seleção), Artilheiro do dia (2/5/12), Imortal (3/6/10 vitórias seguidas em uma pelada), Pé de Anjo (2/4/6 assistências em uma pelada).
- **Lenda:** conquista especial, sem níveis e sem pontos: ter a carta lendária em alguma temporada. Não recomeça em janeiro.
  Flâmula preta e dourada do mesmo tamanho das outras, com raios atrás e o escudo com estrela no centro (07/11: louros com ano, jogador e outros ícones foram testados e recusados).
- **Link depois do "Chegou" (07/11):** a pessoa continua na lista marcada como `naFila`; no link ela vê "Você já está na fila!", e o organizador não a vê mais nos Confirmados.
- **Carta sem sinal (07/11):** encerrar ou apagar uma pelada guarda o pedido no celular (`cartas:pendentes`, por conta) até chegar ao servidor. Sai quando a internet volta ou quando o app abre. Só organizador logado registra na carta.
- **Goleiro fixo na carta (07/11):** no link a pessoa escolhe "Na linha" ou "No gol". No gol, ao tocar em "Chegou" ela entra nos goleiros fixos ligada à conta (`contasDosGoleiros`, só desta pelada). Conta para ela: jogos, vitórias, empates, sequência, gols, passes, cartões e jogos sem levar gol (Muralha e Dia de paredão valem só para goleiro fixo).
  **Seleção da pelada:** no gol, o goleiro fixo que mais venceu (desempate: menos gols sofridos por jogo); ele ganha o "na seleção" (Rei do Camarote).
  **Luva de ouro:** conquista nova, goleiro fixo menos vazado da pelada 2/5/12 vezes (o servidor guarda `luvaDeOuro`).
- **Foto sem fundo na carta (07/11):** a carta mostra a pessoa sem fundo, sem moldura, sumindo na altura do nome (modelo B).
  Foto PNG/WebP já transparente entra como está; as outras passam pelo recorte do MediaPipe (`@mediapipe/tasks-vision` 1.1.1, Apache 2.0,
  modelo selfie_segmenter de 250 KB), no próprio celular. Os arquivos do recorte vêm do jsDelivr e do Google só quando alguém escolhe uma
  foto. Salva em WebP (uns 25 KB). Sem recorte (sem internet ou sem pessoa na foto), fica a foto com fundo, em JPEG, na moldura.
- **Me incluir (07/11):** o organizador logado tem o botão "Me incluir" na lista: entra na linha ou no gol ligado à própria conta (se já tem o nome dele digitado, pergunta "É você?"). Some quando ele já está. Se ele também confirmar pelo próprio link, o "Chegou" só marca, não cria outro jogador.
- **Uma carta por turma (07/11):** no perfil, desliza para o lado entre "Todas as peladas" e uma carta para cada turma (com uma turma só, uma carta). A cor da carta e as insígnias de cada carta usam só as peladas daquela turma; o layout das insígnias é o mesmo. O Filtrar ficou só para a temporada. A Lenda continua valendo para a conta toda.
- **Foto sem piscar (07/11):** a foto e o apelido escolhidos ficam guardados no celular (`carta:dados`), e a carta abre já com eles.
- **Volume da música (07/11):** janela no botão de alto-falante, de 0 a 100%; 100% é o volume de ambiente (18% do áudio), o padrão.
- **Metas do goleiro (07/11):** contam partidas sem levar gol (não a pelada inteira); como o goleiro fixo joga todas, subiram: Muralha 5/20/50 na temporada e Dia de paredão 3/5/8 numa pelada.
- **Música de fundo (07/11):** "Jogo de Bola", feita pelo dono do app no Suno, no plano pago (uso comercial permitido). Arquivo `public/sons/musica-de-fundo.mp3`, volume nivelado. Toca nos menus e na preparação da pelada e do torneio; para no primeiro apito; botão de silenciar no topo.
- **Foi embora e voltou (07/11):** quem sai da lista fica guardado (`foramEmbora`). Ao digitar o nome de novo, o app pergunta "Voltou?": sim, volta como o mesmo jogador (mesmo id e conta, os números se juntam); não, pede o sobrenome. Da turma (mesmo id), volta direto.
- **Ações na lista (07/11):** três pontinhos no jogador (Vai para o gol · Foi embora) e no goleiro fixo (Vai para a linha · Foi embora). "Quem costuma vir" saiu. Machucado continua só dentro da partida.
- **Time do ano (07/11):** foto do jogador quando ele tem conta e foto; sem isso, a silhueta padrão. O goleiro continua sem foto.
- **Pé Trocado (1/3/5 gols contra) tira pontos da carta** (1, 2 ou 3): é a única negativa, e por causa dela a carta pode cair de nível.
- **Por temporada (06/11):** a temporada é o ano. A carta, a cor e as conquistas recomeçam em janeiro, e as temporadas passadas ficam no seletor do perfil, como coleção.
  Metas por temporada: Artilheiro 10/30/80, Garçom 5/15/40, Vencedor 15/60/150, Assíduo 5/20/40, Muralha 3/10/30, Rodado 2/3/4. As demais seguem como acima.
  Na carta, PEL (peladas) entrou no lugar de CRT (cartões).

### 17.5 Foto nas imagens de compartilhamento
- Quem tem conta aparece com a **foto no lugar da camisa**. Quem é só nome continua com a camisa.

### 17.6 Cuidados antes de publicar
- **Foto é dado pessoal:** atualizar a política de privacidade e a segurança dos dados na Play Store; excluir a conta
  apaga a foto.
- **Foto imprópria (feito 07/11):** a foto de outro jogador aparece ao lado do nome na Seleção da pelada e no Time do ano; tocar abre a foto e "Denunciar" (motivos: imprópria/ofensiva, não é a pessoa, outro). Quem denuncia deixa de ver na hora (`fotos:denunciadas` no celular, também nas imagens de compartilhar). A função `denunciarFoto` guarda `denuncias/{conta}_{quem}` (uma por pessoa; o app não lê nem grava) e, na 3ª pessoa diferente, tira foto e apelido do perfil, marca `fotoRemovida` (aviso na carta do dono até escolher outra foto) e apaga as denúncias. Sem revisão manual (não escala).
- **Ajustar a foto (07/11):** depois de escolher, abre "Ajustar a foto" (arrastar, pinça/roda/barra de zoom até 4x; grade em terços, como na câmera); o quadrado escolhido (PNG, até 1024 px) segue para o recorte. Serve para foto de longe e foto com mais gente.
- **Foto sem fundo na imagem da seleção/Time do ano (07/11):** o jogador aparece solto (sem círculo), do mesmo tamanho do círculo (time grande continua cabendo), com a aba dos gols ao lado do ombro. Foto com fundo continua no círculo.
- **Esqueci a senha (07/11):** na janela do e-mail; o Firebase manda o link (em português). A mensagem é a mesma exista ou não a conta.
- **Regras do Firebase:** jogador só mexe na própria conta; estatísticas só vêm das peladas (ele não edita a carta).
- **Custo:** guardar fotos pequenas (Firebase Storage) e olhar o gasto; conta do Google Cloud virou completa em 07/11/2026 (paga só o que usar).

### 17.7 Etapas
1. Perfil: conta do jogador, foto e carta.
2. Link da pelada: entrar com a conta ou digitar o nome (com as sugestões da turma); a conta fica salva na turma.
3. Foto nas imagens de compartilhamento.
4. "Quem vem?": confirmação de presença com vagas e lista de espera.

**Testar quando estiver pronto:** turma nova com a lista vazia (sem sugestões; cada um entra com a
conta ou digita o nome), a mesma pessoa aparecendo duas vezes (entrou com a conta e o organizador digitou o nome) e a ordem da lista quando as pessoas entram pelo link antes de chegar ao campo.

### Turma obrigatória (07/11/2026)
- Toda pelada nova começa em **"Qual pelada é hoje?"** (`src/components/QualPeladaHoje.tsx`, chamado no `PeladaApp` antes dos ajustes), com login.
  Sem turma: criar (nome sugerido pelo dia, "PELADA DE SÁBADO"). Uma turma: vem marcada. Várias: nenhuma marcada, o "Continuar" só
  libera ao tocar numa e mostra o nome ("Continuar · Fut de Sábado"); a que costuma jogar no dia de hoje vem primeiro (`resumoDasTurmas`).
- Os ajustes não mostram mais a turma (o antigo `EscolherTurma` saiu). Criar e remover turma ficam nessa tela (remover pede confirmação).
- Sem login/sem nuvem (modo local), segue sem turma como antes.
- "Remover foto" saiu do menu da foto (topo) e foi para o lápis do Meu perfil, junto de Foto e Apelido.
- **Pelada encerrada não se apaga (07/11/2026):** saiu o "Apagar do histórico". Os números já estão nas cartas e o jogador não perde o que
  conquistou. Remover a turma apaga as peladas dela só do histórico do organizador; as cartas dos jogadores não mudam (o aviso diz isso).
  Remover turma pede para digitar o nome; todo modal de apagar abre com o "Cancelar" selecionado.
- **Cancelar a pelada (07/11/2026):** só até 2 partidas terminadas (antes disso pode ser teste). Com 2, o botão some dos ajustes e fica o
  aviso "Já foram 2 partidas: a pelada não pode mais ser cancelada". O Desfazer continua valendo.

## 18. Concorrência (pesquisa de 07/11/2026)

- **Líder:** Chega+ (500 mil+ downloads, 19,5 mil avaliações). Era grátis e passou a cobrar **R$ 99/mês por grupo** em 2023, tirando até o sorteio do grátis: muitas notas 1 por preço, bugs na hora do jogo (cronômetro pulando, partida que não fecha) e por só funcionar com internet.
- **Outros:** Sorteia Times - Pelada Monstra (50 mil+), FutRua e Joga+ (10 mil+), Partida (5 mil+); Meu Ranking R$ 29,90/mês, FootyPro R$ 19,90/mês ou R$ 149/ano, MontaTime R$ 4,99/mês; Campinho é grátis e ganha com donos de quadra (50+ downloads).
- **Reclamações que mais se repetem:** preço alto ou recurso grátis que virou pago de repente; app que falha na hora do jogo; depender de internet; pagou e não liberou; anúncio mesmo pagando; suporte que não responde; sorteio que não equilibra.
- **O que fizemos com isso (08/11):**
  - Tela de planos em cards (como nas páginas de venda): Pro (destaque na pelada), Ultimate e Torneio avulso (destaque no
    torneio), cada um com o seu botão. No Pro, a pessoa escolhe Anual (R$ 119) ou Mensal (R$ 14,90); no anual, como pagar:
    Cartão (assinatura que renova) ou Pix (os 12 meses avulsos, porque a Google Play só aceita Pix em compra única).
    O Ultimate continua só mensal (decidido em 08/11: sem Ultimate anual e sem chave Mensal/Anual no topo).
    Cada card mostra a conta por jogador com a conta à mostra ("R$ 119 ÷ 12 meses ÷ 15 jogadores"). A vantagem do campo pago agora diz que o
    QR Code vai para o grupo e o dinheiro cai direto para o organizador (não confundir com pagar o app no Pix).
  - Tela do Pro mostra o preço dividido pela turma (acompanha o plano tocado): "Dividido entre os N jogadores de hoje, o Pro sai por R$ 0,67 por mês para cada um no anual" (sem lista aberta, uma pelada de 15). `porJogadorPorMes` em `logic/plano.ts`.
  - Textos da loja (`loja/textos.md`) abrem com: funciona sem internet, sem anúncios, preço justo; e ganharam a carta do jogador e o link de presença.
  - Teste de resistência do cronômetro: celular bloqueado no fim do tempo fazia o tempo passado virar acréscimo, e os acréscimos dados depois já chegavam gastos (sem apito nem "Acabou o tempo"). Agora o relógio para no limite (`pararNoFim`, pelada e torneio). Testado também: app fechado à força no meio do jogo (tempo e gols voltam certos) e gol marcado sem internet.
- **Ficou de fora de propósito:** equilibrar os times por nível. O "Sortear o primeiro jogo" já mistura os dois primeiros times, e dar nota aos amigos gera briga (como as votações do Chega+).
- **Cronômetro na notificação e apito agendado (08/11, só no app de loja; pelada e torneio):** quando o app sai da tela
  (minimizado, tela bloqueada ou fechado) com a partida rolando, aparece a notificação "Partida 3 · faltam" com o tempo
  descendo (quem conta é o Android: `setUsesChronometer` + contagem regressiva) e o placar. O apito do fim fica agendado
  no Android (`AlarmManager`) e toca com a notificação "Acabou o tempo!" (canal com o som `res/raw/apito_fim.wav`, o mesmo
  desenho do apito do app, e vibração). No torneio vale também para o intervalo ("Fim do intervalo") e para o fim de cada tempo.
  Pausado: a notificação mostra "pausada", sem apito. Ao voltar para o app, tudo some (lá dentro já tem relógio e apito).
  Código: `src/utils/cronometroNoCelular.ts` + `android/.../CronometroPlugin.java`, `NotificacaoDaPartida.java`, `ApitoDoFim.java`.
  Permissões: notificações (pedida no primeiro play, Android 13+) e alarme exato (Android 12+; sem ela o apito pode atrasar um pouco).
  O navegador não deixa nada disso: no site continua só o relógio na tela.

## 19. Caixinhas do caixa (10/11/2026)

- **O que é:** dinheiro separado por motivo ("Bola nova", "Coletes", "Churrasco"), dentro do Caixa. Cada caixinha tem nome,
  motivo (aparece no link), valor total (a meta) e a turma. O valor é **dividido por todos os jogadores da turma** (os não
  arquivados), arredondado para cima no centavo, como o campo pago.
- **Pagamento:** o mesmo do campo pago. Link para o grupo (`?pagar=CÓDIGO`, com o nome e o motivo da caixinha), QR e Pix copia e
  cola (o nome da caixinha vai como identificador no extrato), a pessoa toca no nome e em "Já paguei" (fica amarelo) e o
  organizador confirma tocando no nome (verde). Tocar de novo desfaz.
- **Caixa:** cada pagamento confirmado entra sozinho no caixa como uma entrada marcada com a caixinha e o jogador
  ("Bola nova · DANIEL"); desfeito, a entrada sai. "Usar o dinheiro (saída)" lança uma saída da caixinha. Barra da meta:
  "R$ 90 de R$ 150 · 9 de 15 pagaram"; o saldo da caixinha aparece quando houve saída.
- **Encerrar caixinha:** some da lista; o que entrou continua no caixa.
- **Quem participa (20/11/2026):** a caixinha não pega mais a turma inteira (que tinha nomes repetidos das peladas em que a
  pessoa entrou só com o nome: uma caixinha saiu com 62). Já vem marcado **quem joga com a conta** (uma vez por conta); em
  "+ Adicionar mais gente" o organizador digita o nome de quem não tem conta (de propósito não sugere os nomes da turma sem
  conta, que vinham repetidos: a ideia é todo mundo baixar o app) ou devolve quem tem conta e ele tirou. Na caixinha aberta, "Mudar quem participa" refaz o valor por pessoa; quem já pagou ou avisou não sai
  (e continua com o valor que pagou). `participantesDaTurma` em `logic/caixinha.ts`.
- **Código:** `logic/caixinha.ts` (contas e testes), `store/caixinhas.ts`, `telas/Caixinhas.tsx`; nuvem em
  `usuarios/{uid}/caixinhas` e a cobrança em `cobrancas/{código}` (campos novos `titulo` e `descricao`). Excluir a conta apaga as caixinhas.
- **Campo pago (10/11):** com o campo pago ligado, a pelada só encerra depois de lançar no caixa ("Lance o campo no caixa ·
  Feche a conta do campo antes de encerrar a pelada", com o que entrou, o campo e o resultado, e o botão "Lançar no caixa e encerrar").

### Lista: link e sugestões (10/11/2026)
- **Voltar para os confirmados:** quem entrou pelo link e foi posto na fila por engano tem, nos três pontinhos, "↩ Voltar para os
  confirmados" (só antes da primeira partida). Sai da fila sem virar "foi embora" e volta aos Confirmados; no link, volta para
  "Você está na lista!". `estado.vieramDoLink` guarda jogador → quem confirmou; a regra deixa o organizador mudar `naFila` para os dois lados.
- **Sugestão com a conta:** a turma passa a guardar a conta de quem jogou ligado a ela (`JogadorDaTurma.conta`). Escolhida a
  sugestão, o jogador entra ligado à conta e os números vão para a carta. Vale a partir da próxima pelada em que ele jogar com a conta.
- **Foto na sugestão:** quem tem conta e foto aparece com a foto (sem fundo) no chip da sugestão.
- **iPhone ("Link não encontrado"):** as páginas de quem abre um link (lista, pagar, acompanhar) não usam mais o cache no
  armazenamento do navegador (`memoryLocalCache`), que falha no Safari em aba privada e nos navegadores de dentro do WhatsApp/Instagram.
  Erro de leitura não aparece mais como "Link não encontrado": tenta de novo sozinho e, se falhar, mostra "Não deu para abrir" com
  "Tentar de novo" e o código do erro.

### Uniforme do time no torneio (10/11/2026)
- No cadastro do time ("Uniforme"): a cor do time + um de 15 modelos (lisa, listras horizontais, listras verticais simétricas,
  faixa horizontal, faixa diagonal, diagonal invertida, meio a meio, faixa vertical, mangas, faixa em V, metade em cima, xadrez,
  duas faixas, ombros, duas faixas verticais) + a segunda cor. As duas cores são livres (podem repetir entre os times).
- Editor (11/11/2026): camisa grande com ‹ › (ou arrastar), o desenho do modelo desliza para fora enquanto o novo entra;
  botões "Cor principal" e "Cor secundária" pintados com a cor escolhida, que abrem a paleta logo abaixo.
- A camisa com o modelo aparece em todo o torneio: times, jogos, placar, escalações, tabela e fim de jogo (`Camisa` com `uniforme`).
  Os coletes da pelada continuam lisos.

### Bateria fraca: passar o controle (10/11/2026)
- Durante a pelada, com a bateria em 15% ou menos e fora da tomada: faixa vermelha logo abaixo da barra azul do título, em
  maiúsculas, com o texto correndo ("Bateria fraca: passe o controle da pelada para alguém antes que seja tarde!!! · Clique no
  ícone [desenho do botão de compartilhar]"), e o botão de compartilhar do topo piscando.
  A faixa não é clicável (decidido em 10/11): o toque é no botão de cima. Sem janela de aviso. Some ao carregar ou passar de 15%.
  `utils/bateria.ts`: no app, `Device.getBatteryInfo` (Android e iPhone); no navegador, só o Chrome informa a bateria.
- Fotos do perfil: dicas novas ("Selecione uma foto em que: você esteja sozinho; o fundo seja simples, como uma parede
  branca; a iluminação seja boa") e, ao tocar em "Usar foto", o botão trava e abre "Preparando sua foto" até a foto aparecer.

## 20. Telão do torneio (protótipo, 14/11/2026)
- **O que é:** a tela de **um campo** para TV, projetor ou tablet na parede. Só mostra, ninguém mexe. **Cada campo tem o seu telão.**
  Só no torneio (a pelada não tem). **Sem som** (atrapalha o jogo); depois, talvez uma musiquinha nas pausas.
- **Jogo rolando no campo:** placar enorme, cronômetro, acréscimo, fase/tempo, gols (autor e minuto) e cartões de cada lado.
  Gol abre a vinheta **"GOOOL!"** com o time, o autor e o placar (6 s).
- **Campo parado:** alterna a cada 12 s entre o próximo jogo do campo, a classificação (até 4 grupos por quadro) e a artilharia.
- **Pênaltis:** placar dos pênaltis enorme, o do jogo pequeno em cima, as bolinhas de cada lado (verde = gol,
  vermelha = perdeu, vazia = falta bater), "Vez do time" na cor dele; cada cobrança abre "GOL!" (verde) ou "PERDEU!" (vermelho)
  com o batedor por 3 s; no fim, "Time venceu nos pênaltis!" com confete.
  A disputa agora fica **gravada no jogo em andamento** (`PartidaTorneio.penaltis`, `penaltisNaPartida`): vai para a nuvem
  com o jogo e, se o celular do mesário fechar no meio, ele volta direto na disputa.
- **Gol:** vinheta "GOOOL!" com o autor e a **assistência**, o **desenho do uniforme** em tela cheia (no mesmo sentido da camisa)
  e **confete** nas cores do time. Camisa preta: usa a segunda cor do uniforme.
- **Torneio acabou:** o campeão. Sem barra do topo nem rodapé: só o painel (o campo vai na linha da fase).
- **Como liga (pareamento, 14/11):** a TV abre **dois-ou-dez.web.app/telao** (sem login: entra anônima) e mostra um
  código de 6 letras/números (sem 0/O, 1/I/L). O organizador, no torneio compartilhado, vai em **Ajustes → Telão**,
  escolhe o **campo** e digita o código. A TV vira o telão daquele campo, ao vivo; desligou e ligou, volta no mesmo campo.
  Para trocar de campo, o organizador liga de novo com o mesmo código.
  - Nuvem: `telas/{uid da TV}` = `{ codigo, criadaEm }`; o pareamento grava `torneio, campo, nomeDoTorneio, pareadaEm`.
    Regras: só a TV cria/renova a própria tela; só a **organizadora daquele torneio** pareia (acha a tela pelo código,
    uma por vez); a TV pareada **só lê** o torneio, os jogos em andamento e os resultados (`telaDoTorneio()`), nunca grava.
  - Só funciona com **torneio compartilhado**: o placar sai do celular do mesário para a nuvem e da nuvem para a TV.
  - Teste local sem nuvem: `?telao=local&campo=N` (só no desenvolvimento, lê o torneio deste navegador).
- **Corrigido junto (14/11):** compartilhar um torneio que **já tinha jogos em andamento** falhava (a regra dos jogos lia o
  torneio que ainda não existia no mesmo envio) e o app apagava a cópia do celular. A regra agora usa `getAfter`.
- **Depois:** quadro da chave do mata-mata; musiquinha nas pausas; QR code na TV; Chromecast.

## 21. Vários torneios no mesmo celular (14/11/2026)
- Antes: um torneio por vez (com um em andamento, a tela inicial só oferecia "Continuar").
- Agora: o aberto continua nos lugares de sempre (`torneio:v1` local, `torneio:ativo` compartilhado); os outros ficam em
  `torneio:guardados` (local inteiro; compartilhado só o código, ele segue na nuvem). Funções em `store/torneio.ts`:
  `listaDeTorneios`, `guardarTorneioAberto`, `abrirTorneio`.
- **Pré-tela "Torneios"** (`telas/torneio/EscolherTorneio.tsx`, modo `torneios`): lista (o aberto por último em cima) e
  "Novo torneio". A tela inicial abre a pré-tela quando já existe torneio no celular; sem nenhum, vai direto para criar.
- Tela de entrada (Login): em tela deitada (≥ 700 px) o goleiro fica no alto à direita e o jogador embaixo à esquerda
  (`.silhueta-goleiro`, `.silhueta-chute`); antes os dois cresciam pela largura e se cruzavam no meio.

## 22. Inscrição dos times pelo link (15/11/2026)
Primeira parte da conta do jogador no torneio: como no link da pelada (seção 17.2), ninguém precisa do app, mas quem
entra com a conta já fica ligado a ela.
- **Dois links.** O organizador manda o **link do torneio** (`?inscricao=CÓDIGO`) para os capitães (aba Times, painel
  "Inscrição pelo link"; só em torneio compartilhado e antes do sorteio). O capitão **entra com a conta**, escolhe o nome e a
  cor (as cores já usadas ficam apagadas) e manda o **link do time** (`&time=ID`) para os jogadores. Assim ninguém cai no
  time errado.
- **Jogador:** com a conta (apelido) ou **só o nome**; "Na linha" ou "No gol" (pode ter vários goleiros) e o número da camisa,
  opcional (número repetido no time não entra). Pode sair do time enquanto as inscrições estão abertas. No navegador do
  Android aparece "Baixe o app" (dá para fechar).
- **Capitão:** vê os jogadores, tira quem entrou por engano e pode tirar o time do torneio. Leva a **braçadeira**
  (`components/Bracadeira.tsx`: "C" pequeno em faixa amarelo-clara, suave) ao lado do nome, no link e na aba Times
  (`TimeTorneio.capitao` = o `inscrito` dele).
- **Organizador:** o celular dele junta as inscrições nos times do torneio (`logic/torneio/inscricao.ts`,
  `juntarInscricoes`; só ele grava o torneio). Time do link tem a etiqueta "pelo link"; o nome e a cor seguem os do
  capitão. Ao editar, o nome e a cor vão para o link, e quem ele tira sai do link. Ele ainda fecha cada time antes do
  sorteio (como os digitados). Torneio grátis: passou do limite de times, os últimos inscritos ficam de fora.
- **Fecha no sorteio** (`aberta: false`; reabre se o sorteio for desfeito).
- **Nuvem:** `inscricoes/{código}` (organizador, nome do torneio, aberta, limite) → `times/{id}` (capitão, nome, cor) →
  `jogadores/{conta ou celular}`. Regras: capitão precisa de conta; cada jogador grava só o próprio registro; tira o
  jogador ele mesmo, o capitão ou o organizador; com as inscrições fechadas ninguém entra. Testes em
  `testes-regras/isolamento.mjs`.
- **Depois (segunda parte):** a conta do jogador no torneio (o que ele vê do torneio, números na carta).

### 22.1 Vários goleiros e posição livre (15/11/2026)
- **Um goleiro marcado, o titular; reserva é reserva.** Não existe "goleiro reserva": quem vai para o gol vira o
  goleiro. Nas listas (editor, Times, escalação): o goleiro, os titulares da linha e, **no fim, os reservas**. No editor o
  goleiro fica na mesma lista dos outros; a luva ao lado do "+" adiciona o goleiro (só quando o time não tem), e os 3
  pontinhos têm "Passar para o gol" (troca: quem estava no gol vai para a linha no lugar dele) / "Passar para a linha".
  Outros marcados como goleiro (pelo link, por exemplo) viram reservas comuns ao abrir o editor. O número da camisa de
  todos só aparece em "Colocar números nas camisas".
- **"Goleiro" é só a posição de costume.** Nada trava: na escalação antes do jogo, a luva põe **qualquer jogador** no gol
  (quem estava no gol fica no lugar dele: no banco ou na linha); no jogo, "Ir para o gol" e a substituição já trocam.
- **Banco** = quem não está no gol nem na linha. A janela da escalação abre quando o time tem reserva ou mais de um
  marcado como goleiro; nela, quem fica no banco desce para o fim. Sugestão: quem começou no gol no último jogo do time (`ResultadoJogo.noGol`);
  senão o primeiro goleiro; titular suspenso, entra o próximo marcado como goleiro (se houver).
- **Sorteio:** pelo menos um goleiro e `linha + 1` jogadores no time (um goleiro reserva pode completar a linha).
- No link do time, vários jogadores podem marcar "No gol".
- **Luva padrão do app** (desenho em `utils/luva.ts`, componente `components/LuvaDoGoleiro.tsx`): luva inclinada, pintada
  com a cor do time (o velcro na segunda cor do uniforme; palma cinza em luva clara); na pelada, amarela. Substitui o
  emoji 🧤 e a etiqueta "Goleiro" em todo lugar: listas de times, link, editor, escalação, partida do torneio (quem fez
  o gol, "Ir para o gol"), "quem fez" e passe da pelada, goleiros fixos (Ajustes e Fila), escalação da pelada
  ("⇄ Trocar" com a luva), confirmados do link, histórico, seleção e a imagem da tabela. Na pelada a luva fica na cor
  do colete do lado do gol (em campo, no "quem fez" e na Fila); fora do gol, amarela.
- **Goleiro fixo na escalação da pelada (15/11/2026):** sem a caixinha de seleção. A linha do goleiro é como a dos
  jogadores (luva, nome, ⋮); tocar abre "Goleiro do Time N": quem está no gol (só informação), "Trocar com o X" (um
  botão por goleiro fixo esperando, com 3 ou mais), "⇄ Roubar o goleiro do Azul" (troca com o do outro gol; embaixo,
  quem vem e quem vai), "Sem goleiro" e "Cancelar" (sem X, como as outras janelas).

### 22.2 Carta do torneio (15/11/2026)
Decidido: a carta do torneio fica **separada** da pelada; quem foi digitado pelo organizador poderá dizer "esse sou eu"
(a fazer); as conquistas do torneio **contam na cor da carta**.
- **Quem entra:** só quem joga com a conta (entrou pelo link do time com login).
- **Quando grava:** o celular do organizador manda o resumo (`logic/torneio/carta.ts`, `resumoDoTorneioParaAsCartas`)
  na hora em que os números mudam (`store/torneioNaCarta.ts`); o último jogo leva à tela do campeão, então não espera.
  Sem internet, manda de novo ao abrir o torneio (guarda o que já mandou no celular).
- **Servidor** (`registrarTorneioNaCarta`): só o organizador daquele torneio; confere os números e grava
  `cartas/{conta}/torneios/{código}` (regravar refaz, não soma). Quem saiu do resumo sai da carta (lista em
  `torneios/{código}/privado/carta`, só o servidor lê). Regras: o dono só lê; ninguém grava.
- **Números:** jogos, vitórias, empates (pênaltis contam como empate), gols, assistências, cartões, jogos sem levar gol
  (quem começou no gol) e gols contra. No fim do torneio: campeão, vice (perdeu a final / 2º nos pontos corridos),
  artilheiro, garçom e luva de ouro (empate no 1º vale para todos), para quem jogou ao menos um jogo.
- **Tela:** dois perfis separados, sem abas: na tela inicial, o "Meu perfil" do grupo Pelada abre só a carta da pelada
  e o do grupo Torneio só a do torneio (o subtítulo diz qual; o app lembra qual estava aberto). O do torneio é dividido
  por torneio: uma carta por torneio do ano, deslizando como as turmas da pelada (sem a carta de todos), cada uma com
  a cor e as conquistas daquele torneio. Carta do torneio com "TOR" (torneios) no lugar de "PEL", conquistas Campeão, Vice, Artilheiro do
  torneio, Garçom do torneio, Luva de ouro do torneio e Competidor.
- **Cor da carta:** a carta de todas as peladas conta também as conquistas do torneio (as 6 melhores). A de cada
  torneio vem do desempenho nele (`nivelDoTorneio`; num torneio só não dá para juntar pontos): campeão = ouro, campeão
  com um prêmio (artilheiro, garçom ou luva de ouro) = diamante, com dois ou mais = lendária; sem o título, vice ou
  algum prêmio = prata; só jogou = bronze.
- **Número da carta (15/11/2026):** no lugar do aproveitamento, a carta mostra a **nota** ("GERAL"), de 0 a 99 (nunca
  100): na pelada, os pontos das conquistas em porcentagem do máximo (pontos ÷ 18 × 99, `notaDaCarta`); no torneio, o
  número de cada cor, na mesma faixa da pelada (bronze 20, prata 50, ouro 75, diamante 92; `notaDoTorneio`). A cor do
  torneio vem dos pontos dele (`pontosDoTorneio`: campeão 2 ou vice 1, mais 1 por prêmio; 0 bronze, 1 prata, 2 ouro,
  3 diamante, 4+ lendária). A **lendária** mostra a coroa e "LENDÁRIA" no lugar do número (na tela e na imagem).
- **Melhor jogador:** título que o organizador dá no fim do torneio (aba Tabela, depois do campeão: "Escolher o
  melhor jogador", trocar ou tirar). Fica em `Torneio.melhorJogador`, aparece para todos na Tabela e vira a conquista
  "Melhor jogador" (1/2/4) e um prêmio na carta do torneio.

### 22.3 Torneios em que joga (pré-tela "Torneios", 15/11/2026)
- Quem entra num time pelo link **com a conta** ganha a participação no perfil (`usuarios/{uid}/participacoes/{link}`:
  torneio, time, cor); sair do time apaga. O link de inscrição guarda o código do torneio (`inscricoes/{código}.torneio`).
- **Pré-tela "Torneios":** **Jogando** (os torneios em que joga, com a camisa do time; tocar abre **só para
  acompanhar**) e **Organizando** (os do celular), com **"Novo torneio"** sempre: dá para organizar jogando.
- **Só acompanhar** (`Ativo.jogador`, `hook.soAcompanha`): vê jogos, tabela e artilharia ao vivo; não pega campo nem
  convida mesários: não tem a aba Ajustes (sai pelo "Voltar ao início" da foto). Mesário continua sendo quem o
  organizador chama pelo convite.
- Tela inicial: com torneios em que joga, o grupo Torneio mostra "Torneios · Jogando N · ou crie o seu" e abre a pré-tela.

### 22.4 "Esse sou eu" (15/11/2026)
- Quem tem conta e foi digitado pelo organizador (só o nome) **toca no próprio nome** na lista da aba Times (os
  jogadores sem conta viram botão para quem ainda não é ninguém no torneio) e só confirma: "Você é o JOÃO? · Sou eu".
  Um aviso no topo explica ("toque no seu nome na lista"); na aba Jogos, o aviso tem "Ver os times". O pedido
  fica em `torneios/{código}/pedidos/{conta}` (cada um só no próprio; o organizador lê e tira). Dá para cancelar.
- No link do time, quem está logado tem o atalho **"O organizador já me colocou pelo nome"**, que abre o torneio para
  acompanhar (em vez de entrar de novo no time).
- **Vale na hora, sem o organizador confirmar** (decidido em 15/11: os campeonatos conferem documento no local; o app
  só faz a gestão). Quem grava é o celular do organizador, sozinho, em qualquer aba (`useEsseSouEuAutomatico`; leva
  um instante): liga o jogador à conta (`ligarContaAoJogador`: não troca quem já tem conta, nem liga a mesma conta duas
  vezes) e apaga o pedido. Ligado, o torneio entra no "Jogando" da pessoa e
  os números vão para a carta dela.
- Sem tela para o organizador nem "desfazer" (decidido em 15/11): a pessoa tocou no nome, leu e confirmou. No torneio
  não há dois jogadores com o mesmo nome (o editor pede sobrenome ou apelido), então o nome já escolhido não é
  tocável; se dois pedirem o mesmo ao mesmo tempo, vale o primeiro, e o pedido do outro some (ele escolhe de novo).
- Legenda das conquistas: a do torneio explica a regra própria (campeão 2, vice 1, cada prêmio 1; o Geral de cada cor);
  a da pelada explica o Geral (porcentagem dos pontos, 18 = 99).
- **Chave na aba Tabela (15/11/2026):** saiu o quadro pequeno "Mata-mata" (colunas rolando de lado); no lugar, o botão
  "Ver chave do mata-mata", que abre a mesma chave completa da aba Jogos (`ChaveCompleta`).

### 22.5 Resumo do campeão para compartilhar (15/11/2026)
- Com o torneio acabado, o botão **"Compartilhar o resumo"** fica junto do campeão (abas Jogos e Tabela, para todos).
- A imagem (`imagemDoCampeao`, 1080×1920, no estilo da seleção da pelada): o **time campeão** no campo (quem jogou,
  com os gols e a foto de quem tem conta), o goleiro dele no gol e, embaixo, os prêmios individuais, que podem ser de
  **qualquer time** (com o nome do time): Artilheiro, Goleiro menos vazado, Troféu Garçom (se teve assistência) e
  Melhor jogador (a coroa; se o organizador escolheu). Rodapé: jogos e gols do torneio. Dados em
  `resumoDoCampeao` (`logic/torneio/carta.ts`).

## 23. Bolão do torneio (20/11/2026)
- **O que é:** palpites nos jogos do torneio, **sem dinheiro**: só pontos e um ranking. Prêmio, se houver, é do organizador
  (aviso no ranking: "Brincadeira sem valor. Prêmios, se houver, são do organizador. Apple e Google não patrocinam.").
  Nunca usar "aposta" nem "bet" no app (lojas e classificação etária).
- **Quem palpita:** só quem tem conta. Entra pelo link do bolão (`?bolao=CÓDIGO`, botão "Link do bolão" nos Ajustes do
  torneio compartilhado) ou colando o link/código em Início → Torneio → **Bolão**. Grátis; sempre ligado em todo torneio
  compartilhado. "Meus bolões" junta todos os torneios em que a pessoa palpita (encerrados à parte).
- **Telas:** abas Jogos | Torneio | Ranking. Jogos: os ao vivo em destaque (placar, tempo, o meu palpite e os pontos até
  agora) e as rodadas com o selo de cada jogo (Palpitar, ✓ 2-1, ao vivo, 🎯 +11). O palpite de um jogo tem a cara da
  partida: placar preto, "Gol VIL/REA" (quem faz, ou "sem escolher jogador"), o resumo e as escalações; tocar no jogador
  abre a ficha (gols, média, assistências e cartões no torneio) com ⚽ Faz gol · Amarelo · Vermelho. O placar é a soma
  dos gols. Salvou, volta para os jogos. Depois que o jogo começa: palpite travado, comparado com o jogo (ao vivo ou final),
  e "O que a galera palpitou" (% por jogador; só depois de começar, para ninguém ir na onda dos outros).
- **Pontos:** placar exato +3, só o vencedor/empate +1 (no apito final); cada gol de jogador acertado +2 (palpitou 2 e ele
  fez 1: +2); cartão em quem levou +2, vermelho palpitado em quem foi expulso +4 (gols e cartões contam na hora). Até 2
  cartões por jogo. Torneio (fecha no 1º jogo): campeão 10, vice 5, artilheiro 8, garçom 5 (com assistências), mais cartões 5;
  empatados no topo valem todos. **Desempate do ranking (20/11):** pontos → placares cravados → acertou o campeão → gols de
  jogador acertados → vencedores acertados; empatou em tudo, divide a posição (2º e 2º; o próximo é o 4º).
- **Nuvem e regras:** `torneios/{c}/bolao/{conta}` (quem entrou), `torneios/{c}/palpites/{jogo}/de/{conta}` (fecha quando
  existe `partidas/{jogo}` ou `resultados/{jogo}`; os dos outros só depois), `torneios/{c}/palpitesDoTorneio/{conta}` (fecha
  com `torneios/{c}/sistema/bolao`, que a função `fecharBolaoNoInicio`/`fecharBolaoNoResultado` cria no 1º jogo) e
  `usuarios/{conta}/boloes` (Meus bolões). Excluir a conta apaga os palpites; apagar o torneio apaga o bolão.
- **Código do bolão personalizado:** nos Ajustes do torneio compartilhado, o organizador escolhe um código (4 a 12 letras e
  números, sem acento: "Copa Vila" → COPAVILA). Fica em `codigosDoBolao/{CÓDIGO}` (o id é o código: único; só o organizador do
  torneio cria; não pode ser o código de outro torneio). Vale no link (`?bolao=COPAVILA`) e para digitar; o código de 6 do
  torneio continua valendo. Apagar o torneio ou a conta apaga o código.
- **Código:** `logic/torneio/bolao.ts` (pontos e ranking, testes), `store/bolao.ts`, `telas/bolao/`, regras em
  `testes-regras/bolao.mjs`.

- **Torneio apagado:** o bolão que não terminou sai de "Meus bolões" de cada participante (o app dele confere na nuvem
  que o torneio não existe mais; erro de internet não tira). O bolão encerrado fica (guarda a colocação final).

## 24. Histórico de torneios (21/11/2026)

- **O quê:** como o histórico da pelada. No Início (parte do Torneio), "Histórico": os torneios encerrados em que a
  pessoa organizou, jogou com a conta ou entrou no bolão. Fica na conta de cada um: continua mesmo se o organizador
  apagar o torneio.
- **Lista:** "Seus números" (torneios, títulos, gols, melhor posição no bolão), filtros Todos / Joguei / Organizei e os
  torneios por ano (camisa e nome do campeão, o papel da pessoa, gols, bolão e a etiqueta Campeão / 2º / 3º lugar).
- **Torneio aberto:** placa do campeão com o placar da final; abas Resumo (pódio, destaques: melhor do torneio,
  artilheiro, garçom, goleiro menos vazado, mais cartões; top 3 do bolão; compartilhar), Jogos (por fase) e Eu (time,
  camisa, jogos, gols, assistências, cartões e o bolão: pontos, cravados, acertou o campeão). Cartões com o mesmo
  desenho da partida.
- **Como chega:** quando o torneio tem campeão, o celular do organizador monta o resumo (`torneioParaOHistorico`, com o
  ranking final do bolão) e manda. Compartilhado: a função `registrarTorneioNoHistorico` confere (só o organizador,
  campos e tamanhos) e grava em `usuarios/{conta}/torneiosEncerrados/{código}` de cada participante (organizador, quem
  tem conta nos times, quem entrou no bolão); resultado corrigido depois manda de novo e regrava. Só deste celular: vai
  direto para a conta do organizador. Custo: 1 documento pequeno por pessoa por torneio (1 leitura ao abrir a lista).
- **Código:** `logic/torneio/historico.ts` (testes), `store/historicoDeTorneios.ts`, `telas/torneio/HistoricoDeTorneios.tsx`,
  `functions/historico.js` (testes).

## 25. Mudar de lugar na fila (21/11/2026)

- Nos três pontinhos de quem está na fila: **"Mudar de lugar na fila"**. Abre a fila numerada; o organizador toca no lugar
  certo e o jogador entra ali. Quem estava naquele lugar e depois **desce uma posição** (não troca com ninguém).
- Serve antes de apitar (lista de chegada) e no meio da pelada (só a fila; quem está em campo não muda).
- A marca "↑ T…" fica só em quem ficou mais para frente; quem desceu não ganha marca.

## 26. Time 1 de volta e "Me incluir" nos Confirmados (versão 1.0.25, 28/11/2026)

- **Número do time não pula:** um bloco da fila que sumiu sem nunca ter jogado (alguém entrou e saiu antes de apitar,
  "Chegou" por engano e "Voltar para os confirmados") devolve o número. A pelada volta a começar no **Time 1 x Time 2**.
  Número de time que já jogou não é reaproveitado. Peladas antigas do histórico ficam como estavam.
- **"Me incluir" antes de apitar:** o organizador entra nos **Confirmados do link** (todo mundo vê o nome e o total),
  e não direto na fila. Na chegada, "Chegou" como qualquer um. Depois de começar, continua entrando direto na fila.

## 27. Código Android otimizado (versão 1.0.26 só no Android, 29/11/2026)
- **R8 ligado na versão de loja:** a Play Store avisou que a otimização do código estava em 4% (mínimo 25%, prazo fev/2027).
  Agora o código é encolhido e ofuscado (cerca de 53% das classes) e os recursos sem uso saem do pacote (11,9 MB → 10,3 MB).
- O mapa de desofuscação vai dentro do pacote: os relatórios de erro no Play Console continuam legíveis.
- Os plugins (cronômetro, login do Firebase, RevenueCat, compartilhar) mantêm os nomes, porque o Capacitor os acha pelo nome.
- Primeiro no teste fechado: conferir login com Google, cronômetro com apito, compartilhar e compras antes da produção.

## 28. Menos links: a pelada aparece para a turma (29/11/2026)

**Por quê:** o organizador mandava até 3 links por pelada no grupo (lista, pagar e acompanhar), e mais um para passar o controle. O link continua sendo a porta para quem não tem o app, mas quem tem conta não deveria precisar dele.

**Decisões (29/11):**
- Os links continuam para quem não tem o app ou a conta, porque a pelada se organiza no WhatsApp.
- Pela ordem:
  1. A pelada aparece sozinha para quem é da turma.
  2. Um link só por pelada (lista + ao vivo + pagar).
  3. Passar o controle escolhendo a pessoa, sem link.
- Os links antigos (`?ver=`, `?pagar=`) não precisam continuar funcionando, porque ainda eram de teste.
- O torneio fica para depois: lá os links fazem mais sentido.

### 28.1 Pelada em andamento para a turma
- **Começou a pelada** (com turma e conta): ela vai para a nuvem sozinha, em `peladas/{código}`, a mesma da seção 16, sem tocar em Compartilhar.
- **O dono grava quem vê:** `turma`, `nomeDaTurma` e `contas`.
  - `contas` junta os jogadores da turma ligados a uma conta (sem os arquivados), quem está na pelada com a conta e quem confirmou pelo link com a conta.
  - O dono não entra em `contas`.
- **As regras:**
  - `list` só com `where('contas', 'array-contains', <a própria conta>)` e só com conta (anônimo não). Ninguém descobre a pelada dos outros.
  - Só o dono muda `turma`, `nomeDaTurma` e `contas` (até 300). Quem está no controle não mexe nelas.
- **A busca:** só o filtro das contas, sem índice novo. O app tira as encerradas, as da própria conta e as paradas há 12 horas.
- **A pelada acabou** (encerrar ou cancelar): o dono zera as `contas` e a pelada sai da lista.
- **Na tela:**
  - A parte Pelada mostra "Peladas em andamento" acima de "Qual pelada é hoje?", com o placar e o botão "Assistir".
  - "Assistir" abre a pelada só para ver, com "← Voltar".
  - A "Pelada do dia" no início avisa: "● PELADA DE DOMINGO ao vivo · assista ou comece a sua".
- **Testes:**
  - `peladaDaTurma.test.ts` (quem vê, quais estão rolando);
  - `testes-regras/isolamento.mjs` (listar só pelas próprias contas);
  - e2e no emulador com dois navegadores, com as contas `turma-*` de `testes-e2e/contas-do-emulador.json`.

### 28.2 Um link só por pelada
- **Um código só por pelada:** a lista (`listas/`), o ao vivo (`peladas/`) e a cobrança (`cobrancas/`) usam o mesmo código.
  - Quem cria primeiro escolhe o código, e as outras partes reaproveitam: `codigoDaPelada(app)` em `src/store/linkDaPelada.ts`.
- **O link é `?pelada=CÓDIGO`**, aberto sem login. A tela tem as abas **Presença · ● Ao vivo · Pagar**.
  - Cada aba só aparece quando aquela parte existe na nuvem.
  - O nome é "Presença", não "Lista", porque dentro do ao vivo a aba de baixo "Lista" é a fila do jogo.
- **Aba que abre primeiro:** o ao vivo, se o jogo já começou ou acabou. Senão, a Presença. Senão, o que tiver.
- **O link é o mesmo em todo lugar:** o "Link de presença" (Lista), o "Enviar o link" do campo pago e o "Acompanhar" do compartilhar.
- **`?ver=` e `?lista=` abrem a mesma tela**, porque o app 1.0.26 da loja ainda cria esses links. O app novo só cria `?pelada=`. O `?pagar=` da pelada também continua (é o mesmo código), e o da caixinha não muda.
- **Teste e2e no emulador:**
  - o organizador compartilha a presença e o link já tem o código do ao vivo;
  - quem abre sem conta vê as abas Presença e Ao vivo, e depois Pagar, quando a cobrança existe;
  - com o jogo rolando, o link abre direto no ao vivo.

### 28.3 Passar o controle escolhendo a pessoa
- **No organizador:** Compartilhar → "Passar o controle" mostra a **lista de pessoas com conta** ligadas à pelada, com os mesmos critérios de quem vê (28.1). Quem está hoje vem primeiro ("na pelada"), depois quem é só "da turma".
  - Ao tocar numa pessoa, o app confirma e avisa: "no app, é só tocar em Pelada do dia e em Marcar".
  - O controle passa na hora: `controlador` e `nomeDoControlador`.
- **A regra:** o dono pode pôr no controle só alguém que está nas `contas` da pelada. Antes de passar, o app regrava as contas para não falhar por atraso.
- **Quem recebe** vê "Você está no controle" na Pelada do dia e no painel, com o botão "Marcar". Ele marca com "← Voltar" e não perde o controle ao sair.
- **O dono retoma** como antes. O celular de quem estava marcando volta a só acompanhar sozinho.
- **O QR code e o link de controle** ficaram só como reserva: "Não está na lista? Mostrar o QR code".
- **Corrigido de passagem:** o texto explicativo do compartilhar estava branco no fundo branco.
- **Teste e2e no emulador:**
  - o dono passa para o jogador da turma;
  - o jogador vê "Marcar" e marca um gol;
  - o dono vê o gol e retoma;
  - o celular do jogador volta a só acompanhar.

### 28.4 Dia e hora da turma e a lista do dia pelo app (29/11)
- **Por quê:** quem é da turma via a pelada só depois que o organizador começava no app, e precisava do link para entrar na lista.
- **Dia e hora são da turma** ("toda segunda, 20h"):
  - Pode ter **mais de um dia** com a mesma hora (segunda e quinta), para não separar ranking e histórico.
  - Escolhidos ao criar a turma. As turmas antigas pedem uma vez, em "Qual pelada é hoje?", que também tem "Mudar o dia ou a hora".
- **`agendas/{turma}`:** `{ dono, nomeDoDono, nomeDaTurma, dias, hora, contas }`.
  - O dono grava ao salvar o horário e a cada pelada registrada na turma.
  - `contas` são os jogadores da turma ligados a uma conta.
  - Quem está em `contas` lê e lista só pelas próprias contas. Anônimo não.
- **A lista do dia tem código fixo:** `turma-aaaammdd`.
  - Quem é da turma pode criar essa lista em nome do dono (a regra confere a agenda) e entrar nela.
  - Quando o organizador toca em "Montar lista" no dia, a pelada usa esse mesmo código, e os confirmados já estão lá.
  - O ao vivo e o link do grupo também usam esse código.
- **A presença abre só no dia.** Na parte Pelada e no início aparece **"Peladas de hoje"**:
  - antes do apito: "Hoje · 20h · 8 confirmados", com "Vou jogar" ou "Ver lista" (✓ você vai);
  - depois do apito: "● Ao vivo", com Assistir, ou Marcar para quem recebeu o controle;
  - encerrada: some.
  - Tocar abre o link da pelada dentro do app (Presença, Ao vivo, Pagar) com "← Voltar".
  - Turma sem dia e hora continua como em 28.1: aparece só depois que o organizador começa.
- **Cancelou e começou de novo no mesmo dia:** a dona apaga a pelada encerrada daquele código e cria de novo.
- **Testes:**
  - `agenda.test.ts`;
  - regras em `testes-regras/isolamento.mjs` (agenda e lista do dia);
  - e2e no emulador.
- **Próximas peladas** (29/11): abaixo de "Peladas de hoje" aparece **a próxima pelada de cada turma**, uma linha por turma, depois de hoje e em até 7 dias, da mais perto para a mais longe ("PELADA DA FIRMA · Ter, 01/12 · 19h").
  - Antes mostrava a semana inteira, e quem joga em várias turmas via uma lista longa.
  - A turma que joga hoje e só uma vez por semana aparece com a data da semana seguinte.
  - É só informação, sem botão: a lista abre no dia.
  - No início, sem pelada hoje, a "Pelada do dia" mostra "Próxima: PELADA X · Qui, 03/12 · 20h".

### 28.5 Editar a turma: nome, dias e hora (29/11)
- **"Editar"** abre uma janela com nome, dias e hora, e um **Salvar** que só salva, sem começar pelada.
  - Fica só em "Peladas que organizo" (28.6), fora da pelada. O quadro "Turma" que existia nos Ajustes saiu em 29/11: no meio do jogo, mudar a turma não ajuda e abre espaço para mexer sem querer.
  - Substituiu o "Mudar o dia ou a hora", que só salvava ao começar uma pelada.
- **O id da turma nunca muda.** O histórico (`usuarios/{dono}/peladas`, campo `turma`), o ranking, o caixa e as cartas apontam para o id, e o nome é buscado na hora de mostrar.
  - A agenda e a pelada ao vivo têm cópias do nome, que são regravadas sozinhas.
  - Não deixa usar o nome de outra turma do mesmo dono.
- **Teste e2e no emulador** (29/11):
  - encerrou uma pelada da PELADA DE DOMINGO (1 partida, Edu 2 gols);
  - trocou para PELADA DE SEGUNDA e somou a segunda nos dias.
  - **Na nuvem:** a pelada do histórico continua com `turma = turmaDomingo` (o id), e a turma segue com os mesmos 9 jogadores.
  - **Na tela:** o Histórico mostra "PELADA DE SEGUNDA · 1 pelada", com a mesma pelada. O jogador vê o nome novo e a segunda nas próximas.
- **Saiu o link "Voltar ao início"** embaixo de "Qual pelada é hoje?". Para voltar, há a logo do topo e o voltar do celular.

### 28.6 A parte Pelada dividida: hoje, próximas e "Peladas que organizo" (29/11)
- **No lugar de "Qual pelada é hoje?"** (escolha por botões de rádio), a tela tem três partes:
  1. **Peladas de hoje:** tudo o que acontece hoje.
     - A turma desta conta aparece com "Sua · Hoje · 20h · N confirmados" e o botão **Começar**.
     - As turmas em que ela joga aparecem com Vou jogar, Ver lista, Assistir ou Marcar.
  2. **Próximas peladas:** as suas ("Sua") e as das turmas em que joga ("de Fulano"). Só informação.
  3. **Peladas que organizo:** cada turma com dias, hora e quantas peladas, e o botão **Editar** (ou "Definir dia" na turma sem horário).
     - Cada turma tem os **três pontinhos (⋮)**, no mesmo padrão das opções do jogador na Lista. Eles abrem uma janela com o nome e o horário e as ações:
       - No dia da turma, **Começar** (o mesmo de "Peladas de hoje"). Nos outros dias, **Jogar hoje**, com a explicação "Hoje não é dia dela: começa uma pelada extra, que vai para o mesmo histórico".
       - **Editar** (nome, dias, hora e, dentro dele, Remover), lado a lado com o Começar ou o Jogar hoje (como as opções do jogador na Lista).
     - Embaixo, só o **Nova turma**. O antigo link azul "Começar fora do dia ▸" saiu: o nome confundia e o azul fugia do padrão do app.
- **Quem não organiza nenhuma turma** vê só um link discreto: **"+ Organizar uma pelada"**. Ele abre o formulário da primeira turma, com "Criar e começar". Antes, o formulário de criar turma aparecia para todo jogador e já fez alguém criar turma sem querer no teste.
- **Remover a turma** saiu de perto de "Nova turma" e foi para dentro do Editar ("Remover esta turma"). Continua pedindo para digitar o nome, porque apaga o histórico da turma.
- **Testado no emulador:**
  - **organizador:** Começar (hoje), Editar com Remover dentro, Jogar hoje (pelada extra) na turma de outro dia;
  - **jogador sem turma:** hoje, próximas e "+ Organizar uma pelada".

## 29. Versão 1.0.27 (29/11/2026): a seção 28 no ar
- Publicado em 29/11:
  - as regras do Firestore (agendas, listas do dia, listar peladas pelas contas, passar o controle);
  - o site (dois-ou-dez.web.app).
- App 1.0.27: Android versionCode 28, enviado ao teste fechado primeiro. iPhone 1.0.27 pelo Codemagic (disparo manual no painel).
- 30/11: Android 1.0.27 aprovado em produção (100%).
- App 1.0.28 (versionCode 29): só o "Esqueci a senha" do app chamando `pedirSenhaNova` (seção 30). Enviado ao teste fechado em 30/11, depois de a 1.0.27 sair da revisão (enviar antes reiniciava a revisão da 1.0.27).

## 30. E-mail de senha nova com a cara do Dois ou Dez (29/11/2026)
- **O problema:** o Firebase não deixa mudar o assunto e o texto do modelo de e-mail deste projeto. Ele responde `EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED` mesmo com SMTP próprio, sem explicar o motivo.
  - Deu para mudar no painel: o nome do remetente ("Dois ou Dez"), o "Responder para" (`contato@newkairos.com.br`), o idioma (português) e o nome público do projeto (era `project-908586591174`).
  - O SMTP do Zoho também foi configurado no painel: o e-mail padrão sai de `contato@newkairos.com.br`.
- **A solução** é a recomendada na documentação do Firebase para controle total: a função `pedirSenhaNova` (functions/index.js) gera o link com `generatePasswordResetLink` e manda o e-mail do modelo `loja/email-redefinir-senha.html` pelo Zoho (`smtp.zoho.com`, 465, SSL, o mesmo que o SMTP do Firebase usa e funciona). A senha do segredo é limpa dos marcadores invisíveis de "colar" do terminal (ESC[200~), que faziam o Zoho recusar com 535. A página do link fica em português.
  - A senha de app do Zoho fica no segredo `ZOHO_SMTP_SENHA` (ninguém vê; revogável no Zoho).
  - **A logo vai embutida** no e-mail (anexo `cid:logo@doisoudez`, `functions/logo-email.png`): imagem da internet o Gmail esconde no spam.
  - **A resposta é sempre "ok"**, com ou sem conta, para não revelar quem tem conta.
  - **Limite:** 3 pedidos por e-mail e 10 por celular, por hora, em `pedidosDeSenha/{e-mail embaralhado}`. Só o servidor lê e grava.
- **No app,** o "Esqueci a senha" chama a função. Se ela falhar, manda o e-mail padrão do Firebase, então o botão nunca fica sem resposta.
- **Testes:** `functions/test/senha.teste.js` (e-mail, limite, mensagem sem HTML injetado).

## 31. Versão 1.0.29 (30/11/2026): link que funciona, app mais leve no iPhone, aviso de versão nova
- **O problema (30/11):** no iPhone (TestFlight 1.0.22), o organizador compartilhou a pelada e quem abriu viu "Não achamos essa pelada". A pelada nunca chegou ao servidor, e a janela de compartilhar levou ~10 s para abrir. O app mostrava o link depois de esperar 4 s pelo servidor, mesmo sem resposta.
- **Link só depois de a pelada chegar ao servidor:** a janela abre na hora e mostra "Enviando a pelada…" (ou "Sem internet agora") até o servidor confirmar; aí aparece o link. O app ouve o "chegou ao servidor" do Firestore (`hasPendingWrites`/`fromCache`).
- **Banco local no app (Android e iPhone):** uma aba só (`persistentSingleTabManager`), em vez do gerente de várias abas, que troca travas pelo IndexedDB e no WKWebView às vezes fica esperando. Continua funcionando sem internet. No site, segue o de várias abas.
- **Aviso de versão nova** (`AvisoDeAtualizacao`, plugin `@capawesome/capacitor-app-update`): faixa "Nova versão disponível · Atualizar" quando a loja tem versão nova (no Android, atualiza sem sair do app, se der). **Versão mínima** para emergências: o campo `versaoMinima` (texto, ex.: "1.0.29") no documento `config/app` do Firestore, criado no console. Quem está abaixo vê "Atualize o app", sem fechar. Sem o documento, ninguém é travado.
- **Apitar com time incompleto:** confirmação antes ("O Time 2 está com 3 de 4… Começar assim?"). Continua deixando, porque às vezes falta gente.
- **Tela de quem não organiza nada:** painel "Organizar uma pelada", não mais um link solto no campo vazio.
- **TestFlight:** os testers externos (grupo "Galera da pelada", link público) ficaram na 1.0.22, porque os builds novos não entravam no grupo. Agora o Codemagic põe cada build no grupo (`beta_groups`). A 1.0.28 foi adicionada à mão em 30/11 e aguarda a revisão de beta da Apple.

## 32. Versão 1.0.30 (30/11/2026): iPhone lento (bug do WebKit com o Firestore)
- **Causa provável da lentidão no iPhone:** desde o Safari/iOS 26.4, o WebKit recebe a resposta do Firestore em cerca de 0,1 s, mas só a entrega quando chega o sinal de vida de 30 s. Cada ação que espera o banco (criar a pelada, compartilhar, carregar a lista) levava de 10 a 30 s. Os testers do TestFlight estão no iOS 27.0.1 e 27.2.1. Fonte: firebase-js-sdk #9789. O Firebase diz que o bug é do WebKit e não vai mudar o SDK. O Android e o Chrome não são afetados.
- **Correção:** `experimentalForceLongPolling: true` só nos aparelhos da Apple (`navegadorDaApple()`: o app no iPhone, qualquer navegador no iPhone/iPad, inclusive o do WhatsApp, e o Safari no Mac). Vários desenvolvedores confirmaram que resolve na #9789. No Android e no Chrome segue o normal.
- **Teste local:** com o agente de iPhone, o app usa o long polling e grava em menos de 0,1 s. O Chrome não tem o bug, então isso prova que nada quebrou. Que resolve, só o iPhone de verdade confirma.

## 33. Acompanhar só no app, encerrar pelo controle e vários organizadores (30/11/2026)

**Decisões (30/11):**
- **O jogo ao vivo é exclusivo do app.** O link da pelada (`?pelada=`, e os antigos `?ver=`/`?lista=`) continua com **Presença** e **Pagar**. A aba "● Ao vivo" no navegador vira o convite "O jogo ao vivo é no app", com a loja do aparelho (Play Store; no iPhone, o TestFlight até sair na App Store; no computador, as duas). No app, quem é da turma vê a pelada sozinha em "Peladas de hoje" (seção 28).
  - **Na nuvem:** `peladas/{código}` só se lê com conta (não anônima), ou sendo a dona ou quem está no controle, ou com o código livre (para criar). O link aberto sem login não lê o jogo.
  - **No compartilhar** sai o "Acompanhar" (e o QR dele): o botão vira só "Passar o controle". O texto do link de presença avisa "📲 O jogo ao vivo é no app Dois ou Dez".
  - **Risco aceito:** no iPhone, quem não está no TestFlight não acompanha até o app sair na App Store.
  - **Faixa do topo** ("AO VIVO · só acompanhando", "Você está no controle"…): começa abaixo da barra de status do celular (a hora e os ícones ficavam em cima do texto).
- **Encerrar pelo controle (bug de 30/11):** o irmão do organizador, no controle, tocou "Compartilhar e encerrar", foi para o WhatsApp e a pelada não encerrou: o app só encerrava **depois** do compartilhar, quando a pessoa voltava ao app. Confirmado no Firestore (`AgkFOOoOy02Z7Nlv1qvV-20261130`: só ficou encerrada às 22:20, quando o dono retomou e encerrou). **Correção:** gera a imagem, **encerra** e só então abre o compartilhar. Vale para o dono também.
- **Vários organizadores e peladas grátis por turma (a fazer):**
  - Em vez de diminuir as 10 peladas grátis: **contador duplo** (decidido em 01/12). A pelada só é grátis se a **turma** tem menos de 10 **e** quem começa tem menos de 10 (por conta e por celular, como hoje). Trocar o organizador não adianta (o contador da turma segue); criar turma nova também não (o do organizador já está cheio). Muda a decisão da seção 14.1 ("revezar organizador não é bloqueado").
    - **Jogador não gasta nada:** contar para todos os logados da pelada foi descartado (pune quem só joga, que perde o grátis para organizar o próprio grupo, e faz o organizador pedir para a galera não entrar com a conta).
    - **Plano B, só se aparecer abuso:** turma nova com quase os mesmos jogadores com conta de uma turma que já usou as 10 herda o contador dela.
  - **Se um organizador da turma tem Premium, a turma toda está liberada** (um paga, todos organizam). **Só organizador:** jogador com Premium não libera a turma em que só joga (o Premium dele vale para as turmas que ele organiza).
  - **Co-organizadores:** o dono convida pessoas com conta para organizar a turma; qualquer um deles começa a pelada, e ela entra no histórico da turma. Passar a organização = trocar o dono.
  - **Feito (01/12), como ficou:**
    - **Nuvem:** `turmas/{id}` com `dono`, `organizadores` (até 10, o dono sempre entre eles), `nomesDosOrganizadores` e `peladasGratis` (só o servidor). Dentro: `jogadores` e `historico`. A agenda (`agendas/{id}`) continua sendo o que os jogadores veem; qualquer organizador regrava, sempre em nome do dono da turma.
    - **Migração:** na primeira vez que o dono abre a versão nova, o app copia as turmas da conta (turma, jogadores e as peladas com aquela turma, com o mesmo id) e marca `migradaEm` na antiga. Não apaga nada do lugar antigo. Nas outras vezes, copia as peladas que uma versão antiga do app ainda guardou no lugar antigo. O histórico junta o das turmas e o da conta, sem repetir o mesmo id.
    - **Telas:** "Editar turma" ganhou "Organizadores": o dono convida (entre os jogadores da turma com conta), tira e passa a organização; o co-organizador só sai. "Remover esta turma" só para o dono. Em "Peladas que organizo", "· com Ana". Sem trava no convite e sem aceite do convidado.
    - **Pelada:** qualquer organizador começa (vira o dono daquela pelada). Os outros organizadores veem a pelada no app, recebem o controle e **assumem o controle sem o link** (regra: organizador da turma da pelada). O encerramento vai para o histórico da turma.
    - **Contador duplo:** função `comecarPeladaDaTurma` no primeiro apito (só com a cobrança ligada e sem Premium próprio): Premium de qualquer organizador libera sem contar; senão, turma < 10 e conta (o maior entre conta e celular) < 10, e conta 1 nos três. Sem resposta em 8 s, não trava. Mensagem: "Esta turma já usou as 10 peladas grátis…".
    - **Excluir a conta:** turma com outros organizadores passa para o próximo (e a conta sai); sozinho, a turma sai inteira.
    - **Publicado (01/12):** site, regras e funções no Firebase; app 1.0.31 (Android versionCode 32) enviado à revisão do teste fechado; iPhone 1.0.31 pelo Codemagic (build disparado à mão).
    - **Falta:** caixa compartilhado da turma (o caixa continua de cada um). Subir a `versaoMinima` quando a versão nova estiver nas lojas, para os celulares antigos pararem de gravar no lugar antigo.

## 34. Campo cobrado no fim e caixa da turma (01/12/2026)

**Por quê:** no "Dividir o campo" o valor muda a cada pessoa que entra na lista (R$ 120 ÷ 10 = R$ 12; com 12, R$ 10). Quem pagava cedo pagava mais, e o "Lançar no caixa" contava pagos × o valor do fim (o caixa ficava diferente do banco). E com vários organizadores (seção 33) cada um tinha o próprio caixa.

**Decisões (01/12):**
- **"Dividir o campo": a cobrança abre só quando a pelada encerra**, com o valor fechado (campo ÷ quem jogou, para cima no centavo). Durante a pelada o link não tem a aba Pagar; a janela do campo mostra a conta prevista e deixa marcar quem pagou em dinheiro.
- **"Valor por pessoa" continua como está** (paga na hora; o valor não muda) e continua "Lançar no caixa" antes de encerrar.
- **Ao encerrar** (no celular de quem guarda a pelada, o dono dela): vira uma **caixinha do campo** ("Campo · 01/12") no caixa da turma, com o link da própria pelada (`?pelada=`, aba Pagar). Sai o campo do caixa na hora; cada pagamento confirmado entra sozinho (como nas caixinhas, seção 19). Quem já estava marcado como pago entra pago.
- **Pix:** continua o de quem configurou o campo pago (os organizadores se acertam entre eles).
- **Caixa e caixinhas da turma:** ficam em `turmas/{id}/caixa` e `turmas/{id}/caixinhas`; qualquer organizador vê, lança, confirma pagamento e apaga. Lançamento sem turma continua na conta. A cobrança da caixinha guarda a `turma`, e as regras deixam qualquer organizador dela confirmar.
- **Migração:** os lançamentos e caixinhas da conta com a turma são copiados para a turma (mesmo id) e marcados `naTurma` no lugar antigo (o que um app antigo gravar depois é copiado na próxima vez). O caixa mostra os da turma e só os da conta que não são de turma compartilhada.
- **Lançamento automático com id fixo** (caixinha + jogador): dois organizadores com o caixa aberto não lançam o mesmo pagamento duas vezes.

## 35. Links que ficavam parados no iPhone (01/12/2026)
- **O problema:** depois da 1.0.30 o app ficou rápido (Histórico, Perfil), mas o "Link de presença" ainda ficava ~10 s sem fazer nada no iPhone com sinal fraco (vídeo do usuário). As telas leem primeiro do celular; esse botão gravava a lista e **esperava o servidor confirmar** antes de abrir o WhatsApp, sem limite e sem aviso.
- **Correção:** os botões que criam algo no servidor antes de compartilhar ou abrir esperam no máximo 2,5 s (`noMaximo`, `ESPERA_DO_LINK` em `src/nuvem/firebase.ts`); a gravação segue no celular e sobe sozinha. Vale para o "Link de presença" (`abrirLista`), o link de inscrição do torneio (`publicarInscricao`) e tocar numa pelada de "Peladas de hoje" (`abrirListaDoDia`). Os dois links mostram "Criando o link…".
- **Quem abre o link antes de a pelada chegar:** nos primeiros 15 s a página mostra "Carregando a pelada…" / "Abrindo a lista…" em vez de "não achamos" (`useRecemAberto`), e a pelada aparece sozinha quando chega.
- **Não mudou (de propósito):** compartilhar o torneio (precisa do servidor para garantir que o código é único; já mostra "compartilhando"), trocar o código do bolão (idem) e passar o controle (precisa da confirmação).
- **Não resolveu (1.0.32, 05/12):** o link `?pelada=9JKYWD` mandado do iPhone nunca abriu; a lista **não existia no servidor**. A gravação não estava lenta: estava presa para sempre, e o limite de 2,5 s fazia o botão mandar um link que nunca ia funcionar. Ver seção 36.

## 36. Banco nativo no iPhone (05/12/2026)
- **Diagnóstico:** no app do iPhone (WebKit, iOS 26.4+) o Firestore do navegador lê bem com `experimentalForceLongPolling` (1.0.30), mas gravações podem nunca chegar ao servidor: a promessa do `setDoc` fica parada (firebase-js-sdk #9789). Não tem correção no SDK web. O Android (Chrome) não tem o problema.
- **Solução:** só no app do iPhone, o banco é o **SDK nativo do Firestore** (plugin `@capacitor-firebase/firestore`), que fala com o servidor sem passar pelo WebKit. Site e Android continuam com o SDK web.
  - `src/nuvem/banco.ts`: as mesmas funções do SDK web (doc, collection, query, where, orderBy, limit, getDoc(s), setDoc, addDoc, updateDoc, deleteDoc, onSnapshot com `includeMetadataChanges`, writeBatch, arrayUnion/arrayRemove/increment/deleteField), com duas implementações. O `firebase.ts` só trocou o import. Testes: `src/nuvem/__tests__/banco.test.ts`.
  - **Ponte do login** (`src/nuvem/ponteDoLogin.ts`): o app continua entrando no Firebase do navegador (Google, Apple, e-mail, visitante). A função `tokenDoAparelho` devolve um token da mesma conta (`createCustomToken`) e o lado nativo entra com ele (`signInWithCustomToken`, `skipNativeAuth: false` só nessa chamada). O visitante leva a marca `anonimo: true`. Refaz quando a conta muda (`banco:contaNoNativo` no armazenamento evita pedir token a cada abertura).
  - **Regras:** quem entra por token tem `sign_in_provider == 'custom'`; os 10 testes de "tem conta" agora também exigem `anonimo != true`. Teste em `testes-regras/turmas.mjs`.
  - **Se a ponte falhar** (sem internet na primeira abertura, servidor fora; espera até 12 s): aquela abertura do app usa o banco da web, como antes. `banco:web = '1'` no armazenamento força a web.
  - **IAM:** `createCustomToken` precisa do papel "Criador de token da conta de serviço" na conta de serviço das funções.
- **Links:** o botão do link (presença e inscrição do torneio) volta a **esperar a lista chegar ao servidor** (até 8 s); se não chegar, mostra "Não deu para criar o link. Confira a internet." em vez de mandar um link quebrado. Abrir a pelada de hoje continua sem travar (2,5 s).
- **1.0.33 não resolveu (08/12/2026):** nos logs do Cloud Run, `tokenDoAparelho` **nunca foi chamada**. A ponte falha ou trava antes de pedir o token (suspeita: `FirebaseAuthentication.getCurrentUser()` na primeira abertura), então o app cai no banco da web. Risco: até 12 s de espera da ponte em cada abertura do iPhone.
- **1.0.34 (09/12/2026), PR #1 de um amigo:** no Safari/WebKit da Apple, o `initializeFirestore` passa `useFetchStreams: false` além do `experimentalForceLongPolling`. Isso faz o SDK web usar XHR em vez de fetch com stream, o caminho que o WebKit segura. Teste: `testes-e2e/safari-webkit.mjs` (Playwright WebKit; `SIMULAR=1` imita o fetch preso).
- **Próximo passo (1.0.35), conforme o teste da 1.0.34 no iPhone:** se o link funcionar, desligar o banco nativo (fica só o SDK web com XHR). Se não funcionar, consertar a ponte (pular `getCurrentUser` na primeira vez, prazo em cada etapa, prazo do link independente da ponte). Nos dois casos, tela de logs escondida (5 toques na versão em Ajustes).

## 37. Versão 1.0.36 (29/12/2026): bloquear jogador, termos e iPhone sem limite

Correções pedidas pela revisão da App Store (roteiro em `loja/revisao-app-store.md`).

- **Bloquear:** tocar na foto (ou no círculo) de quem tem conta → "Bloquear". Some a foto, o nome no bolão, as confirmações
  pelo link e as peladas que a pessoa organiza. Fica em `usuarios/{uid}/bloqueados`, com cópia no celular. O nome que o
  organizador digitou na fila e nos resultados continua aparecendo. Desbloquear: foto no topo → "Jogadores bloqueados".
- **iPhone sem limite:** enquanto não há compras na App Store, a cobrança vale como desligada no iPhone.
- **Termos e privacidade:** conteúdo ofensivo proibido, denúncia, bloqueio e login da Apple.
- **Chave de upload do Android:** a antiga se perdeu; a nova vale a partir de 31/12/2026 00:43.
