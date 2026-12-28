import { beforeEach, describe, expect, it, vi } from 'vitest'

const bancoMock = vi.hoisted(() => ({
  getDoc: vi.fn(),
  setDoc: vi.fn(),
  deleteDoc: vi.fn(),
  configurarBanco: vi.fn(),
}))

const firestoreMock = vi.hoisted(() => ({
  initializeFirestore: vi.fn(() => ({})),
  memoryLocalCache: vi.fn(() => ({ tipo: 'memory' })),
  persistentLocalCache: vi.fn((opcoes: unknown) => ({ tipo: 'persistent', opcoes })),
  persistentSingleTabManager: vi.fn((opcoes: unknown) => ({ tipo: 'single', opcoes })),
  persistentMultipleTabManager: vi.fn(() => ({ tipo: 'multi' })),
  connectFirestoreEmulator: vi.fn(),
}))

vi.hoisted(() => {
  vi.stubGlobal('location', { hostname: 'dois-ou-dez.web.app', search: '?pelada=K24PBH', origin: 'https://dois-ou-dez.web.app' })
})

vi.mock('firebase/app', () => ({
  initializeApp: vi.fn(() => ({})),
}))

vi.mock('firebase/auth', () => ({
  EmailAuthProvider: { credential: vi.fn() },
  GoogleAuthProvider: { credential: vi.fn(), credentialFromError: vi.fn() },
  OAuthProvider: vi.fn(),
  browserLocalPersistence: {},
  connectAuthEmulator: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  deleteUser: vi.fn(),
  getAuth: vi.fn(() => ({ authStateReady: async () => {}, currentUser: { uid: 'org-1', isAnonymous: false } })),
  getRedirectResult: vi.fn(async () => null),
  indexedDBLocalPersistence: {},
  initializeAuth: vi.fn(() => ({ authStateReady: async () => {}, currentUser: { uid: 'org-1', isAnonymous: false } })),
  linkWithCredential: vi.fn(),
  linkWithRedirect: vi.fn(),
  onIdTokenChanged: vi.fn(() => () => {}),
  reauthenticateWithCredential: vi.fn(),
  reauthenticateWithPopup: vi.fn(),
  sendPasswordResetEmail: vi.fn(),
  signInAnonymously: vi.fn(),
  signInWithCredential: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithRedirect: vi.fn(),
  signOut: vi.fn(),
  updateProfile: vi.fn(),
}))

vi.mock('firebase/firestore', () => firestoreMock)

vi.mock('../banco', async () => {
  const real = await vi.importActual<typeof import('../banco')>('../banco')
  return {
    ...real,
    getDoc: bancoMock.getDoc,
    setDoc: bancoMock.setDoc,
    deleteDoc: bancoMock.deleteDoc,
    configurarBanco: bancoMock.configurarBanco,
  }
})

import { criarNuvemFirebase, ehPaginaDoLink } from '../firebase'

beforeEach(() => {
  vi.clearAllMocks()
  bancoMock.getDoc.mockResolvedValue({ exists: () => false, data: () => undefined, metadata: { fromCache: false, hasPendingWrites: false } })
  bancoMock.setDoc.mockResolvedValue(undefined)
  bancoMock.deleteDoc.mockResolvedValue(undefined)
})

describe('links da pelada na web', () => {
  it('reconhece ?pelada= (e demais links) como paginaDoLink só na web', () => {
    expect(ehPaginaDoLink('?pelada=K24PBH', false)).toBe(true)
    expect(ehPaginaDoLink('?utm=wpp&pelada=K24PBH', false)).toBe(true)
    expect(ehPaginaDoLink('?lista=ABC123', false)).toBe(true)
    expect(ehPaginaDoLink('?pagar=ABC123', false)).toBe(true)
    expect(ehPaginaDoLink('?ver=ABC123', false)).toBe(true)
    expect(ehPaginaDoLink('?controle=ABC123&chave=xyz', false)).toBe(true)
    expect(ehPaginaDoLink('?inscricao=ABC123', false)).toBe(true)
    expect(ehPaginaDoLink('?pelada=K24PBH', true)).toBe(false)
    expect(ehPaginaDoLink('?bolao=ABC123', false)).toBe(false)
    expect(ehPaginaDoLink('', false)).toBe(false)
  })

  it('usa memoryLocalCache ao abrir ?pelada= na web', () => {
    criarNuvemFirebase()
    expect(firestoreMock.memoryLocalCache).toHaveBeenCalledTimes(1)
    expect(firestoreMock.persistentLocalCache).not.toHaveBeenCalled()
  })

  it('publicarCobranca espera o setDoc e propaga erro se falhar', async () => {
    const nuvem = criarNuvemFirebase()
    bancoMock.setDoc.mockRejectedValueOnce(new Error('offline'))
    await expect(nuvem.publicarCobranca('K24PBH', {
      data: 'SEG, 28 DE DEZ', valor: 10, pix: 'pix', chave: 'chave', recebedor: 'NOME', confirmarAuto: false, jogadores: [],
    })).rejects.toThrow('offline')
  })

  it('criarPeladaCompartilhada não grava privado/chave se peladas/{codigo} falhar', async () => {
    const nuvem = criarNuvemFirebase()
    bancoMock.setDoc.mockRejectedValueOnce(new Error('sem rede'))
    await expect(nuvem.criarPeladaCompartilhada('K24PBH', { app: { estado: {} as never, crono: {} as never }, nomeDoDono: 'Rafa' }, 'chave-123'))
      .rejects.toThrow('sem rede')
    expect(bancoMock.setDoc).toHaveBeenCalledTimes(1)
    expect(bancoMock.setDoc.mock.calls[0][0].path).toBe('peladas/K24PBH')
  })

  it('abrirLista grava direto para código curto e não sobrescreve lista do dia já confirmada no servidor', async () => {
    const nuvem = criarNuvemFirebase()
    await nuvem.abrirLista('K24PBH', 'SEG, 28 DE DEZ')
    expect(bancoMock.getDoc).not.toHaveBeenCalled()
    expect(bancoMock.setDoc).toHaveBeenCalledTimes(1)
    expect(bancoMock.setDoc.mock.calls[0][0].path).toBe('listas/K24PBH')

    bancoMock.getDoc.mockResolvedValueOnce({
      exists: () => true, data: () => ({ organizador: 'dono-original' }), metadata: { fromCache: false, hasPendingWrites: false },
    })
    await nuvem.abrirLista('turma1-20261228', 'SEG, 28 DE DEZ')
    expect(bancoMock.setDoc).toHaveBeenCalledTimes(1)

    // Se veio só do cache local (ou pendente), ainda grava no servidor
    bancoMock.getDoc.mockResolvedValueOnce({
      exists: () => true, data: () => ({ organizador: 'org-1' }), metadata: { fromCache: true, hasPendingWrites: true },
    })
    await nuvem.abrirLista('turma1-20261228', 'SEG, 28 DE DEZ')
    expect(bancoMock.setDoc).toHaveBeenCalledTimes(2)
  })
})
