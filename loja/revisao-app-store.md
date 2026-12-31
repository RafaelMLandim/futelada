# Resposta à revisão da App Store (Guideline 2.1, 13/11/2026)

A Apple pediu um vídeo em iPhone de verdade e mais informações. Usar com a versão 1.0.36 ou mais nova (não reenviar a 1.0.16).
Antes de enviar, resolver as pendências do fim deste arquivo.

## 1. Texto para o campo "Notas" (Informações para a equipe de revisão dos apps)

Em inglês, porque é a língua da equipe de revisão. Trocar `[VIDEO LINK]` pelo link do vídeo (ou anexar o vídeo no campo Anexo e
apagar essa linha). O usuário e a senha da conta de teste vão nos campos próprios, em "Informações para iniciar sessão".

```
1. SCREEN RECORDING
[VIDEO LINK]
Recorded on a physical iPhone. It shows launch, account creation, login, the main flow, reporting, blocking and account deletion.

2. PURPOSE AND AUDIENCE
"Dois ou Dez" ("Two or Ten") helps people in Brazil organize casual pickup football games ("peladas") and small amateur tournaments. The name comes from the usual rule: a match ends at 2 goals or 10 minutes. Organizers normally use paper and argue about who plays next. The app keeps the arrival list, builds the teams, rotates them, runs the clock and score, and saves the statistics. It is for adults who organize or play in these games. It is not directed at children.

3. HOW TO USE IT
The app is in Portuguese. Button names are in quotes.
- Sign in with Apple ("Entrar com a Apple"), Google, or email. A demo account is in the Sign-In Information fields: tap "Entrar com e-mail".
- Home > "Pelada do dia" > "Organizar uma pelada". Set the group name, day and time, tap "Criar e começar", then "Montar lista". If the account already has a group, tap it and choose "Começar" or "Jogar hoje".
- Add at least 8 player names, then tap "Apitar" (or "Sortear e apitar") to start the match.
- "Jogo" tab: clock, score and goals. "Tabela" tab: results, statistics and "Encerrar pelada" (end the session).
- Home > "Meu perfil": player card. Tap the pencil to add a photo or nickname.
- Home > "Novo torneio": create a tournament.
- Home > "Bolão": friendly score predictions for a tournament. It is free, uses points only, and the app offers no prizes and handles no money for it.
- Delete account: tap the profile picture at the top right > "Excluir conta".

User-generated content: player names, nicknames and profile photos. There is no chat or messaging. To report a photo or nickname, tap the player's photo in the "Seleção da pelada" list ("Tabela" tab, after a finished match) > "Denunciar", choose a reason and send. The photo is hidden from the reporter immediately. After three reports from different people, the photo and nickname are removed for everyone.
To block a user, tap the same photo > "Bloquear". The blocker no longer sees that person's photo, name in the predictions ranking, attendance confirmations or games. Unblock: profile picture > "Jogadores bloqueados". Our Terms prohibit offensive content and abusive users.

Payments: this version has no in-app purchases and no usage limits. "Campo pago" generates a Pix code (Brazil's bank transfer system) so players can split the rent of a real football pitch, a physical service used outside the app. The money goes directly from player to organizer. The app does not receive, hold or process it.

4. EXTERNAL SERVICES
- Google Firebase: authentication, database, server functions, website hosting
- Sign in with Apple and Google Sign-In
- Zoho Mail: password reset emails
- MediaPipe (Google): removes the photo background on the device. Model files are downloaded from Google and jsDelivr; the photo is not sent to them.
- Google Fonts
- RevenueCat SDK: included for future purchases, not active in this version
There are no ads and no tracking.

5. REGIONS
Features and content are the same in all regions. The interface is only in Portuguese (Brazil). Pix codes only work with Brazilian banks.

6. REGULATED INDUSTRY / THIRD-PARTY MATERIAL
The app is not in a regulated industry. It does not use official team, league or player names, logos or images. The background music was created by the developer with a paid Suno plan that allows commercial use.
```

## 2. O mesmo texto, resumido em português (só para conferência)

1. **Vídeo:** gravado em iPhone de verdade, com abertura, criação de conta, login, uso normal, denúncia, bloqueio e exclusão da conta.
2. **Para que serve:** organizar peladas e torneios amadores no Brasil (lista, times, rodízio, cronômetro, placar, estatísticas). Para adultos; não é dirigido a crianças.
3. **Como usar:** login, começar a pelada com 8 nomes, apitar, tabela, perfil, torneio, bolão (só pontos, sem prêmio nem dinheiro do app) e excluir conta. Fotos e apelidos podem ser denunciados: somem na hora para quem denunciou e, com 3 pessoas, para todos. Também dá para bloquear a pessoa. Sem chat. Sem compras no iPhone. O Pix é para rachar o campo, direto entre as pessoas.
4. **Serviços:** Firebase, login da Apple e do Google, Zoho, MediaPipe, Google Fonts e RevenueCat (ainda desligado no iPhone).
5. **Regiões:** igual em todas, só em português; o Pix só funciona em bancos brasileiros.
6. **Material de terceiros:** nada de times, ligas ou jogadores oficiais; a música foi feita pelo dono do app no Suno (plano pago).

## 3. Roteiro do vídeo (3 a 5 minutos)

### Antes de gravar
- [ ] iPhone de verdade, com o iOS mais recente, e a versão que vai para a loja instalada pelo TestFlight.
- [ ] **Conta A (do vídeo):** um e-mail que ainda não tem conta no app. Ela é criada e **excluída** no vídeo. **Nunca usar a sua conta.**
- [ ] **Conta B (de um amigo, que concorde em aparecer):** com foto na carta. É a foto dela que será denunciada.
- [ ] Ligar o Não Perturbe, para não aparecer mensagem pessoal, e fechar os outros apps.
- [ ] Central de Controle → Gravação de Tela. Não precisa narrar.
- [ ] Fazer um ensaio inteiro antes, sem gravar.

### Gravação (sem cortes, com calma: uns 2 segundos em cada tela)

| # | O que fazer | O que a Apple quer ver |
|---|---|---|
| 1 | Começar a gravar na tela de início do iPhone e **tocar no ícone do app** | O vídeo tem que começar abrindo o app |
| 2 | Na tela de login, parar 3 segundos, com os três botões aparecendo | Entrar com a Apple disponível |
| 3 | "Entrar com e-mail" → "Não tem conta? Criar conta" → nome, e-mail e senha da **conta A** → "Criar conta" | Criação de conta |
| 4 | Foto no topo → "Sair da conta". Depois "Entrar com e-mail" e entrar de novo com a conta A | Login |
| 5 | "Meu perfil" → lápis → "Foto" → escolher uma foto; depois lápis → "Apelido" | Conteúdo do usuário |
| 6 | Voltar → "Pelada do dia" → "Organizar uma pelada" → nome, dia e hora → "Criar e começar" → "Montar lista" | Uso normal |
| 7 | Mandar o link da pelada para o amigo, que confirma a presença com a **conta B**. Colocar o amigo na lista e completar 8 nomes | Uso normal |
| 8 | "Apitar" (ou "Sortear e apitar"). Marcar 2 gols, um deles do amigo, e **terminar a partida** (a foto só aparece na Tabela depois disso) | Função principal |
| 9 | Aba "Tabela": rolar devagar até "Seleção da pelada" | Função principal |
| 10 | Na "Seleção da pelada", **tocar na foto do amigo** → "Denunciar" → "Imprópria ou ofensiva" → "Enviar denúncia". Esperar aparecer "Denúncia enviada" e fechar. Tocar de novo no círculo do amigo → **"Bloquear"** → "Bloquear". Depois, foto no topo → "Jogadores bloqueados", para mostrar a lista | Denúncia e bloqueio |
| 11 | "Encerrar pelada" → "Encerrar sem compartilhar" | Uso normal |
| 12 | Início → abrir "Novo torneio" e mostrar a tela por alguns segundos | Outras funções |
| 13 | Foto no topo → **"Excluir conta"** → "Excluir" → senha da conta A → "Excluir" | Exclusão de conta |
| 14 | Mostrar que voltou para a tela de login e parar a gravação | Fim do fluxo |

### Depois de gravar
- [ ] Assistir inteiro: sem mensagem pessoal, senha visível ou dado de outra pessoa.
- [ ] Anexar no campo **Anexo** das informações de revisão, ou subir como "não listado" no YouTube e pôr o link nas Notas.
- Uma denúncia só não tira a foto do amigo do app: ela some apenas para a conta A, que é excluída no fim.

## 4. Pendências antes de reenviar

**Precisam ser resolvidas**
- [ ] **Conta de teste para a Apple:** a senha da antiga estava só no PC que quebrou (`conta-revisao.txt`). Criar outra conta com e-mail e senha, sem excluir, e preencher em "Informações para iniciar sessão". Não guardar a senha neste arquivo.
- [ ] **Descrição da loja:** já corrigida em `textos-app-store.md`; falta colar no App Store Connect.
- [x] **Som de gol (`public/sons/goal.mp3`):** o dono do app confirmou que não tem direito autoral (29/12/2026).
- [x] **Limite de peladas grátis:** desde a 1.0.36, o iPhone não limita nem mostra o contador enquanto não vender planos.

**Risco de uma nova recusa (Guideline 1.2, conteúdo de usuários)**
- [x] **Bloquear usuário:** feito na 1.0.36 (tocar na foto → "Bloquear").
- [x] **Termos de uso:** proíbem conteúdo ofensivo, explicam denúncia e bloqueio e citam a Apple (29/12/2026).

**Recomendado**
- [ ] **China continental:** a Apple exige documentos extras para lá. O app é só em português; o mais simples é tirar a China da lista de países.
- [ ] **Capturas de tela:** conferir se ainda mostram o app como ele é hoje.
