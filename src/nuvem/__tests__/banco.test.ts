// A camada do banco (seção 36) no modo nativo: o que ela pede ao plugin do Firestore do iPhone.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const plugin = vi.hoisted(() => ({
  setDocument: vi.fn(async () => {}),
  updateDocument: vi.fn(async () => {}),
  deleteDocument: vi.fn(async () => {}),
  getDocument: vi.fn(async () => ({ snapshot: { id: 'L1', path: 'listas/L1', data: { organizador: 'ana' } as Record<string, unknown> | null, metadata: { hasPendingWrites: false, fromCache: false } } })),
  getCollection: vi.fn(async () => ({ snapshots: [{ id: 'a', path: 'turmas/a', data: { nome: 'A' } }] })),
  writeBatch: vi.fn(async () => {}),
  addDocumentSnapshotListener: vi.fn(),
  addCollectionSnapshotListener: vi.fn(),
  removeSnapshotListener: vi.fn(async () => {}),
}))
vi.mock('@capacitor-firebase/firestore', () => ({ FirebaseFirestore: plugin }))

import {
  BANCO, arrayUnion, collection, configurarBanco, deleteField, doc, getDoc, getDocs, increment, limit, onSnapshot, orderBy, query, setDoc,
  where, writeBatch,
} from '../banco'
import type { Firestore } from 'firebase/firestore'

const esperar = () => new Promise((resolver) => setTimeout(resolver, 0))

beforeEach(() => {
  vi.clearAllMocks()
  configurarBanco({} as Firestore, Promise.resolve(true))
})

describe('banco nativo (iPhone)', () => {
  it('monta os caminhos como o SDK web', () => {
    expect(doc(BANCO, 'listas', 'L1').path).toBe('listas/L1')
    expect(doc(BANCO, 'listas/L1/confirmados/ana').id).toBe('ana')
    expect(collection(doc(BANCO, 'turmas', 'T1'), 'caixa').path).toBe('turmas/T1/caixa')
    expect(doc(collection(BANCO, 'turmas')).id).toMatch(/^[A-Za-z0-9]{20}$/)
  })

  it('grava com os marcadores do plugin (arrayUnion, increment, apagar campo)', async () => {
    await setDoc(doc(BANCO, 'turmas', 'T1'), { organizadores: arrayUnion('ana'), contador: increment(1), velho: deleteField() }, { merge: true })
    expect(plugin.setDocument).toHaveBeenCalledWith({
      reference: 'turmas/T1',
      data: { organizadores: { __type__: 'arrayUnion', elements: ['ana'] }, contador: { __type__: 'increment', operand: 1 }, velho: { __type__: 'delete' } },
      merge: true,
    })
  })

  it('lê um documento e uma consulta com filtros, ordem e limite', async () => {
    const foto = await getDoc(doc(BANCO, 'listas', 'L1'))
    expect(foto.exists() && foto.data().organizador).toBe('ana')
    const resultado = await getDocs(query(collection(BANCO, 'turmas'), where('organizadores', 'array-contains', 'ana'), orderBy('criadaEm', 'desc'), limit(5)))
    expect(plugin.getCollection).toHaveBeenCalledWith({
      reference: 'turmas',
      compositeFilter: { type: 'and', queryConstraints: [{ type: 'where', fieldPath: 'organizadores', opStr: 'array-contains', value: 'ana' }] },
      queryConstraints: [{ type: 'orderBy', fieldPath: 'criadaEm', directionStr: 'desc' }, { type: 'limit', limit: 5 }],
    })
    expect(resultado.size).toBe(1)
    expect(resultado.docs[0].ref.path).toBe('turmas/a')
  })

  it('documento que não existe: exists() false', async () => {
    plugin.getDocument.mockResolvedValueOnce({ snapshot: { id: 'X', path: 'listas/X', data: null, metadata: { hasPendingWrites: false, fromCache: false } } })
    expect((await getDoc(doc(BANCO, 'listas', 'X'))).exists()).toBe(false)
  })

  it('o erro do plugin chega com o código do SDK web', async () => {
    plugin.setDocument.mockRejectedValueOnce(Object.assign(new Error('negado'), { code: 'firestore/permission-denied' }))
    await expect(setDoc(doc(BANCO, 'listas', 'L1'), {})).rejects.toMatchObject({ code: 'permission-denied' })
  })

  it('o lote vai inteiro numa chamada', async () => {
    await writeBatch(BANCO).set(doc(BANCO, 'a', '1'), { x: 1 }).update(doc(BANCO, 'a', '2'), { y: 2 }).delete(doc(BANCO, 'a', '3')).commit()
    expect(plugin.writeBatch).toHaveBeenCalledWith({
      operations: [
        { type: 'set', reference: 'a/1', data: { x: 1 }, options: { merge: false } },
        { type: 'update', reference: 'a/2', data: { y: 2 } },
        { type: 'delete', reference: 'a/3' },
      ],
    })
  })

  it('ouvir com metadados e parar, mesmo parando antes de o plugin devolver o id', async () => {
    let avisar: (evento: unknown, erro?: unknown) => void = () => {}
    let devolverId: (id: string) => void = () => {}
    plugin.addDocumentSnapshotListener.mockImplementationOnce((_opcoes, callback) => { avisar = callback; return new Promise((resolver) => { devolverId = resolver }) })
    const recebidos: boolean[] = []
    const parar = onSnapshot(doc(BANCO, 'peladas', 'P1'), { includeMetadataChanges: true }, (foto) => recebidos.push(foto.metadata.hasPendingWrites))
    await esperar(); await esperar()
    expect(plugin.addDocumentSnapshotListener).toHaveBeenCalledWith({ reference: 'peladas/P1', includeMetadataChanges: true }, expect.any(Function))
    avisar({ snapshot: { id: 'P1', path: 'peladas/P1', data: { placar: 1 }, metadata: { hasPendingWrites: true, fromCache: false } } })
    expect(recebidos).toEqual([true])
    parar()
    avisar({ snapshot: { id: 'P1', path: 'peladas/P1', data: {}, metadata: { hasPendingWrites: false, fromCache: false } } })
    expect(recebidos).toEqual([true])
    devolverId('ouvinte-1')
    await esperar(); await esperar()
    expect(plugin.removeSnapshotListener).toHaveBeenCalledWith({ callbackId: 'ouvinte-1' })
  })

  it('se a ponte do login falha, nada vai para o plugin', async () => {
    configurarBanco({} as Firestore, Promise.resolve(false))
    // sem o SDK web de verdade aqui: só confere que o plugin não foi chamado
    await setDoc(doc(BANCO, 'listas', 'L1'), {}).catch(() => null)
    expect(plugin.setDocument).not.toHaveBeenCalled()
  })
})
