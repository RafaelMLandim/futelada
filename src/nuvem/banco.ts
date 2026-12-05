// O banco (Firestore) por trás da nuvem, com duas implementações (PLANO.md, seção 36):
// - web: o SDK do Firebase para navegador (site e Android), como sempre foi;
// - nativa: no app do iPhone, o SDK nativo do Firestore pelo plugin @capacitor-firebase/firestore. O motor do Safari
//   (WebKit), que todo app de iPhone é obrigado a usar, segura as respostas do Firestore e chegou a deixar gravações
//   presas para sempre (a lista do link que nunca chegou ao servidor). O SDK nativo conversa com o servidor sem passar
//   por ele.
// As funções têm os mesmos nomes e jeitos de usar das do SDK web (doc, collection, getDoc, onSnapshot…), para o resto
// da nuvem não precisar saber qual das duas está rodando.

import {
  arrayRemove as arrayRemoveWeb, arrayUnion as arrayUnionWeb, collection as collectionWeb, deleteDoc as deleteDocWeb,
  deleteField as deleteFieldWeb, doc as docWeb, getDoc as getDocWeb, getDocs as getDocsWeb, increment as incrementWeb, limit as limitWeb,
  onSnapshot as onSnapshotWeb, orderBy as orderByWeb, query as queryWeb, setDoc as setDocWeb, updateDoc as updateDocWeb, where as whereWeb,
  writeBatch as writeBatchWeb, type DocumentSnapshot as FotoWeb, type Firestore, type Query, type QueryConstraint, type SnapshotMetadata,
} from 'firebase/firestore'

// ---- referências (só caminhos: não falam com o servidor) ----

/** O banco: o primeiro argumento de doc() e collection(), como no SDK web. */
export type Banco = { readonly banco: true }
export type DocumentReference = { readonly tipo: 'documento'; readonly path: string; readonly id: string }
export type CollectionReference = { readonly tipo: 'colecao'; readonly path: string; readonly id: string }
type Filtro = { campo: string; operador: Operador; valor: unknown }
type Ordem = { campo: string; direcao: 'asc' | 'desc' }
export type Consulta = { readonly tipo: 'consulta'; readonly colecao: CollectionReference; readonly filtros: Filtro[]; readonly ordens: Ordem[]; readonly limite: number | null }
type Restricao = { filtro: Filtro } | { ordem: Ordem } | { limite: number }
type Operador = '<' | '<=' | '==' | '>=' | '>' | '!=' | 'array-contains' | 'array-contains-any' | 'in' | 'not-in'

export const BANCO: Banco = { banco: true }

const juntar = (base: string, segmentos: string[]) => [base, ...segmentos].filter(Boolean).join('/')
const ultimo = (caminho: string) => caminho.slice(caminho.lastIndexOf('/') + 1)

/** Um id novo, do mesmo jeito do Firestore (20 letras e números). */
function idNovo(): string {
  const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(20)), (numero) => letras[numero % letras.length]).join('')
}

export function doc(base: Banco | CollectionReference, ...segmentos: string[]): DocumentReference {
  // doc(colecao) sem id: um documento novo com id sorteado
  const partes = 'tipo' in base && !segmentos.length ? [idNovo()] : segmentos
  const path = juntar('tipo' in base ? base.path : '', partes)
  return { tipo: 'documento', path, id: ultimo(path) }
}
export function collection(base: Banco | DocumentReference, ...segmentos: string[]): CollectionReference {
  const path = juntar('tipo' in base ? base.path : '', segmentos)
  return { tipo: 'colecao', path, id: ultimo(path) }
}
export const where = (campo: string, operador: Operador, valor: unknown): Restricao => ({ filtro: { campo, operador, valor } })
export const orderBy = (campo: string, direcao: 'asc' | 'desc' = 'asc'): Restricao => ({ ordem: { campo, direcao } })
export const limit = (limite: number): Restricao => ({ limite })
export function query(colecao: CollectionReference | Consulta, ...restricoes: Restricao[]): Consulta {
  const base: Consulta = colecao.tipo === 'consulta' ? colecao : { tipo: 'consulta', colecao, filtros: [], ordens: [], limite: null }
  return {
    ...base,
    filtros: [...base.filtros, ...restricoes.flatMap((restricao) => ('filtro' in restricao ? [restricao.filtro] : []))],
    ordens: [...base.ordens, ...restricoes.flatMap((restricao) => ('ordem' in restricao ? [restricao.ordem] : []))],
    limite: restricoes.reduce<number | null>((atual, restricao) => ('limite' in restricao ? restricao.limite : atual), base.limite),
  }
}

// ---- valores especiais (no formato de marcador do plugin; a web converte para os do SDK) ----

type Marcador =
  | { __type__: 'arrayUnion'; elements: unknown[] } | { __type__: 'arrayRemove'; elements: unknown[] }
  | { __type__: 'increment'; operand: number } | { __type__: 'delete' }
export const arrayUnion = (...elements: unknown[]): Marcador => ({ __type__: 'arrayUnion', elements })
export const arrayRemove = (...elements: unknown[]): Marcador => ({ __type__: 'arrayRemove', elements })
export const increment = (operand: number): Marcador => ({ __type__: 'increment', operand })
export const deleteField = (): Marcador => ({ __type__: 'delete' })

// ---- o que volta do banco ----

export type Metadados = { hasPendingWrites: boolean; fromCache: boolean }
/** Os dados de um documento (como o DocumentData do SDK web). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Dados = Record<string, any>
export type FotoDoDocumento = {
  id: string
  ref: DocumentReference
  metadata: Metadados
  /** Como no SDK web: se existe, data() tem os dados. */
  exists(): this is FotoNaConsulta
  data(): Dados | undefined
}
/** Um documento que veio numa consulta: sempre existe (como o QueryDocumentSnapshot do SDK web). */
export type FotoNaConsulta = Omit<FotoDoDocumento, 'data'> & { data(): Dados }
export type FotoDaConsulta = { docs: FotoNaConsulta[]; empty: boolean; size: number; metadata: Metadados }

const fotoDoDocumento = (path: string, dados: Dados | null | undefined, metadata: Metadados): FotoDoDocumento => ({
  id: ultimo(path), ref: { tipo: 'documento', path, id: ultimo(path) }, metadata,
  exists(): this is FotoNaConsulta { return dados != null }, data: () => dados ?? undefined,
})
const fotoDaConsulta = (docs: FotoDoDocumento[], metadata: Metadados): FotoDaConsulta =>
  ({ docs: docs as FotoNaConsulta[], empty: docs.length === 0, size: docs.length, metadata })

// ---- as duas implementações ----

type Opcoes = { merge?: boolean }
type Operacao = { tipo: 'set'; ref: DocumentReference; dados: object; opcoes?: Opcoes } | { tipo: 'update'; ref: DocumentReference; dados: object } | { tipo: 'delete'; ref: DocumentReference }
type AoMudar<T> = (foto: T) => void
type AoErro = (erro: Error) => void
interface Implementacao {
  getDoc(ref: DocumentReference): Promise<FotoDoDocumento>
  getDocs(fonte: CollectionReference | Consulta): Promise<FotoDaConsulta>
  setDoc(ref: DocumentReference, dados: object, opcoes?: Opcoes): Promise<void>
  updateDoc(ref: DocumentReference, dados: object): Promise<void>
  deleteDoc(ref: DocumentReference): Promise<void>
  ouvirDocumento(ref: DocumentReference, comMetadados: boolean, aoMudar: AoMudar<FotoDoDocumento>, aoErro: AoErro): () => void
  ouvirConsulta(fonte: CollectionReference | Consulta, aoMudar: AoMudar<FotoDaConsulta>, aoErro: AoErro): () => void
  gravarLote(operacoes: Operacao[]): Promise<void>
}

/** Web: o SDK do Firebase do navegador (o mesmo de sempre). */
function implementacaoWeb(firestore: Firestore): Implementacao {
  const refWeb = (ref: DocumentReference) => docWeb(firestore, ref.path)
  const consultaWeb = (fonte: CollectionReference | Consulta): Query => {
    if (fonte.tipo === 'colecao') return collectionWeb(firestore, fonte.path)
    const restricoes: QueryConstraint[] = [
      ...fonte.filtros.map((filtro) => whereWeb(filtro.campo, filtro.operador, paraWeb(filtro.valor))),
      ...fonte.ordens.map((ordem) => orderByWeb(ordem.campo, ordem.direcao)),
      ...(fonte.limite !== null ? [limitWeb(fonte.limite)] : []),
    ]
    return queryWeb(collectionWeb(firestore, fonte.colecao.path), ...restricoes)
  }
  const metadados = (metadata: SnapshotMetadata): Metadados => ({ hasPendingWrites: metadata.hasPendingWrites, fromCache: metadata.fromCache })
  const foto = (documento: FotoWeb) => fotoDoDocumento(documento.ref.path, documento.data(), metadados(documento.metadata))
  return {
    getDoc: async (ref) => foto(await getDocWeb(refWeb(ref))),
    getDocs: async (fonte) => {
      const resultado = await getDocsWeb(consultaWeb(fonte))
      return fotoDaConsulta(resultado.docs.map(foto), metadados(resultado.metadata))
    },
    setDoc: (ref, dados, opcoes) => setDocWeb(refWeb(ref), paraWeb(dados) as object, opcoes ?? {}),
    updateDoc: (ref, dados) => updateDocWeb(refWeb(ref), paraWeb(dados) as Record<string, unknown>),
    deleteDoc: (ref) => deleteDocWeb(refWeb(ref)),
    ouvirDocumento: (ref, comMetadados, aoMudar, aoErro) =>
      onSnapshotWeb(refWeb(ref), { includeMetadataChanges: comMetadados }, (documento) => aoMudar(foto(documento)), aoErro),
    ouvirConsulta: (fonte, aoMudar, aoErro) =>
      onSnapshotWeb(consultaWeb(fonte), (resultado) => aoMudar(fotoDaConsulta(resultado.docs.map(foto), metadados(resultado.metadata))), aoErro),
    gravarLote: async (operacoes) => {
      const lote = writeBatchWeb(firestore)
      for (const operacao of operacoes) {
        if (operacao.tipo === 'set') lote.set(refWeb(operacao.ref), paraWeb(operacao.dados) as object, operacao.opcoes ?? {})
        else if (operacao.tipo === 'update') lote.update(refWeb(operacao.ref), paraWeb(operacao.dados) as Record<string, unknown>)
        else lote.delete(refWeb(operacao.ref))
      }
      await lote.commit()
    },
  }
}

/** Troca os marcadores (arrayUnion, increment…) pelos valores especiais do SDK web, em qualquer profundidade. */
function paraWeb(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(paraWeb)
  if (!valor || typeof valor !== 'object') return valor
  const marcador = valor as Partial<Marcador>
  switch (marcador.__type__) {
    case 'arrayUnion': return arrayUnionWeb(...(marcador as { elements: unknown[] }).elements)
    case 'arrayRemove': return arrayRemoveWeb(...(marcador as { elements: unknown[] }).elements)
    case 'increment': return incrementWeb((marcador as { operand: number }).operand)
    case 'delete': return deleteFieldWeb()
  }
  return Object.fromEntries(Object.entries(valor).map(([chave, item]) => [chave, paraWeb(item)]))
}

/** Nativa: o SDK do Firestore do próprio iPhone, pelo plugin (carregado só lá). */
function implementacaoNativa(): Implementacao {
  const plugin = import('@capacitor-firebase/firestore').then((modulo) => modulo.FirebaseFirestore)
  const opcoesDaConsulta = (fonte: CollectionReference | Consulta) => {
    if (fonte.tipo === 'colecao') return { reference: fonte.path }
    return {
      reference: fonte.colecao.path,
      ...(fonte.filtros.length && {
        compositeFilter: {
          type: 'and' as const,
          queryConstraints: fonte.filtros.map((filtro) => ({ type: 'where' as const, fieldPath: filtro.campo, opStr: filtro.operador, value: filtro.valor })),
        },
      }),
      queryConstraints: [
        ...fonte.ordens.map((ordem) => ({ type: 'orderBy' as const, fieldPath: ordem.campo, directionStr: ordem.direcao })),
        ...(fonte.limite !== null ? [{ type: 'limit' as const, limit: fonte.limite }] : []),
      ],
    }
  }
  type FotoNativa = { path: string; data: Record<string, unknown> | null; metadata?: Metadados }
  const SEM_METADADOS: Metadados = { hasPendingWrites: false, fromCache: false }
  const foto = (snapshot: FotoNativa) => fotoDoDocumento(snapshot.path, snapshot.data, snapshot.metadata ?? SEM_METADADOS)
  const consulta = (snapshots: FotoNativa[]) => {
    const docs = snapshots.map(foto)
    // o plugin não manda os metadados da consulta: vêm dos documentos
    return fotoDaConsulta(docs, {
      hasPendingWrites: docs.some((documento) => documento.metadata.hasPendingWrites),
      fromCache: docs.length > 0 && docs.every((documento) => documento.metadata.fromCache),
    })
  }
  /** Erros do plugin com o código no formato do SDK web ("firestore/permission-denied" → "permission-denied"). */
  const erroComoNaWeb = (erro: unknown): Error => {
    const codigo = (erro as { code?: string })?.code
    const comCodigo = erro instanceof Error ? erro : new Error(String((erro as { message?: string })?.message ?? erro))
    if (codigo) Object.assign(comCodigo, { code: codigo.replace(/^firestore\//, '') })
    return comCodigo
  }
  const tentar = async <T,>(acao: () => Promise<T>): Promise<T> => { try { return await acao() } catch (erro) { throw erroComoNaWeb(erro) } }
  /** Para de ouvir mesmo que o "parar" chegue antes de o plugin devolver o id do ouvinte. */
  const ouvir = (comecar: () => Promise<string>): (() => void) => {
    let parado = false
    const id = comecar().catch(() => null)
    return () => {
      if (parado) return
      parado = true
      void id.then((callbackId) => { if (callbackId) void plugin.then((firestore) => firestore.removeSnapshotListener({ callbackId })) })
    }
  }
  return {
    getDoc: (ref) => tentar(async () => foto((await (await plugin).getDocument({ reference: ref.path })).snapshot as FotoNativa)),
    getDocs: (fonte) => tentar(async () => consulta((await (await plugin).getCollection(opcoesDaConsulta(fonte))).snapshots as FotoNativa[])),
    setDoc: (ref, dados, opcoes) => tentar(async () => (await plugin).setDocument({ reference: ref.path, data: dados as Record<string, unknown>, merge: !!opcoes?.merge })),
    updateDoc: (ref, dados) => tentar(async () => (await plugin).updateDocument({ reference: ref.path, data: dados as Record<string, unknown> })),
    deleteDoc: (ref) => tentar(async () => (await plugin).deleteDocument({ reference: ref.path })),
    ouvirDocumento: (ref, comMetadados, aoMudar, aoErro) => {
      let parou = false
      const parar = ouvir(async () => (await plugin).addDocumentSnapshotListener({ reference: ref.path, includeMetadataChanges: comMetadados }, (evento, erro) => {
        if (parou) return
        if (erro || !evento) { aoErro(erroComoNaWeb(erro ?? new Error('Sem resposta do banco'))); return }
        aoMudar(foto(evento.snapshot as FotoNativa))
      }))
      return () => { parou = true; parar() }
    },
    ouvirConsulta: (fonte, aoMudar, aoErro) => {
      let parou = false
      const parar = ouvir(async () => (await plugin).addCollectionSnapshotListener(opcoesDaConsulta(fonte), (evento, erro) => {
        if (parou) return
        if (erro || !evento) { aoErro(erroComoNaWeb(erro ?? new Error('Sem resposta do banco'))); return }
        aoMudar(consulta(evento.snapshots as FotoNativa[]))
      }))
      return () => { parou = true; parar() }
    },
    gravarLote: (operacoes) => tentar(async () => (await plugin).writeBatch({
      operations: operacoes.map((operacao) => (operacao.tipo === 'set'
        ? { type: 'set' as const, reference: operacao.ref.path, data: operacao.dados as Record<string, unknown>, options: { merge: !!operacao.opcoes?.merge } }
        : operacao.tipo === 'update'
          ? { type: 'update' as const, reference: operacao.ref.path, data: operacao.dados as Record<string, unknown> }
          : { type: 'delete' as const, reference: operacao.ref.path })),
    })),
  }
}

// ---- qual das duas está valendo ----

const WEB_ANTES = async () => {}
let escolhida: Promise<{ implementacao: Implementacao; antesDeUsar: () => Promise<void> }> | null = null

/**
 * Liga o banco: `nativo` diz se este aparelho usa o SDK nativo. É uma promessa porque, no iPhone, primeiro o login
 * precisa chegar ao lado nativo (ponte do login); se a ponte não der certo, a promessa diz false e fica a web.
 * `antesDeUsar`: no nativo, espera a ponte acompanhar a última troca de conta.
 */
export function configurarBanco(firestore: Firestore, nativo: Promise<boolean>, antesDeUsar: () => Promise<void> = async () => {}) {
  const web = { implementacao: implementacaoWeb(firestore), antesDeUsar: WEB_ANTES }
  escolhida = nativo.then((usar) => (usar ? { implementacao: implementacaoNativa(), antesDeUsar } : web), () => web)
}

/** Qual implementação está valendo, já com a conta certa (espera a ponte do login, no iPhone). */
async function banco(): Promise<Implementacao> {
  if (!escolhida) throw new Error('Banco não configurado')
  const { implementacao, antesDeUsar } = await escolhida
  await antesDeUsar()
  return implementacao
}

/** Qual banco ficou valendo nesta abertura do app ('nativo' só no iPhone com a ponte do login funcionando). */
export async function qualBanco(): Promise<'nativo' | 'web' | null> {
  if (!escolhida) return null
  const { antesDeUsar } = await escolhida
  return antesDeUsar === WEB_ANTES ? 'web' : 'nativo'
}

export const getDoc = async (ref: DocumentReference) => (await banco()).getDoc(ref)
export const getDocs = async (fonte: CollectionReference | Consulta) => (await banco()).getDocs(fonte)
export const setDoc = async (ref: DocumentReference, dados: object, opcoes?: Opcoes) => (await banco()).setDoc(ref, dados, opcoes)
export const updateDoc = async (ref: DocumentReference, dados: object) => (await banco()).updateDoc(ref, dados)
export const deleteDoc = async (ref: DocumentReference) => (await banco()).deleteDoc(ref)
export async function addDoc(colecao: CollectionReference, dados: object): Promise<DocumentReference> {
  const ref = doc(colecao)
  await setDoc(ref, dados)
  return ref
}

/** Como o onSnapshot do SDK web: de um documento ou de uma consulta; devolve a função de parar. */
export function onSnapshot(ref: DocumentReference, aoMudar: AoMudar<FotoDoDocumento>, aoErro?: AoErro): () => void
export function onSnapshot(ref: DocumentReference, opcoes: { includeMetadataChanges?: boolean }, aoMudar: AoMudar<FotoDoDocumento>, aoErro?: AoErro): () => void
export function onSnapshot(fonte: CollectionReference | Consulta, aoMudar: AoMudar<FotoDaConsulta>, aoErro?: AoErro): () => void
export function onSnapshot(
  alvo: DocumentReference | CollectionReference | Consulta,
  ...resto: unknown[]
): () => void {
  const comOpcoes = typeof resto[0] === 'object' && resto[0] !== null
  const opcoes = (comOpcoes ? resto[0] : {}) as { includeMetadataChanges?: boolean }
  const aoMudar = (comOpcoes ? resto[1] : resto[0]) as AoMudar<FotoDoDocumento> & AoMudar<FotoDaConsulta>
  const aoErro = ((comOpcoes ? resto[2] : resto[1]) ?? (() => {})) as AoErro
  let parar: (() => void) | null = null
  let parado = false
  void banco().then((implementacao) => {
    if (parado) return
    parar = alvo.tipo === 'documento'
      ? implementacao.ouvirDocumento(alvo, !!opcoes.includeMetadataChanges, aoMudar, aoErro)
      : implementacao.ouvirConsulta(alvo, aoMudar, aoErro)
  }, aoErro)
  return () => { parado = true; parar?.() }
}

/** Como o writeBatch do SDK web: junta as gravações e manda tudo de uma vez no commit. */
export function writeBatch(_banco: Banco) {
  const operacoes: Operacao[] = []
  const lote = {
    set(ref: DocumentReference, dados: object, opcoes?: Opcoes) { operacoes.push({ tipo: 'set', ref, dados, opcoes }); return lote },
    update(ref: DocumentReference, dados: object) { operacoes.push({ tipo: 'update', ref, dados }); return lote },
    delete(ref: DocumentReference) { operacoes.push({ tipo: 'delete', ref }); return lote },
    async commit() { if (operacoes.length) await (await banco()).gravarLote(operacoes) },
  }
  return lote
}
