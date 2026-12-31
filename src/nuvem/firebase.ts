// Nuvem no Firebase (Firestore + login anônimo), com cache no celular para funcionar
// sem internet. Estrutura em PLANO.md, seção 10.3.

import { initializeApp } from 'firebase/app'
import {
  EmailAuthProvider, GoogleAuthProvider, OAuthProvider, connectAuthEmulator, createUserWithEmailAndPassword, browserLocalPersistence, deleteUser, getAuth, getRedirectResult, indexedDBLocalPersistence, initializeAuth, linkWithCredential, linkWithRedirect, onIdTokenChanged,
  reauthenticateWithCredential, reauthenticateWithPopup, sendPasswordResetEmail, signInAnonymously, updateProfile, signInWithCredential, signInWithEmailAndPassword, signInWithRedirect, signOut, type User,
} from 'firebase/auth'
import { connectFirestoreEmulator, initializeFirestore, memoryLocalCache, persistentLocalCache, persistentMultipleTabManager, persistentSingleTabManager } from 'firebase/firestore'
// o banco: o SDK web ou, no iPhone, o nativo (seção 36), com as mesmas funções do SDK web
import {
  BANCO, addDoc, arrayRemove, arrayUnion, collection, configurarBanco, deleteDoc, deleteField, doc, getDoc, getDocs, increment, onSnapshot, orderBy, query,
  limit, setDoc, updateDoc, where, writeBatch, type DocumentReference,
} from './banco'
import { criarPonteDoLogin } from './ponteDoLogin'
import type { DadosNuvem, Operacao, PalpiteDoJogo, PalpiteDoTorneio, ParticipanteDoBolao, TorneioNoHistorico } from '../logic/torneio'
import type { InscricaoDoTorneio, JogadorInscrito, PartidaTorneio, ResultadoJogo, TimeInscrito } from '../types/torneio'
import { nativo, navegadorDaApple, noIphone } from '../utils/nativo'
import { baseDaNuvem, baseParaNuvem } from './formato'
import { entrarComUmToque, prepararUmToque } from './umToque'
import { CONTADORES_ZERADOS, PLANO_VAZIO, type Contadores, type DadosDoPlano, type Plano } from '../logic/plano'
import type { PeladaDaCarta, TorneioDaCarta } from '../logic/carta'
import type { JogadorDaTurma } from '../logic/turma'
import type { PeladaGuardada } from '../logic/historico'
import type { BolaoDoUsuario, ParticipacaoNoTorneio, PedidoEsseSouEu, AvisoPagamento, CobrancaNuvem, ConfirmadoNaLista, Lancamento, ListaDaPelada, MesarioNoCampo, Nuvem, AgendaDaTurma, PeladaCompartilhada, PeladaDaTurma, PeladaNoHistorico, Perfil, TelaDoTelao, Turma, ComecoDaPelada } from './tipos'
import type { Caixinha } from '../logic/caixinha'

export const configFirebase = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  // No site publicado, o login volta para o próprio domínio (/__/auth/ do Firebase Hosting):
  // assim o "voltar do Google" funciona no celular (Safari e Chrome bloqueiam o domínio de fora)
  authDomain: /\.(web\.app|firebaseapp\.com)$/.test(location.hostname) ? location.hostname : import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

/** Login do Google pela tela de contas do celular (app de loja). */
async function tokenDoCelular(): Promise<{ token: string } | 'fechou'> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
  try {
    const r = await FirebaseAuthentication.signInWithGoogle()
    return r.credential?.idToken ? { token: r.credential.idToken } : 'fechou'
  } catch (e) {
    // fechou a tela de contas sem escolher
    if (/cancel/i.test(String((e as Error).message))) return 'fechou'
    throw e
  }
}

/** Resposta do "Entrar com a Apple" (só no iPhone). O nome só vem no primeiro login com a Apple. */
type RespostaDaApple = { token: string; nonce: string; nome: string | null; codigoDeAutorizacao: string | null }

/**
 * Login com a Apple pela tela do próprio iPhone. Com `tambemNoCelular`, entra também no Firebase do celular:
 * só assim dá para cancelar a autorização na Apple ao excluir a conta (a Apple exige).
 */
async function tokenDaApple(tambemNoCelular = false): Promise<RespostaDaApple | 'fechou'> {
  const { FirebaseAuthentication } = await import('@capacitor-firebase/authentication')
  try {
    const resposta = await FirebaseAuthentication.signInWithApple({ skipNativeAuth: !tambemNoCelular })
    const credencial = resposta.credential
    if (!credencial?.idToken || !credencial.nonce) return 'fechou'
    return { token: credencial.idToken, nonce: credencial.nonce, nome: resposta.user?.displayName ?? null, codigoDeAutorizacao: credencial.authorizationCode ?? null }
  } catch (erro) {
    // fechou a tela da Apple sem entrar (erro 1001 da Apple)
    if (/cancel|1001/i.test(String((erro as Error).message))) return 'fechou'
    throw erro
  }
}

/** Credencial do Firebase a partir da resposta da Apple. */
const credencialDaApple = (resposta: RespostaDaApple) => new OAuthProvider('apple.com').credential({ idToken: resposta.token, rawNonce: resposta.nonce })

/**
 * Só no desenvolvimento: abrir o app com ?emulador liga os emuladores do Firebase neste navegador
 * (login e banco de mentira, com as regras de verdade; ?emulador=0 desliga). Rodar: npm run emuladores
 */
function usarEmulador(): boolean {
  if (!import.meta.env.DEV) return false
  try {
    const pedido = new URLSearchParams(location.search).get('emulador')
    if (pedido === '0') localStorage.removeItem('nuvem:emulador')
    else if (pedido !== null) localStorage.setItem('nuvem:emulador', '1')
    return localStorage.getItem('nuvem:emulador') === '1'
  } catch {
    return false
  }
}

/**
 * Espera a gravação chegar ao servidor, mas só até `milissegundos`; passou disso, dá erro (`demorou`). O link de
 * presença só sai depois que a lista chegou: no iPhone (antes do banco nativo, seção 36) a gravação ficava presa e o
 * app mandava um link que nunca funcionava (lista 9JKYWD, 05/12). Sem internet, o botão avisa em vez de mandar.
 */
const noMaximo = (gravacao: Promise<unknown>, milissegundos: number) =>
  Promise.race([gravacao, new Promise<never>((_resolver, recusar) => setTimeout(() => recusar(new Error('demorou')), milissegundos))])
/** Quanto o botão de um link espera a lista chegar ao servidor antes de desistir. */
const ESPERA_DO_LINK = 8000
/** Espera no máximo `milissegundos` e segue (sem erro): para o que não pode travar a tela, como abrir a pelada de hoje. */
const semTravar = (gravacao: Promise<unknown>, milissegundos: number) =>
  Promise.race([gravacao, new Promise<void>((resolver) => setTimeout(resolver, milissegundos))])

/** O Firestore não aceita `undefined`: converte para JSON puro. */
const puro = <T,>(v: T): T => JSON.parse(JSON.stringify(v))

/** Código da tela do telão: 6 letras e números fáceis de ler de longe (sem 0/O, 1/I/L). */
const LETRAS_DA_TELA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const codigoDaTela = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), (numero) => LETRAS_DA_TELA[numero % LETRAS_DA_TELA.length]).join('')

export const ehPaginaDoLink = (search: string, ehNativo: boolean) =>
  !ehNativo && /[?&](pelada|lista|pagar|ver|controle|inscricao)=/.test(search)

export function criarNuvemFirebase(): Nuvem {
  const app = initializeApp(configFirebase)
  // Quem só abriu um link do grupo (pelada, lista, pagar, acompanhar) não precisa guardar nada no aparelho: sem o
  // cache no armazenamento do navegador, que é o que falha no iPhone (aba privada, navegador do WhatsApp/Instagram)
  const paginaDoLink = ehPaginaDoLink(location.search, nativo())
  // No app (Android e iPhone) só existe uma "aba": o gerente de várias abas troca travas pelo IndexedDB, que no
  // navegador de dentro do app (WKWebView) às vezes fica esperando para sempre e deixa tudo lento (e a pelada sem
  // subir). Uma aba só, dona do cache, continua guardando os dados para funcionar sem internet.
  const abas = nativo() ? persistentSingleTabManager({ forceOwnership: true }) : persistentMultipleTabManager()
  const firestoreWeb = initializeFirestore(app, {
    localCache: paginaDoLink ? memoryLocalCache() : persistentLocalCache({ tabManager: abas }),
    // Aparelhos da Apple (firebase-js-sdk #9789): desde o Safari/iOS 26.4 o WebKit segura o fim de um fetch()
    // em stream até o sinal de vida de 30 s, e a gravação pode nunca completar. O long polling sozinho continua
    // nesse fetch, então criar o link da pelada estourava os 8 s ("Não deu para criar o link"). Sem fetch streams
    // o transporte volta ao XHR, que entrega a resposta na hora. No Android e no Chrome segue o normal.
    ...(navegadorDaApple() ? { experimentalForceLongPolling: true, useFetchStreams: false } : {}),
    // useFetchStreams é opção interna do SDK (não está no tipo público); em execução ela vale.
  } as Parameters<typeof initializeFirestore>[1] & { useFetchStreams?: boolean })
  // No iPhone o app roda em capacitor://, onde o "popup/redirect" do login do navegador nunca termina de carregar e
  // deixava o app preso na tela de abertura. Lá o login já é o nativo (o token vem do celular), então fica sem ele.
  const auth = noIphone() ? initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }) : getAuth(app)
  if (usarEmulador()) {
    connectAuthEmulator(auth, `http://${location.hostname}:9099`, { disableWarnings: true })
    connectFirestoreEmulator(firestoreWeb, location.hostname, 8080)
  }
  /** Função do servidor (carregada só quando precisa). */
  async function funcaoDoServidor<Pedido = unknown, Resposta = unknown>(nome: string) {
    const { connectFunctionsEmulator, getFunctions, httpsCallable } = await import('firebase/functions')
    const funcoes = getFunctions(app, 'southamerica-east1')
    if (usarEmulador()) connectFunctionsEmulator(funcoes, location.hostname, 5001)
    return httpsCallable<Pedido, Resposta>(funcoes, nome)
  }
  // Quem já entrou com o Google continua logado; senão, entra anônimo (como sempre foi)
  const logado = (async () => {
    await auth.authStateReady()
    if (!nativo()) await getRedirectResult(auth).catch(async (e) => {
      // voltou do Google com uma conta que já existe (entrou em outro celular): troca para ela
      const credencial = GoogleAuthProvider.credentialFromError(e)
      if ((e as { code?: string }).code === 'auth/credential-already-in-use' && credencial) await signInWithCredential(auth, credencial)
    })
    if (!auth.currentUser) await signInAnonymously(auth)
    return auth.currentUser!.uid
  })()
  // O banco (seção 36): no app do iPhone, o SDK nativo do Firestore, porque o motor do Safari segurava as respostas e
  // deixava gravações presas (a lista do link que nunca chegou). O login nativo vem pela ponte; se ela não der certo
  // (sem internet na primeira vez, servidor fora), esta abertura do app fica com o banco da web, como antes.
  // `banco:web` = '1' no armazenamento força a web (para comparar ou se o nativo der problema).
  const db = BANCO
  const forcarWeb = (() => { try { return localStorage.getItem('banco:web') === '1' } catch { return false } })()
  if (noIphone() && !usarEmulador() && !forcarWeb) {
    const ponte = criarPonteDoLogin(auth, logado, async () =>
      (await (await funcaoDoServidor<undefined, { token: string }>('tokenDoAparelho'))()).data.token)
    configurarBanco(firestoreWeb, ponte.ligada, ponte.emDia)
  } else configurarBanco(firestoreWeb, Promise.resolve(false))
  /** uid de agora (muda ao entrar/sair da conta Google). */
  const uid = async () => { await logado; return auth.currentUser!.uid }
  const perfil = (u: User): Perfil => {
    // quem era anônimo e virou conta Google tem o nome e a foto só nos dados do Google
    const google = u.providerData.find((p) => p.providerId === 'google.com')
    const apple = u.providerData.find((p) => p.providerId === 'apple.com')
    return {
      uid: u.uid, nome: u.displayName ?? google?.displayName ?? apple?.displayName ?? null, email: u.email ?? google?.email ?? apple?.email ?? null,
      foto: u.photoURL ?? google?.photoURL ?? null, anonimo: u.isAnonymous,
      comSenha: !google && !apple && u.providerData.some((p) => p.providerId === 'password'),
      comApple: !google && !!apple,
    }
  }
  const caixa = (dono: string) => collection(db, 'usuarios', dono, 'caixa')
  const caixinhas = (dono: string) => collection(db, 'usuarios', dono, 'caixinhas')
  const historico = (dono: string) => collection(db, 'usuarios', dono, 'peladas')
  // turmas de antes dos vários organizadores (só na conta do dono): a migração copia para `turmas/{id}` (seção 33)
  const turmasAntigas = (dono: string) => collection(db, 'usuarios', dono, 'turmas')
  const jogadoresAntigos = (dono: string, turma: string) => collection(db, 'usuarios', dono, 'turmas', turma, 'jogadores')
  // a turma compartilhada (PLANO.md, seção 33): os organizadores, os jogadores e o histórico dela
  const turmaCompartilhada = (turma: string) => doc(db, 'turmas', turma)
  const historicoDaTurma = (turma: string) => collection(db, 'turmas', turma, 'historico')
  // o caixa e as caixinhas da turma (seção 34): todos os organizadores veem e lançam
  const caixaDaTurma = (turma: string) => collection(db, 'turmas', turma, 'caixa')
  const caixinhasDaTurma = (turma: string) => collection(db, 'turmas', turma, 'caixinhas')
  const peladasDaCarta = (dono: string) => collection(db, 'cartas', dono, 'peladas')
  const torneiosDaCarta = (dono: string) => collection(db, 'cartas', dono, 'torneios')
  const listaDaPelada = (codigo: string) => doc(db, 'listas', codigo)
  const confirmados = (codigo: string) => collection(db, 'listas', codigo, 'confirmados')
  const inscricao = (codigo: string) => doc(db, 'inscricoes', codigo)
  const participacoes = (dono: string) => collection(db, 'usuarios', dono, 'participacoes')
  const pedidosDoTorneio = (torneio: string) => collection(db, 'torneios', torneio, 'pedidos')
  const contasBloqueadas = (dono: string) => collection(db, 'usuarios', dono, 'bloqueados')
  const meusBoloes = (dono: string) => collection(db, 'usuarios', dono, 'boloes')
  const torneiosEncerrados = (dono: string) => collection(db, 'usuarios', dono, 'torneiosEncerrados')
  const participantesDoBolao = (torneio: string) => collection(db, 'torneios', torneio, 'bolao')
  const palpitesDoJogo = (torneio: string, jogo: string) => collection(db, 'torneios', torneio, 'palpites', jogo, 'de')
  const palpitesDoTorneio = (torneio: string) => collection(db, 'torneios', torneio, 'palpitesDoTorneio')
  const sistemaDoTorneio = (torneio: string) => collection(db, 'torneios', torneio, 'sistema')
  const timesInscritos = (codigo: string) => collection(db, 'inscricoes', codigo, 'times')
  const jogadoresInscritos = (codigo: string, time: string) => collection(db, 'inscricoes', codigo, 'times', time, 'jogadores')
  const jogadoresDaTurma = (turma: string) => collection(db, 'turmas', turma, 'jogadores')
  // agenda da turma (seção 28.4): o dia, a hora e as contas da turma, que quem é da turma lê
  const agenda = (turma: string) => doc(db, 'agendas', turma)
  /**
   * Regrava a agenda da turma (só se ela tem dia e hora): as contas são as dos jogadores da turma ligados a uma conta.
   * Qualquer organizador regrava; o dono da agenda é sempre o dono da turma.
   */
  async function atualizarAgenda(turma: string, horario?: { nome?: string; dias: number[]; hora: string }) {
    const dados = (await getDoc(turmaCompartilhada(turma)).catch(() => null))?.data() as Omit<Turma, 'id'> | undefined
    const dias = horario?.dias ?? dados?.dias
    const hora = horario?.hora ?? dados?.hora
    if (!dados?.dono || !dias?.length || !hora) return
    const dono = dados.dono
    const jogadores = (await getDocs(jogadoresDaTurma(turma))).docs.map((d) => d.data() as JogadorDaTurma)
    const contas = [...new Set(jogadores.flatMap((jogador) => (jogador.conta && !jogador.arquivado && jogador.conta !== dono ? [jogador.conta] : [])))].sort().slice(0, 300)
    const nomeDoDono = dados.nomesDosOrganizadores?.[dono] ?? null
    const nova: Omit<AgendaDaTurma, 'turma'> = { dono, nomeDoDono, nomeDaTurma: horario?.nome ?? dados.nome, dias, hora, contas }
    await setDoc(agenda(turma), puro(nova))
  }

  // ---- turmas compartilhadas (PLANO.md, seção 33) ----
  /** As turmas que esta conta organiza (o histórico guarda nelas; as outras peladas vão para a conta). */
  let turmasQueOrganizo = new Set<string>()
  /** A migração de cada conta, uma vez por vez que o app abre. */
  const migracoes = new Map<string, Promise<void>>()
  /**
   * Copia as turmas antigas da conta (jogadores e histórico) para a turma compartilhada, com o mesmo id (as cartas, o
   * caixa e os links apontam para ele). Não apaga nada do lugar antigo. Roda de novo sem duplicar: depois da
   * migração, só copia as peladas que uma versão antiga do app ainda guardou no lugar antigo.
   */
  function migrarTurmas(dono: string) {
    const emAndamento = migracoes.get(dono)
    if (emAndamento) return emAndamento
    const migracao = (async () => {
      const antigas = (await getDocs(turmasAntigas(dono))).docs
      if (!antigas.length) return
      const nome = auth.currentUser ? perfil(auth.currentUser).nome : null
      for (const antiga of antigas) {
        const dados = antiga.data() as Omit<Turma, 'id'> & { migradaEm?: number }
        const escritas: [DocumentReference, object][] = []
        if (!dados.migradaEm) {
          // primeiro a turma (as regras dos jogadores e do histórico conferem os organizadores dela)
          const jaExiste = (await getDoc(turmaCompartilhada(antiga.id)).catch(() => null))?.exists()
          if (!jaExiste) {
            await setDoc(turmaCompartilhada(antiga.id), puro({
              nome: dados.nome, criadaEm: dados.criadaEm ?? Date.now(), ...(dados.dias && { dias: dados.dias }), ...(dados.hora && { hora: dados.hora }),
              dono, organizadores: [dono], nomesDosOrganizadores: { [dono]: nome },
            }))
          }
          for (const jogador of (await getDocs(jogadoresAntigos(dono, antiga.id))).docs) escritas.push([doc(jogadoresDaTurma(antiga.id), jogador.id), jogador.data()])
          for (const pelada of (await getDocs(query(historico(dono), where('turma', '==', antiga.id)))).docs) escritas.push([doc(historicoDaTurma(antiga.id), pelada.id), pelada.data()])
        } else {
          // uma versão antiga do app guardou pelada no lugar antigo depois da migração: copia (o mesmo id não duplica)
          const depois = await getDocs(query(historico(dono), where('data', '>', dados.migradaEm - 3600_000)))
          for (const pelada of depois.docs) if ((pelada.data() as PeladaNoHistorico).turma === antiga.id) escritas.push([doc(historicoDaTurma(antiga.id), pelada.id), pelada.data()])
        }
        for (let i = 0; i < escritas.length; i += 400) {
          const lote = writeBatch(db)
          for (const [ref, valor] of escritas.slice(i, i + 400)) lote.set(ref, valor)
          await lote.commit()
        }
        if (!dados.migradaEm) await updateDoc(antiga.ref, { migradaEm: Date.now() })
      }
    })()
    // deu errado (sem internet): tenta de novo na próxima vez
    migracao.catch((erro) => { console.error('Não deu para migrar as turmas', erro); migracoes.delete(dono) })
    migracoes.set(dono, migracao)
    return migracao
  }
  /** A cópia do caixa de cada conta para as turmas, uma vez por vez que o app abre (por conjunto de turmas). */
  const copiasDoCaixa = new Map<string, Promise<void>>()
  /**
   * O caixa e as caixinhas da conta com uma turma que ela organiza vão para a turma (seção 34), com o mesmo id, e
   * ficam marcados `naTurma` no lugar antigo (o que um app antigo gravar depois é copiado na próxima vez).
   */
  function copiarCaixaParaAsTurmas(dono: string, turmas: string[]) {
    const chave = `${dono}:${[...turmas].sort().join(',')}`
    const emAndamento = copiasDoCaixa.get(chave)
    if (emAndamento) return emAndamento
    const copia = (async () => {
      if (!turmas.length) return
      const escritas: [DocumentReference, object][] = []
      const marcar: DocumentReference[] = []
      const cobrancasDaTurma: [string, string][] = []
      for (const [daConta, daTurma] of [[caixa, caixaDaTurma], [caixinhas, caixinhasDaTurma]] as const) {
        for (const item of (await getDocs(daConta(dono))).docs) {
          const dados = item.data() as { turma?: string | null; naTurma?: boolean; encerrada?: boolean; cobranca?: string }
          if (!dados.turma || dados.naTurma || !turmas.includes(dados.turma)) continue
          escritas.push([doc(daTurma(dados.turma), item.id), dados])
          marcar.push(item.ref)
          if (daConta === caixinhas && !dados.encerrada && dados.cobranca) cobrancasDaTurma.push([dados.cobranca, dados.turma])
        }
      }
      for (let i = 0; i < escritas.length; i += 200) {
        const lote = writeBatch(db)
        for (const [ref, valor] of escritas.slice(i, i + 200)) lote.set(ref, valor)
        for (const ref of marcar.slice(i, i + 200)) lote.update(ref, { naTurma: true })
        await lote.commit()
      }
      // a cobrança da caixinha guarda a turma: qualquer organizador confirma quem pagou
      for (const [codigo, turma] of cobrancasDaTurma) await updateDoc(doc(db, 'cobrancas', codigo), { turma }).catch(() => null)
    })()
    copia.catch((erro) => { console.error('Não deu para levar o caixa para a turma', erro); copiasDoCaixa.delete(chave) })
    copiasDoCaixa.set(chave, copia)
    return copia
  }
  /**
   * Junta a coleção da conta com a mesma coleção de cada turma que a conta organiza (seção 34). Da conta, só o que não
   * é de uma dessas turmas (o que é já foi copiado para ela). Do mais novo ao mais antigo.
   */
  function ouvirDaContaEDasTurmas<T extends { id: string; turma?: string | null; data: number }>(
    daConta: (dono: string) => ReturnType<typeof collection>, daTurma: (turma: string) => ReturnType<typeof collection>,
    aoMudar: (itens: T[]) => void, aoErro?: (e: Error) => void,
  ) {
    let daContaAgora: T[] | null = null
    let organizo: Set<string> | null = null
    const dasTurmas = new Map<string, T[]>()
    const paradas = new Map<string, () => void>()
    const avisar = () => {
      if (!daContaAgora || !organizo) return
      const turmas = organizo
      const todas = [...dasTurmas.values()].flat()
      const vistas = new Set(todas.map((item) => item.id))
      aoMudar([...todas, ...daContaAgora.filter((item) => !vistas.has(item.id) && !(item.turma && turmas.has(item.turma)))].sort((a, b) => b.data - a.data))
    }
    const pararConta = ouvirDoPerfil<T>(daConta, (itens) => { daContaAgora = itens; avisar() }, aoErro)
    const pararTurmas = ouvirTurmasQueOrganizo((turmas) => {
      const ids = new Set((turmas ?? []).map((turma) => turma.id))
      organizo = ids
      const dono = auth.currentUser?.uid
      if (dono && ids.size) void copiarCaixaParaAsTurmas(dono, [...ids]).catch(() => null)
      for (const [id, parar] of paradas) if (!ids.has(id)) { parar(); paradas.delete(id); dasTurmas.delete(id) }
      for (const id of ids) {
        if (paradas.has(id)) continue
        paradas.set(id, onSnapshot(daTurma(id), (s) => {
          dasTurmas.set(id, s.docs.map((d) => ({ ...(d.data() as object), turma: id, id: d.id }) as T))
          avisar()
        }, () => null))
      }
      avisar()
    })
    return () => { pararConta(); pararTurmas(); paradas.forEach((parar) => parar()) }
  }
  /** Onde gravar o que é de uma turma: na turma, se a conta organiza; senão, na conta. */
  const daTurmaOuDaConta = (turma: string | null | undefined, daTurma: (turma: string) => ReturnType<typeof collection>, daConta: ReturnType<typeof collection>) =>
    (turma && turmasQueOrganizo.has(turma) ? daTurma(turma) : daConta)

  /** Acompanha as turmas que a conta organiza (vazio sem login ou anônimo). */
  function ouvirTurmasQueOrganizo(aoMudar: (turmas: Turma[] | null) => void) {
    let parar = () => {}
    let dono: string | null | undefined
    const pararAuth = onIdTokenChanged(auth, (u) => {
      const agora = u && !u.isAnonymous ? u.uid : null
      if (agora === dono) return
      dono = agora
      parar()
      parar = () => {}
      if (!agora) { aoMudar([]); return }
      let vivo = true
      parar = () => { vivo = false }
      // primeiro a migração (sem ela, quem tinha turma via a lista vazia); sem internet, ouve assim mesmo
      void migrarTurmas(agora).catch(() => null).finally(() => {
        if (!vivo) return
        parar = onSnapshot(query(collection(db, 'turmas'), where('organizadores', 'array-contains', agora)), (s) => {
          const lista = s.docs.map((d) => ({ ...(d.data() as Omit<Turma, 'id'>), id: d.id })).sort((a, b) => a.criadaEm - b.criadaEm)
          turmasQueOrganizo = new Set(lista.map((turma) => turma.id))
          aoMudar(lista)
        }, () => aoMudar(null))
      })
    })
    return () => { pararAuth(); parar() }
  }

  /** Acompanha uma coleção do perfil de quem está logado (refaz ao entrar/sair; vazio sem login). */
  function ouvirDoPerfil<T>(colecao: (dono: string) => ReturnType<typeof collection>, aoMudar: (itens: T[]) => void, aoErro?: (e: Error) => void) {
    let parar = () => {}
    let dono: string | null | undefined
    // onIdTokenChanged também avisa quando o anônimo vira conta Google (mesmo uid)
    const pararAuth = onIdTokenChanged(auth, (u) => {
      const agora = u && !u.isAnonymous ? u.uid : null
      if (agora === dono) return
      dono = agora
      parar()
      parar = () => {}
      if (!u || u.isAnonymous) { aoMudar([]); return }
      parar = onSnapshot(query(colecao(u.uid), orderBy('data', 'desc')),
        (s) => aoMudar(s.docs.map((d) => ({ ...(d.data() as object), id: d.id }) as T)), (e) => aoErro?.(e))
    })
    return () => { pararAuth(); parar() }
  }

  /** Entra com a conta do Google ou da Apple, mantendo o que já era deste celular. */
  async function entrarComCredencial(credencial: ReturnType<typeof GoogleAuthProvider.credential>) {
    const atual = auth.currentUser
    if (!atual?.isAnonymous) { await signInWithCredential(auth, credencial); return }
    try {
      await linkWithCredential(atual, credencial) // o anônimo vira a conta: mesmo uid, nada se perde
    } catch (e) {
      // a conta já existe: entrou em outro celular (credential-already-in-use) ou o mesmo e-mail já tem conta de outro
      // jeito, com e-mail e senha (email-already-in-use / account-exists-with-different-credential). Não dá para juntar
      // com o visitante: troca para a conta. Com o Google, o Firebase aceita (o Google é o dono do Gmail).
      const codigo = (e as { code?: string }).code
      if (codigo === 'auth/credential-already-in-use' || codigo === 'auth/email-already-in-use' || codigo === 'auth/account-exists-with-different-credential') {
        await signInWithCredential(auth, credencial)
      } else throw e
    }
  }

  /** Apaga em lotes (um lote do Firestore aceita até 500). */
  async function apagarTudo(refs: DocumentReference[]) {
    for (let i = 0; i < refs.length; i += 400) {
      const lote = writeBatch(db)
      refs.slice(i, i + 400).forEach((r) => lote.delete(r))
      await lote.commit()
    }
  }

  const torneio = (codigo: string) => doc(db, 'torneios', codigo)
  const partidas = (codigo: string) => collection(db, 'torneios', codigo, 'partidas')
  const resultados = (codigo: string) => collection(db, 'torneios', codigo, 'resultados')
  const campos = (codigo: string) => collection(db, 'torneios', codigo, 'campos')
  const cobranca = (codigo: string) => doc(db, 'cobrancas', codigo)
  const avisos = (codigo: string) => collection(db, 'cobrancas', codigo, 'avisos')
  const peladaCompartilhada = (codigo: string) => doc(db, 'peladas', codigo)
  const telas = collection(db, 'telas')
  const novaTela = () => ({ codigo: codigoDaTela(), criadaEm: Date.now() })

  return {
    nome: 'firebase',
    usuario: uid,
    ouvir(codigo, aoMudar, aoErro) {
      const dados: DadosNuvem = { base: null, partidas: [], resultados: {} }
      const prontos = new Set<string>()
      const emitir = (parte: string) => {
        prontos.add(parte)
        if (prontos.size === 3) aoMudar({ ...dados })
      }
      const erro = (e: Error) => aoErro?.(e)
      const paradas: (() => void)[] = []
      logado.then(() => {
        paradas.push(onSnapshot(torneio(codigo), (s) => {
          dados.base = s.exists() ? baseDaNuvem(s.data()) : null
          emitir('base')
        }, erro))
        paradas.push(onSnapshot(partidas(codigo), (s) => {
          dados.partidas = s.docs.map((d) => d.data() as PartidaTorneio)
          emitir('partidas')
        }, erro))
        paradas.push(onSnapshot(resultados(codigo), (s) => {
          dados.resultados = Object.fromEntries(s.docs.map((d) => [d.id, d.data() as ResultadoJogo]))
          emitir('resultados')
        }, erro))
      }, erro)
      return () => paradas.forEach((p) => p())
    },
    async gravar(codigo, ops: Operacao[]) {
      await logado
      const lote = writeBatch(db)
      for (const op of ops) {
        if (op.tipo === 'base') lote.set(torneio(codigo), puro(baseParaNuvem(op.base)))
        else if (op.tipo === 'partida') lote.set(doc(partidas(codigo), op.partida.jogoId), puro(op.partida))
        else if (op.tipo === 'apagarPartida') lote.delete(doc(partidas(codigo), op.jogoId))
        else if (op.tipo === 'resultado') lote.set(doc(resultados(codigo), op.jogoId), puro(op.resultado))
        else lote.delete(doc(resultados(codigo), op.jogoId))
      }
      // sem internet a promessa só termina quando sincronizar; a mudança já vale no celular
      lote.commit().catch((e) => console.error('Não deu para gravar o torneio na nuvem', e))
    },
    async existe(codigo) {
      await logado
      return (await getDoc(torneio(codigo))).exists()
    },
    async apagar(codigo) {
      await logado
      // a carta de quem jogou fica (cartas/{conta}/torneios: é do jogador, não do torneio)
      // o bolão vai junto: os palpites de cada jogo (pelo nome de cada participante), os do torneio e quem entrou
      const base = await getDoc(torneio(codigo)).catch(() => null)
      const codigoDoBolao = base?.data()?.codigoDoBolao as string | undefined
      if (codigoDoBolao) await deleteDoc(doc(db, 'codigosDoBolao', codigoDoBolao)).catch(() => null)
      const jogos = ((base?.data()?.jogos ?? []) as { id: string }[]).map((jogo) => jogo.id)
      const quem = (await getDocs(participantesDoBolao(codigo)).catch(() => null))?.docs.map((participante) => participante.id) ?? []
      for (const conta of quem) {
        for (const jogo of jogos) await deleteDoc(doc(palpitesDoJogo(codigo, jogo), conta)).catch(() => null)
        await deleteDoc(doc(palpitesDoTorneio(codigo), conta)).catch(() => null)
      }
      for (const sub of [partidas(codigo), resultados(codigo), campos(codigo), pedidosDoTorneio(codigo), participantesDoBolao(codigo), sistemaDoTorneio(codigo)]) {
        for (const d of (await getDocs(sub)).docs) await deleteDoc(d.ref)
      }
      await deleteDoc(torneio(codigo))
      // o do organizador sai de "Meus bolões" na hora; o dos outros, quando o app deles vê que o torneio não existe mais
      const dono = await uid()
      await deleteDoc(doc(meusBoloes(dono), codigo)).catch(() => null)
    },

    // ---- campos do torneio: cada mesário trava o seu (as regras do Firebase garantem) ----
    ouvirCampos(codigo, aoMudar) {
      let parar = () => {}
      let vivo = true
      void logado.then(() => {
        if (!vivo) return
        parar = onSnapshot(campos(codigo), (s) => aoMudar(Object.fromEntries(s.docs.map((d) => [Number(d.id), d.data() as MesarioNoCampo]))))
      })
      return () => { vivo = false; parar() }
    },
    async pegarCampo(codigo, campo) {
      await logado
      const p = perfil(auth.currentUser!)
      const gravar = setDoc(doc(campos(codigo), String(campo)), { uid: p.uid, nome: p.nome ?? 'Mesário', foto: p.foto, em: Date.now() })
        .then(() => true, (e) => { if ((e as { code?: string }).code === 'permission-denied') return false; throw e })
      // sem internet a gravação só confirma quando voltar: segue com o campo e o Firebase confere depois
      return Promise.race([gravar, new Promise<boolean>((r) => setTimeout(() => r(true), 5000))])
    },
    async soltarCampo(codigo, campo) {
      await logado
      await deleteDoc(doc(campos(codigo), String(campo))).catch(() => null)
    },

    // ---- campo pago ----
    async publicarCobranca(codigo, dados) {
      const organizador = await uid()
      await noMaximo(setDoc(cobranca(codigo), puro({ ...dados, organizador })), ESPERA_DO_LINK)
    },
    ouvirCobranca(codigo, aoMudar, aoErro) {
      let dados: CobrancaNuvem | null = null
      let lista: Record<string, AvisoPagamento> = {}
      const prontos = new Set<string>()
      const emitir = (parte: string) => {
        prontos.add(parte)
        if (prontos.size === 2) aoMudar(dados, lista)
      }
      const erro = (e: Error) => aoErro?.(e)
      const paradas: (() => void)[] = []
      logado.then(() => {
        paradas.push(onSnapshot(cobranca(codigo), (s) => {
          dados = s.exists() ? (s.data() as CobrancaNuvem) : null
          emitir('cobranca')
        }, erro))
        paradas.push(onSnapshot(avisos(codigo), (s) => {
          lista = Object.fromEntries(s.docs.map((d) => [d.id, d.data() as AvisoPagamento]))
          emitir('avisos')
        }, erro))
      }, erro)
      return () => paradas.forEach((p) => p())
    },
    async apagarCobranca(codigo) {
      await logado
      for (const d of (await getDocs(avisos(codigo))).docs) await deleteDoc(d.ref)
      await deleteDoc(cobranca(codigo))
    },
    // ---- pelada compartilhada (as regras do Firebase conferem quem está no controle e a chave) ----
    async criarPeladaCompartilhada(codigo, dados, chave) {
      const dono = await uid()
      const inicio = { ...dados, dono, controlador: dono, nomeDoControlador: dados.nomeDoDono, encerrada: false, atualizadaEm: Date.now() }
      // o código do dia da turma (seção 28.4) já pode ter uma pelada de hoje que foi cancelada: a dona apaga e começa de novo
      const antiga = await Promise.race([getDoc(peladaCompartilhada(codigo)).catch(() => null), new Promise<null>((resolver) => setTimeout(() => resolver(null), 3000))])
      if (antiga?.exists() && antiga.data().dono === dono) await deleteDoc(peladaCompartilhada(codigo)).catch(() => null)
      // primeiro a pelada (precisa chegar ao servidor antes da chave: a regra da chave confere o dono na pelada)
      await noMaximo(setDoc(peladaCompartilhada(codigo), puro(inicio)), ESPERA_DO_LINK)
      await noMaximo(setDoc(doc(db, 'peladas', codigo, 'privado', 'chave'), { valor: chave }), ESPERA_DO_LINK)
        .catch((erro) => console.error('Não deu para guardar a chave da pelada', erro))
    },
    async publicarPeladaCompartilhada(codigo, dados) {
      await logado
      // updateDoc troca o campo `app` inteiro (setDoc com merge misturaria o estado antigo com o novo)
      updateDoc(peladaCompartilhada(codigo), puro(dados)).catch((erro) => console.error('Não deu para publicar a pelada', erro))
    },
    async assumirControleDaPelada(codigo, chave, nome) {
      const eu = await uid()
      try {
        if (chave) await setDoc(doc(db, 'peladas', codigo, 'pedidos', eu), { chave })
        await updateDoc(peladaCompartilhada(codigo), { controlador: eu, nomeDoControlador: nome })
        return true
      } catch (erro) {
        if ((erro as { code?: string }).code === 'permission-denied') return false
        throw erro
      }
    },
    async passarControleDaPelada(codigo, conta, nome) {
      await logado
      try {
        await updateDoc(peladaCompartilhada(codigo), { controlador: conta, nomeDoControlador: nome })
        return true
      } catch (erro) {
        if ((erro as { code?: string }).code === 'permission-denied') return false
        throw erro
      }
    },
    async mostrarParaATurma(codigo, dados) {
      await logado
      updateDoc(peladaCompartilhada(codigo), puro(dados)).catch((erro) => console.error('Não deu para mostrar a pelada para a turma', erro))
    },
    ouvirPeladasDaTurma(aoMudar, aoErro) {
      let parar = () => {}
      let conta: string | null | undefined
      // só quem entrou com a conta (o anônimo não é de turma nenhuma); as regras só deixam listar com o próprio uid
      const pararAuth = onIdTokenChanged(auth, (usuario) => {
        const agora = usuario && !usuario.isAnonymous ? usuario.uid : null
        if (agora === conta) return
        conta = agora
        parar()
        parar = () => {}
        if (!agora) { aoMudar([]); return }
        // só o filtro das contas (não precisa de índice novo); quem chama tira as encerradas e as abandonadas
        parar = onSnapshot(query(collection(db, 'peladas'), where('contas', 'array-contains', agora)),
          (s) => aoMudar(s.docs.map((d) => ({ ...(d.data() as PeladaCompartilhada), codigo: d.id }) as PeladaDaTurma)), (erro) => aoErro?.(erro))
      })
      return () => { pararAuth(); parar() }
    },
    // ---- telão ----
    ouvirTela(aoMudar, aoErro) {
      let parar = () => {}
      let vivo = true
      uid().then(async (meuUid) => {
        const ref = doc(telas, meuUid)
        if (!(await getDoc(ref)).exists()) await setDoc(ref, novaTela())
        if (!vivo) return
        parar = onSnapshot(ref, (s) => { if (s.exists()) aoMudar(s.data() as TelaDoTelao) }, (erro) => aoErro?.(erro))
      }).catch((erro) => aoErro?.(erro))
      return () => { vivo = false; parar() }
    },
    async novoCodigoDaTela() {
      await setDoc(doc(telas, await uid()), novaTela())
    },
    async parearTela(codigoDaTela, codigoDoTorneio, campo, nomeDoTorneio) {
      await logado
      const achadas = await getDocs(query(telas, where('codigo', '==', codigoDaTela.trim().toUpperCase()), limit(1)))
      if (achadas.empty) return false
      await updateDoc(achadas.docs[0].ref, { torneio: codigoDoTorneio, campo, nomeDoTorneio, pareadaEm: Date.now() })
      return true
    },
    ouvirPeladaCompartilhada(codigo, aoMudar, aoErro) {
      let parar = () => {}
      let vivo = true
      logado.then(() => {
        if (!vivo) return
        // com as mudanças de "chegou ao servidor": o link só funciona para os outros depois disso
        parar = onSnapshot(peladaCompartilhada(codigo), { includeMetadataChanges: true },
          (s) => aoMudar(s.exists() ? (s.data() as PeladaCompartilhada) : null, !s.metadata.hasPendingWrites && !s.metadata.fromCache), (erro) => aoErro?.(erro))
      }, (erro) => aoErro?.(erro))
      return () => { vivo = false; parar() }
    },
    async avisarPagamento(codigo, jogadorId, aviso) {
      await logado
      const ref = doc(avisos(codigo), jogadorId)
      await (aviso ? setDoc(ref, puro(aviso)) : deleteDoc(ref))
    },

    // ---- link da pelada ----
    async abrirLista(codigo, data) {
      const organizador = await uid()
      const ref = listaDaPelada(codigo)
      await noMaximo((async () => {
        // código do dia da turma (turma-aaaammdd): confere no servidor antes de gravar para não sobrescrever o dono;
        // cache local pendente não conta como existente
        if (/^[A-Za-z0-9]+-[0-9]{8}$/.test(codigo)) {
          const atual = await getDoc(ref).catch(() => null)
          if (atual?.exists() && !atual.metadata.fromCache && !atual.metadata.hasPendingWrites) return
        }
        await setDoc(ref, { organizador, data })
      })(), ESPERA_DO_LINK)
    },
    ouvirLista(codigo, aoMudar, aoErro) {
      let dados: ListaDaPelada | null = null
      let lista: ConfirmadoNaLista[] = []
      const prontos = new Set<string>()
      const emitir = (parte: string) => {
        prontos.add(parte)
        if (prontos.size === 2) aoMudar(dados, lista)
      }
      const paradas: (() => void)[] = []
      let parou = false
      void logado.then(() => {
        if (parou) return
        paradas.push(onSnapshot(listaDaPelada(codigo), (documento) => { dados = (documento.data() as ListaDaPelada | undefined) ?? null; emitir('lista') }, (erro) => aoErro?.(erro)))
        paradas.push(onSnapshot(query(confirmados(codigo), orderBy('em')), (consulta) => {
          lista = consulta.docs.map((documento) => ({ ...(documento.data() as Omit<ConfirmadoNaLista, 'id'>), id: documento.id }))
          emitir('confirmados')
        }, (erro) => aoErro?.(erro)))
      })
      return () => { parou = true; paradas.forEach((parar) => parar()) }
    },
    async confirmarNaLista(codigo, nome, comConta, goleiro) {
      const id = await uid()
      await setDoc(doc(confirmados(codigo), id), { nome, comConta, em: Date.now(), ...(goleiro && { goleiro: true }) })
    },
    async tirarDaLista(codigo, id) {
      await logado
      await deleteDoc(doc(confirmados(codigo), id))
    },
    async marcarNaFila(codigo, id) {
      await logado
      await updateDoc(doc(confirmados(codigo), id), { naFila: true })
    },
    async voltarParaConfirmados(codigo, id) {
      await logado
      await updateDoc(doc(confirmados(codigo), id), { naFila: false })
    },
    async apagarLista(codigo) {
      await logado
      for (const documento of (await getDocs(confirmados(codigo))).docs) await deleteDoc(documento.ref)
      await deleteDoc(listaDaPelada(codigo))
    },

    // ---- inscrição dos times pelo link ----
    async publicarInscricao(codigo, dados) {
      const organizador = await uid()
      await noMaximo(setDoc(inscricao(codigo), { organizador, ...dados }), ESPERA_DO_LINK)
    },
    ouvirInscricao(codigo, aoMudar, aoErro) {
      let dados: InscricaoDoTorneio | null = null
      let times: Omit<TimeInscrito, 'jogadores'>[] = []
      const jogadores = new Map<string, JogadorInscrito[]>()
      // cada time tem os jogadores numa coleção: ouve a de cada time que aparece (e para a do que sai)
      const ouvindoTime = new Map<string, () => void>()
      const prontos = new Set<string>()
      const emitir = () => {
        if (!prontos.has('inscricao') || !prontos.has('times') || times.some((time) => !jogadores.has(time.id))) return
        aoMudar(dados, times.map((time) => ({ ...time, jogadores: jogadores.get(time.id)! })))
      }
      const paradas: (() => void)[] = []
      let parou = false
      void logado.then(() => {
        if (parou) return
        paradas.push(onSnapshot(inscricao(codigo), (documento) => { dados = (documento.data() as InscricaoDoTorneio | undefined) ?? null; prontos.add('inscricao'); emitir() }, (erro) => aoErro?.(erro)))
        paradas.push(onSnapshot(query(timesInscritos(codigo), orderBy('em')), (consulta) => {
          times = consulta.docs.map((documento) => ({ ...(documento.data() as Omit<TimeInscrito, 'id' | 'jogadores'>), id: documento.id }))
          const ids = new Set(times.map((time) => time.id))
          for (const [id, parar] of ouvindoTime) if (!ids.has(id)) { parar(); ouvindoTime.delete(id); jogadores.delete(id) }
          for (const time of times) {
            if (ouvindoTime.has(time.id)) continue
            ouvindoTime.set(time.id, onSnapshot(query(jogadoresInscritos(codigo, time.id), orderBy('em')), (lista) => {
              jogadores.set(time.id, lista.docs.map((documento) => ({ ...(documento.data() as Omit<JogadorInscrito, 'id'>), id: documento.id })))
              emitir()
            }, (erro) => aoErro?.(erro)))
          }
          prontos.add('times')
          emitir()
        }, (erro) => aoErro?.(erro)))
      })
      return () => { parou = true; paradas.forEach((parar) => parar()); ouvindoTime.forEach((parar) => parar()) }
    },
    async inscreverTime(codigo, { id, ...time }) {
      const capitao = await uid()
      await setDoc(doc(timesInscritos(codigo), id), { ...time, capitao, em: Date.now() })
    },
    async mudarTimeInscrito(codigo, timeId, dados) {
      await logado
      await updateDoc(doc(timesInscritos(codigo), timeId), puro(dados))
    },
    async tirarTimeInscrito(codigo, timeId) {
      await logado
      for (const documento of (await getDocs(jogadoresInscritos(codigo, timeId))).docs) await deleteDoc(documento.ref)
      await deleteDoc(doc(timesInscritos(codigo), timeId))
    },
    async entrarNoTime(codigo, timeId, jogador) {
      const id = await uid()
      await setDoc(doc(jogadoresInscritos(codigo, timeId), id), { ...puro(jogador), em: Date.now() })
    },
    async sairDoTime(codigo, timeId, jogadorId) {
      await logado
      await deleteDoc(doc(jogadoresInscritos(codigo, timeId), jogadorId))
    },
    async pedirEsseSouEu(torneio, pedido) {
      const conta = await uid()
      const ref = doc(pedidosDoTorneio(torneio), conta)
      await (pedido ? setDoc(ref, { ...puro(pedido), em: Date.now() }) : deleteDoc(ref))
    },
    ouvirMeuPedido(torneio, aoMudar) {
      let parar = () => {}
      let parou = false
      void uid().then((conta) => {
        if (parou) return
        parar = onSnapshot(doc(pedidosDoTorneio(torneio), conta),
          (documento) => aoMudar(documento.exists() ? { ...(documento.data() as Omit<PedidoEsseSouEu, 'id'>), id: documento.id } : null), () => aoMudar(null))
      })
      return () => { parou = true; parar() }
    },
    ouvirPedidos(torneio, aoMudar) {
      let parar = () => {}
      let parou = false
      void logado.then(() => {
        if (parou) return
        parar = onSnapshot(query(pedidosDoTorneio(torneio), orderBy('em')),
          (consulta) => aoMudar(consulta.docs.map((documento) => ({ ...(documento.data() as Omit<PedidoEsseSouEu, 'id'>), id: documento.id }))), () => aoMudar([]))
      })
      return () => { parou = true; parar() }
    },
    async tirarPedido(torneio, conta) {
      await logado
      await deleteDoc(doc(pedidosDoTorneio(torneio), conta))
    },
    ouvirParticipacoes(aoMudar) {
      return ouvirDoPerfil<ParticipacaoNoTorneio>(participacoes, aoMudar)
    },
    async guardarParticipacao(id, participacao) {
      const dono = await uid()
      if (!auth.currentUser || auth.currentUser.isAnonymous) return
      const ref = doc(participacoes(dono), id)
      await (participacao ? setDoc(ref, puro(participacao)) : deleteDoc(ref))
    },

    // ---- bolão (seção 23) ----
    async entrarNoBolao(torneio, nomeDoTorneio, nome) {
      const dono = await uid()
      if (!auth.currentUser || auth.currentUser.isAnonymous) throw new Error('sem conta')
      const agora = Date.now()
      const ja = await getDoc(doc(participantesDoBolao(torneio), dono)).catch(() => null)
      // quem já estava mantém a hora em que entrou (é o último desempate do ranking)
      if (!ja?.exists()) await setDoc(doc(participantesDoBolao(torneio), dono), { nome: nome.slice(0, 40), em: agora })
      await setDoc(doc(meusBoloes(dono), torneio), { nomeDoTorneio, data: agora }, { merge: true })
    },
    ouvirMeusBoloes(aoMudar) {
      return ouvirDoPerfil<BolaoDoUsuario>(meusBoloes, aoMudar, () => aoMudar([]))
    },
    async esquecerBolao(torneio) {
      const dono = await uid()
      if (!auth.currentUser || auth.currentUser.isAnonymous) return
      await deleteDoc(doc(meusBoloes(dono), torneio))
    },
    async lembrarBolao(torneio, resumo) {
      const dono = await uid()
      if (!auth.currentUser || auth.currentUser.isAnonymous) return
      await setDoc(doc(meusBoloes(dono), torneio), puro(resumo), { merge: true })
    },
    async trocarCodigoDoBolao(torneio, novo, antigo) {
      const dono = await uid()
      if (novo) {
        // o id é o código: se outro já criou, a regra recusa (não dá para mudar o dos outros)
        const ja = await getDoc(doc(db, 'codigosDoBolao', novo)).catch(() => null)
        if (ja?.exists() && ja.data().torneio !== torneio) return false
        if (!ja?.exists()) {
          try { await setDoc(doc(db, 'codigosDoBolao', novo), { torneio, organizador: dono, em: Date.now() }) } catch { return false }
        }
      }
      if (antigo && antigo !== novo) await deleteDoc(doc(db, 'codigosDoBolao', antigo)).catch(() => null)
      return true
    },
    async torneioDoCodigo(codigo) {
      await logado
      const apelido = await getDoc(doc(db, 'codigosDoBolao', codigo)).catch(() => null)
      return apelido?.exists() ? (apelido.data().torneio as string) : codigo
    },
    ouvirParticipantesDoBolao(torneio, aoMudar) {
      let parar = () => {}
      let parou = false
      void logado.then(() => {
        if (parou) return
        parar = onSnapshot(participantesDoBolao(torneio),
          (consulta) => aoMudar(consulta.docs.map((documento) => ({ ...(documento.data() as Omit<ParticipanteDoBolao, 'uid'>), uid: documento.id }))), () => aoMudar([]))
      })
      return () => { parou = true; parar() }
    },
    async meusPalpites(torneio, jogos) {
      const dono = await uid()
      const lidos = await Promise.all(jogos.map((jogo) => getDoc(doc(palpitesDoJogo(torneio, jogo), dono)).catch(() => null)))
      const doTorneio = await getDoc(doc(palpitesDoTorneio(torneio), dono)).catch(() => null)
      const resultado: Record<string, PalpiteDoJogo> = {}
      lidos.forEach((documento, indice) => { if (documento?.exists()) resultado[jogos[indice]] = documento.data() as PalpiteDoJogo })
      return { jogos: resultado, torneio: doTorneio?.exists() ? doTorneio.data() as PalpiteDoTorneio : null }
    },
    async salvarPalpite(torneio, jogo, palpite) {
      const dono = await uid()
      const ref = doc(palpitesDoJogo(torneio, jogo), dono)
      // espera o servidor: se o jogo já começou, a regra recusa e quem chamou avisa
      await (palpite ? setDoc(ref, puro(palpite)) : deleteDoc(ref))
    },
    async salvarPalpiteDoTorneio(torneio, palpite) {
      const dono = await uid()
      await setDoc(doc(palpitesDoTorneio(torneio), dono), puro(palpite))
    },
    ouvirPalpitesDoJogo(torneio, jogo, aoMudar, aoErro) {
      let parar = () => {}
      let parou = false
      void logado.then(() => {
        if (parou) return
        parar = onSnapshot(palpitesDoJogo(torneio, jogo),
          (consulta) => aoMudar(Object.fromEntries(consulta.docs.map((documento) => [documento.id, documento.data() as PalpiteDoJogo]))), (erro) => aoErro?.(erro))
      })
      return () => { parou = true; parar() }
    },
    ouvirPalpitesDoTorneio(torneio, aoMudar, aoErro) {
      let parar = () => {}
      let parou = false
      void logado.then(() => {
        if (parou) return
        parar = onSnapshot(palpitesDoTorneio(torneio),
          (consulta) => aoMudar(Object.fromEntries(consulta.docs.map((documento) => [documento.id, documento.data() as PalpiteDoTorneio]))), (erro) => aoErro?.(erro))
      })
      return () => { parou = true; parar() }
    },

    // ---- conta e caixa ----
    ouvirPerfil(aoMudar) {
      if (!nativo()) prepararUmToque()
      return onIdTokenChanged(auth, (u) => aoMudar(u ? perfil(u) : null))
    },
    async entrarComGoogle() {
      await logado
      const atual = auth.currentUser
      // no app de loja: tela de contas do próprio celular (o Google não deixa entrar pelo navegador interno)
      const r = nativo() ? await tokenDoCelular() : await entrarComUmToque()
      if (r === 'fechou') return
      if (r === 'indisponivel') {
        // sem a folha do Google: vai para a página do Google na mesma tela e volta para o app
        const google = new GoogleAuthProvider()
        await (atual?.isAnonymous ? linkWithRedirect(atual, google) : signInWithRedirect(auth, google))
        return
      }
      await entrarComCredencial(GoogleAuthProvider.credential(r.token))
    },
    async entrarComApple() {
      await logado
      const resposta = await tokenDaApple()
      if (resposta === 'fechou') return
      await entrarComCredencial(credencialDaApple(resposta))
      // a Apple só manda o nome no primeiro login: guarda na conta (sem ele, o app pergunta como a pessoa quer aparecer)
      const usuario = auth.currentUser
      if (usuario && !usuario.displayName && resposta.nome) {
        await updateProfile(usuario, { displayName: resposta.nome })
        await usuario.getIdToken(true) // avisa a tela do nome novo
      }
    },
    async entrarComEmail(email, senha) {
      await logado
      await signInWithEmailAndPassword(auth, email, senha)
    },
    async redefinirSenha(email) {
      // o servidor manda o e-mail com a cara do Dois ou Dez, pelo Zoho (seção 30); se ele falhar, vai o e-mail padrão do Firebase
      try {
        await logado
        const pedirSenhaNova = await funcaoDoServidor<{ email: string }, { ok: boolean }>('pedirSenhaNova')
        await pedirSenhaNova({ email: email.trim() })
        return
      } catch (erro) {
        if ((erro as { code?: string }).code === 'functions/invalid-argument') throw Object.assign(new Error('e-mail inválido'), { code: 'auth/invalid-email' })
        console.error('Não deu para pedir a senha nova pelo servidor; vai o e-mail padrão', erro)
      }
      auth.languageCode = 'pt-BR' // o e-mail do Firebase sai em português
      await sendPasswordResetEmail(auth, email)
    },
    async criarContaComEmail(email, senha, nome) {
      await logado
      const atual = auth.currentUser
      // o anônimo vira a conta nova (mesmo uid: o que já era deste celular continua); se não der, cria do zero
      const { user } = atual?.isAnonymous
        ? await linkWithCredential(atual, EmailAuthProvider.credential(email, senha))
        : await createUserWithEmailAndPassword(auth, email, senha)
      // o nome aparece no app e para os mesários (sem ele, apareceria o e-mail)
      await updateProfile(user, { displayName: nome })
      await user.getIdToken(true) // avisa a tela do nome novo
    },
    async sair() {
      // no app, sai também da conta do celular (na próxima vez dá para escolher outra)
      if (nativo()) await import('@capacitor-firebase/authentication').then(({ FirebaseAuthentication }) => FirebaseAuthentication.signOut()).catch(() => null)
      await signOut(auth)
      await signInAnonymously(auth)
    },
    ouvirCaixa(aoMudar, aoErro) {
      return ouvirDaContaEDasTurmas<Lancamento>(caixa, caixaDaTurma, aoMudar, aoErro)
    },
    ouvirCarta(aoMudar) {
      return ouvirDoPerfil<PeladaDaCarta>(peladasDaCarta, aoMudar)
    },
    ouvirCartaDosTorneios(aoMudar) {
      return ouvirDoPerfil<TorneioDaCarta>(torneiosDaCarta, aoMudar)
    },
    ouvirDadosDoJogador(aoMudar) {
      const vazio = { foto: null, apelido: null }
      let parar = () => {}
      const pararDeOuvirLogin = auth.onAuthStateChanged((usuario) => {
        parar()
        parar = () => {}
        if (!usuario || usuario.isAnonymous) { aoMudar(vazio); return }
        parar = onSnapshot(doc(db, 'perfis', usuario.uid), (documento) => {
          const dados = documento.data()
          aoMudar({ foto: (dados?.foto as string | undefined) ?? null, apelido: (dados?.apelido as string | undefined) ?? null, fotoRemovida: dados?.fotoRemovida === true })
        }, () => aoMudar(vazio))
      })
      return () => { parar(); pararDeOuvirLogin() }
    },
    async fotosDasContas(contas) {
      await logado
      const lidas = await Promise.all(contas.map(async (conta) => [conta, (await getDoc(doc(db, 'perfis', conta)).catch(() => null))?.data()?.foto as string | undefined] as const))
      return Object.fromEntries(lidas.flatMap(([conta, foto]) => (foto ? [[conta, foto] as const] : [])))
    },
    async salvarDadosDoJogador(dados) {
      const dono = auth.currentUser?.uid
      if (!dono) return
      const { fotoRemovida: _ignorado, ...escolhidos } = dados
      const campos = Object.fromEntries(Object.entries(escolhidos).map(([campo, valor]) => [campo, valor ?? deleteField()]))
      if ('foto' in escolhidos) campos.fotoRemovida = deleteField() // foto nova: some o aviso da removida
      await setDoc(doc(db, 'perfis', dono), { ...campos, atualizadaEm: Date.now() }, { merge: true })
    },
    async lancarNoCaixa(lancamentos) {
      const dono = await uid()
      // o da turma que a conta organiza vai para o caixa da turma (seção 34); com id (pagamento de caixinha), o mesmo
      // pagamento lançado por dois organizadores fica um só
      for (const { id, ...lancamento } of lancamentos) {
        const destino = daTurmaOuDaConta(lancamento.turma, caixaDaTurma, caixa(dono))
        void (id ? setDoc(doc(destino, id), puro(lancamento)) : addDoc(destino, puro(lancamento)))
      }
    },
    async apagarLancamento(lancamento) {
      const dono = await uid()
      await deleteDoc(doc(daTurmaOuDaConta(lancamento.turma, caixaDaTurma, caixa(dono)), lancamento.id))
    },
    ouvirCaixinhas(aoMudar, aoErro) {
      return ouvirDaContaEDasTurmas<Caixinha>(caixinhas, caixinhasDaTurma, aoMudar, aoErro)
    },
    async salvarCaixinha(caixinha) {
      const dono = await uid()
      const { id, ...dados } = caixinha
      await setDoc(doc(daTurmaOuDaConta(caixinha.turma, caixinhasDaTurma, caixinhas(dono)), id), puro(dados))
    },
    // o histórico (seção 33): o das turmas que a conta organiza e o da própria conta (peladas sem turma e as de antes
    // da migração; a mesma pelada nos dois lugares aparece uma vez só)
    ouvirHistorico(aoMudar, aoErro) {
      let daConta: PeladaNoHistorico[] | null = null
      const dasTurmas = new Map<string, PeladaNoHistorico[]>()
      const paradas = new Map<string, () => void>()
      const avisar = () => {
        if (!daConta) return
        const todas = [...dasTurmas.values()].flat()
        const vistas = new Set(todas.map((pelada) => pelada.id))
        aoMudar([...todas, ...daConta.filter((pelada) => !vistas.has(pelada.id))].sort((a, b) => b.data - a.data))
      }
      const pararConta = ouvirDoPerfil<PeladaNoHistorico>(historico, (peladas) => { daConta = peladas; avisar() }, aoErro)
      const pararTurmas = ouvirTurmasQueOrganizo((turmas) => {
        const ids = new Set((turmas ?? []).map((turma) => turma.id))
        for (const [id, parar] of paradas) if (!ids.has(id)) { parar(); paradas.delete(id); dasTurmas.delete(id) }
        for (const id of ids) {
          if (paradas.has(id)) continue
          paradas.set(id, onSnapshot(historicoDaTurma(id), (s) => {
            dasTurmas.set(id, s.docs.map((d) => ({ ...(d.data() as PeladaGuardada), id: d.id })))
            avisar()
          }, () => null))
        }
        avisar()
      })
      return () => { pararConta(); pararTurmas(); paradas.forEach((parar) => parar()) }
    },
    async guardarPelada(pelada) {
      const dono = await uid()
      // a pelada de uma turma que esta conta organiza vai para o histórico da turma (todos os organizadores veem)
      const destino = pelada.turma && turmasQueOrganizo.has(pelada.turma) ? historicoDaTurma(pelada.turma) : historico(dono)
      void addDoc(destino, puro(pelada)) // sem internet, sobe quando a conexão voltar
    },

    // ---- turmas (compartilhadas entre os organizadores; PLANO.md, seção 33) ----
    ouvirTurmas(aoMudar) {
      // erro ao ouvir (sem permissão, sem internet): não mostra lista vazia (ela levaria a criar "Minha pelada" de novo)
      return ouvirTurmasQueOrganizo((turmas) => { if (turmas) aoMudar(turmas) })
    },
    async criarTurma(nome) {
      const dono = await uid()
      const ref = doc(collection(db, 'turmas'))
      const nomeDoDono = auth.currentUser ? perfil(auth.currentUser).nome : null
      turmasQueOrganizo.add(ref.id)
      void setDoc(ref, puro({ nome, criadaEm: Date.now(), dono, organizadores: [dono], nomesDosOrganizadores: { [dono]: nomeDoDono } })) // sem internet, sobe quando voltar
      return ref.id
    },
    ouvirJogadoresDaTurma(turma, aoMudar) {
      return onSnapshot(jogadoresDaTurma(turma),
        (s) => aoMudar(s.docs.map((d) => ({ ...(d.data() as Omit<JogadorDaTurma, 'id'>), id: d.id }))), () => aoMudar([]))
    },
    async registrarPeladaNaTurma(turma, jogadores, data) {
      await logado
      const lote = writeBatch(db)
      for (const j of jogadores) {
        lote.set(doc(jogadoresDaTurma(turma), j.id), { nome: j.nome, peladas: increment(1), ultimaPelada: data, ...(j.conta && { conta: j.conta }) }, { merge: true })
      }
      void lote.commit().then(() => atualizarAgenda(turma)).catch((e) => console.error('Não deu para atualizar a turma', e))
    },
    async importarTurma(turma, jogadores, peladas) {
      const dono = await uid()
      const lote = writeBatch(db)
      for (const { id, ...j } of jogadores) lote.set(doc(jogadoresDaTurma(turma), id), puro(j))
      // as peladas antigas passam para o histórico da turma (o mesmo id: na lista, aparecem uma vez só)
      for (const p of peladas) {
        const antiga = (await getDoc(doc(historico(dono), p)).catch(() => null))?.data()
        if (antiga) lote.set(doc(historicoDaTurma(turma), p), { ...antiga, turma })
      }
      await lote.commit()
      void atualizarAgenda(turma).catch(() => null)
    },
    async editarTurma(turma, dados, nomeDoDono) {
      const eu = await uid()
      const atual = (await getDoc(turmaCompartilhada(turma)).catch(() => null))?.data() as Omit<Turma, 'id'> | undefined
      // o nome de quem edita fica atualizado na lista de organizadores
      await setDoc(turmaCompartilhada(turma), puro({ ...dados, ...(nomeDoDono && atual?.organizadores?.includes(eu) && { nomesDosOrganizadores: { [eu]: nomeDoDono } }) }), { merge: true })
      await atualizarAgenda(turma, dados)
    },
    async convidarOrganizador(turma, conta, nome) {
      await logado
      await updateDoc(turmaCompartilhada(turma), { organizadores: arrayUnion(conta), [`nomesDosOrganizadores.${conta}`]: nome })
    },
    async tirarOrganizador(turma, conta) {
      await logado
      await updateDoc(turmaCompartilhada(turma), { organizadores: arrayRemove(conta), [`nomesDosOrganizadores.${conta}`]: deleteField() })
      if (conta === auth.currentUser?.uid) turmasQueOrganizo.delete(turma)
    },
    async passarOrganizacao(turma, conta) {
      await logado
      await updateDoc(turmaCompartilhada(turma), { dono: conta })
      // a agenda que a turma vê passa a ser do novo dono (a regra confere com a turma)
      await atualizarAgenda(turma).catch(() => null)
    },
    async comecarPeladaDaTurma(turma, aparelho) {
      await logado
      try {
        const comecar = await funcaoDoServidor<{ turma: string | null; aparelho: string }, ComecoDaPelada>('comecarPeladaDaTurma')
        return (await comecar({ turma, aparelho })).data
      } catch (erro) {
        // sem internet (ou o servidor fora): não trava a pelada, como no resto do plano
        console.error('Não deu para conferir as peladas grátis', erro)
        return { ok: true }
      }
    },
    ouvirAgendas(aoMudar, aoErro) {
      let parar = () => {}
      let conta: string | null | undefined
      const pararAuth = onIdTokenChanged(auth, (usuario) => {
        const agora = usuario && !usuario.isAnonymous ? usuario.uid : null
        if (agora === conta) return
        conta = agora
        parar()
        parar = () => {}
        if (!agora) { aoMudar([]); return }
        parar = onSnapshot(query(collection(db, 'agendas'), where('contas', 'array-contains', agora)),
          (s) => aoMudar(s.docs.map((d) => ({ ...(d.data() as Omit<AgendaDaTurma, 'turma'>), turma: d.id }))), (erro) => aoErro?.(erro))
      })
      return () => { pararAuth(); parar() }
    },
    async abrirListaDoDia(codigo, organizador, data) {
      await logado
      const ref = listaDaPelada(codigo)
      // tocar na pelada de hoje esperava o servidor (ler e gravar) antes de abrir: com sinal fraco, segundos parado
      await semTravar((async () => {
        if ((await getDoc(ref).catch(() => null))?.exists()) return
        await setDoc(ref, { organizador, data })
      })(), 2500)
    },
    // ---- plano pago: o plano só o servidor grava; os contadores só sobem de 1 em 1 (regras) ----
    ouvirPlano(aparelho, aoMudar) {
      const dados: DadosDoPlano = { plano: null, contadores: null, aparelho: null, config: null }
      const avisar = () => aoMudar({ ...dados })
      let parar: (() => void)[] = []
      let vivo = true
      void uid().then((dono) => {
        if (!vivo) return
        // sem permissão ou sem internet: fica null (o app não trava ninguém sem saber)
        const ouvirDoc = <T,>(ref: ReturnType<typeof doc>, guardar: (v: T | undefined) => void) =>
          onSnapshot(ref, (s) => { guardar(s.data() as T | undefined); avisar() }, () => {})
        parar = [
          ouvirDoc<Plano>(doc(db, 'planos', dono), (v) => { dados.plano = { ...PLANO_VAZIO, ...v } }),
          ouvirDoc<Contadores>(doc(db, 'contadores', dono), (v) => { dados.contadores = { ...CONTADORES_ZERADOS, ...v } }),
          ouvirDoc<{ peladas: number }>(doc(db, 'aparelhos', aparelho), (v) => { dados.aparelho = v?.peladas ?? 0 }),
          ouvirDoc<{ ativa: boolean }>(doc(db, 'config', 'cobranca'), (v) => { dados.config = { ativa: v?.ativa === true } }),
        ]
      })
      return () => { vivo = false; parar.forEach((f) => f()) }
    },
    async versaoMinima() {
      const dados = (await getDoc(doc(db, 'config', 'app')).catch(() => null))?.data() as { versaoMinima?: unknown } | undefined
      return typeof dados?.versaoMinima === 'string' ? dados.versaoMinima : null
    },
    async contarUso(tipo, aparelho) {
      const dono = await uid()
      // sem internet, sobe quando a conexão voltar
      void setDoc(doc(db, 'contadores', dono), { [tipo]: increment(1) }, { merge: true }).catch((e) => console.error('Não deu para contar', e))
      if (tipo === 'peladas') void setDoc(doc(db, 'aparelhos', aparelho), { peladas: increment(1) }, { merge: true }).catch(() => {})
    },

    idDaConta: () => uid(),

    async usarCreditoDeTorneio() {
      await logado
      const usar = await funcaoDoServidor<void, { ok: boolean }>('usarCreditoDeTorneio')
      return (await usar()).data.ok
    },
    async registrarNaCarta(data, turma, jogadores) {
      await logado
      if (!jogadores.length) return
      await (await funcaoDoServidor('registrarPeladaNaCarta'))({ data, turma, jogadores })
    },
    async registrarTorneioNaCarta(codigo, nome, data, jogadores) {
      await logado
      await (await funcaoDoServidor('registrarTorneioNaCarta'))({ codigo, nome, data, jogadores })
    },
    ouvirTorneiosEncerrados(aoMudar, aoErro) {
      return ouvirDoPerfil<TorneioNoHistorico>(torneiosEncerrados, aoMudar, aoErro)
    },
    async registrarTorneioNoHistorico(codigo, resumo) {
      await logado
      await (await funcaoDoServidor('registrarTorneioNoHistorico'))({ codigo, resumo: puro(resumo) })
    },
    async guardarTorneioEncerrado(id, resumo) {
      const dono = await uid()
      if (!auth.currentUser || auth.currentUser.isAnonymous) return
      await setDoc(doc(torneiosEncerrados(dono), id), { ...puro(resumo), organizador: dono })
    },
    async denunciarFoto(conta, motivo) {
      await logado
      await (await funcaoDoServidor('denunciarFoto'))({ conta, motivo })
    },
    ouvirBloqueadas(aoMudar) {
      let parar = () => {}
      let dono: string | null | undefined
      const pararAuth = onIdTokenChanged(auth, (u) => {
        const agora = u && !u.isAnonymous ? u.uid : null
        if (agora === dono) return
        dono = agora
        parar()
        parar = () => {}
        if (!agora) return
        parar = onSnapshot(contasBloqueadas(agora), (resultado) => {
          // vazio só no cache (ainda não falou com o servidor) não quer dizer que não bloqueou ninguém
          if (resultado.empty && resultado.metadata.fromCache) return
          aoMudar(agora, resultado.docs.map((documento) => ({ nome: '', data: 0, ...(documento.data() as object), id: documento.id })))
        }, () => {})
      })
      return () => { pararAuth(); parar() }
    },
    async bloquearConta({ id, nome, data }) {
      await setDoc(doc(contasBloqueadas(await uid()), id), { nome, data })
    },
    async desbloquearConta(conta) {
      await deleteDoc(doc(contasBloqueadas(await uid()), conta))
    },
    async retirarDaCarta(data, contas) {
      await logado
      if (!contas.length) return
      await (await funcaoDoServidor('retirarPeladaDaCarta'))({ data, contas })
    },

    async removerTurma(turma, peladas) {
      const dono = await uid()
      const refs = async (colecao: ReturnType<typeof collection>) => (await getDocs(colecao).catch(() => null))?.docs.map((d) => d.ref as DocumentReference) ?? []
      // a antiga (se ainda existe na conta) também sai: senão a migração não traz de volta, mas fica lixo
      const antiga = (await getDoc(doc(turmasAntigas(dono), turma)).catch(() => null))?.exists()
      await apagarTudo([
        ...await refs(jogadoresDaTurma(turma)),
        ...await refs(historicoDaTurma(turma)),
        ...await refs(caixaDaTurma(turma)),
        ...await refs(caixinhasDaTurma(turma)),
        ...peladas.map((p) => doc(historico(dono), p)),
        ...(antiga ? [...await refs(jogadoresAntigos(dono, turma)), doc(turmasAntigas(dono), turma)] : []),
        // a agenda só existe se a turma tinha dia e hora (apagar o que não existe a regra não deixa)
        ...((await getDoc(agenda(turma)).catch(() => null))?.exists() ? [agenda(turma)] : []),
        turmaCompartilhada(turma),
      ])
      turmasQueOrganizo.delete(turma)
    },

    async excluirConta(senha) {
      await logado
      const u = auth.currentUser
      if (!u || u.isAnonymous) return
      // o Google só deixa apagar a conta com login recente: confirma a conta antes de apagar qualquer dado
      let codigoDaApple: string | null = null
      if (senha !== undefined) await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email ?? '', senha))
      else if (perfil(u).comApple) {
        // a Apple sempre confirma a conta: o código que ela devolve serve para cancelar a autorização no fim
        const resposta = await tokenDaApple(true)
        if (resposta === 'fechou') throw new Error('cancelou')
        await reauthenticateWithCredential(u, credencialDaApple(resposta))
        codigoDaApple = resposta.codigoDeAutorizacao
      } else if (Date.now() - Date.parse(u.metadata.lastSignInTime ?? '') > 4 * 60_000) {
        const r = nativo() ? await tokenDoCelular() : await entrarComUmToque()
        if (r === 'fechou') throw new Error('cancelou')
        if (r === 'indisponivel') await reauthenticateWithPopup(u, new GoogleAuthProvider())
        else await reauthenticateWithCredential(u, GoogleAuthProvider.credential(r.token))
      }
      const dono = u.uid
      const docs = async (q: Parameters<typeof getDocs>[0]) => (await getDocs(q)).docs.map((d) => d.ref as DocumentReference)
      const refs: DocumentReference[] = [...await docs(caixa(dono)), ...await docs(caixinhas(dono)), ...await docs(historico(dono)), ...await docs(participacoes(dono)), ...await docs(torneiosEncerrados(dono)), ...await docs(contasBloqueadas(dono)), doc(db, 'perfis', dono)]
      for (const t of await docs(turmasAntigas(dono))) refs.push(...await docs(jogadoresAntigos(dono, t.id)), t)
      // as turmas compartilhadas (seção 33): com outros organizadores, a turma fica com eles (passa a organização
      // antes de sair); sozinho, ela sai inteira
      for (const turma of (await getDocs(query(collection(db, 'turmas'), where('organizadores', 'array-contains', dono)))).docs) {
        const dados = turma.data() as Omit<Turma, 'id'>
        const outros = (dados.organizadores ?? []).filter((conta) => conta !== dono)
        if (outros.length) {
          if (dados.dono === dono) { await updateDoc(turma.ref, { dono: outros[0] }); await atualizarAgenda(turma.id).catch(() => null) }
          await updateDoc(turma.ref, { organizadores: arrayRemove(dono), [`nomesDosOrganizadores.${dono}`]: deleteField() })
          continue
        }
        refs.push(...await docs(jogadoresDaTurma(turma.id)), ...await docs(historicoDaTurma(turma.id)), ...await docs(caixaDaTurma(turma.id)), ...await docs(caixinhasDaTurma(turma.id)))
        if ((await getDoc(agenda(turma.id)).catch(() => null))?.exists()) refs.push(agenda(turma.id))
        refs.push(turma.ref as DocumentReference)
      }
      // bolão: os palpites dele nos torneios dos outros (os jogos vêm da base do torneio)
      const jogosDoTorneio = async (torneio: string) => {
        const base = await getDoc(doc(db, 'torneios', torneio)).catch(() => null)
        return ((base?.data()?.jogos ?? []) as { id: string }[]).map((jogo) => jogo.id)
      }
      for (const bolao of await docs(meusBoloes(dono))) {
        for (const jogo of await jogosDoTorneio(bolao.id)) refs.push(doc(palpitesDoJogo(bolao.id, jogo), dono))
        refs.push(doc(palpitesDoTorneio(bolao.id), dono), doc(participantesDoBolao(bolao.id), dono), bolao)
      }
      for (const t of await docs(query(collection(db, 'torneios'), where('nuvem.organizador', '==', dono)))) {
        for (const sub of [partidas(t.id), resultados(t.id), campos(t.id), pedidosDoTorneio(t.id), participantesDoBolao(t.id), sistemaDoTorneio(t.id)]) refs.push(...await docs(sub))
        // os palpites dos jogos que não começaram ninguém lista (nem o organizador): vão pelo nome de cada participante
        const quem = (await getDocs(participantesDoBolao(t.id)).catch(() => null))?.docs.map((participante) => participante.id) ?? []
        for (const conta of quem) {
          for (const jogo of await jogosDoTorneio(t.id)) refs.push(doc(palpitesDoJogo(t.id, jogo), conta))
          refs.push(doc(palpitesDoTorneio(t.id), conta))
        }
        refs.push(t)
      }
      refs.push(...await docs(query(collection(db, 'codigosDoBolao'), where('organizador', '==', dono))))
      for (const c of await docs(query(collection(db, 'cobrancas'), where('organizador', '==', dono)))) refs.push(...await docs(avisos(c.id)), c)
      for (const lista of await docs(query(collection(db, 'listas'), where('organizador', '==', dono)))) refs.push(...await docs(confirmados(lista.id)), lista)
      for (const link of await docs(query(collection(db, 'inscricoes'), where('organizador', '==', dono)))) {
        for (const time of await docs(timesInscritos(link.id))) refs.push(...await docs(jogadoresInscritos(link.id, time.id)), time)
        refs.push(link)
      }
      await apagarTudo(refs)
      // os contadores de uso (sem nome nem e-mail) e o plano comprado ficam (PLANO.md, seção 14)
      if (codigoDaApple) {
        // tira o Dois ou Dez da lista de apps que usam a conta da Apple (a Apple exige); se falhar, a exclusão continua
        await import('@capacitor-firebase/authentication').then(({ FirebaseAuthentication }) => FirebaseAuthentication.revokeAccessToken({ token: codigoDaApple })).catch(() => null)
      }
      await deleteUser(u)
      if (nativo()) await import('@capacitor-firebase/authentication').then(({ FirebaseAuthentication }) => FirebaseAuthentication.signOut()).catch(() => null)
      await signInAnonymously(auth)
    },
  }
}
