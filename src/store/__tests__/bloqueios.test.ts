import { beforeEach, describe, expect, it, vi } from 'vitest'

const memoria = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (chave: string) => memoria.get(chave) ?? null,
  setItem: (chave: string, valor: string) => void memoria.set(chave, valor),
  removeItem: (chave: string) => void memoria.delete(chave),
})
const nuvem = { bloquearConta: vi.fn(async () => {}), desbloquearConta: vi.fn(async () => {}) }
vi.mock('../../nuvem', () => ({ obterNuvem: async () => nuvem, nuvemDisponivel: () => true }))

const { bloquearConta, contaBloqueada, contasBloqueadas, desbloquearConta, guardarBloqueadas, nomeVisivel, NOME_DO_BLOQUEADO } = await import('../bloqueios')
const { semAsDenunciadas } = await import('../denuncias')

describe('bloquear outra conta', () => {
  beforeEach(() => { memoria.clear(); memoria.set('celular:dono', 'eu'); vi.clearAllMocks() })

  it('esconde a foto e o nome na hora e grava na conta', async () => {
    bloquearConta('ze', 'ZÉ')
    expect(contaBloqueada('ze')).toBe(true)
    expect(nomeVisivel('ze', 'ZÉ')).toBe(NOME_DO_BLOQUEADO)
    expect(nomeVisivel('ana', 'ANA')).toBe('ANA')
    expect(semAsDenunciadas({ ze: 'foto1', ana: 'foto2' }, (conta) => conta)).toEqual({ ana: 'foto2' })
    await vi.waitFor(() => expect(nuvem.bloquearConta).toHaveBeenCalledWith(expect.objectContaining({ id: 'ze', nome: 'ZÉ' })))
  })

  it('desbloquear traz tudo de volta', async () => {
    bloquearConta('ze', 'ZÉ')
    desbloquearConta('ze')
    expect(contasBloqueadas()).toEqual([])
    expect(semAsDenunciadas({ ze: 'foto1' }, (conta) => conta)).toEqual({ ze: 'foto1' })
    await vi.waitFor(() => expect(nuvem.desbloquearConta).toHaveBeenCalledWith('ze'))
  })

  it('não bloqueia a própria conta, nem sem login, nem duas vezes', () => {
    bloquearConta('eu', 'EU')
    expect(contasBloqueadas()).toEqual([])
    bloquearConta('ze', 'ZÉ')
    bloquearConta('ze', 'ZÉ')
    expect(contasBloqueadas()).toHaveLength(1)
    memoria.delete('celular:dono')
    bloquearConta('ana', 'ANA')
    expect(contaBloqueada('ana')).toBe(false)
  })

  it('cada conta do celular tem a própria lista, e a da nuvem substitui a do celular', () => {
    bloquearConta('ze', 'ZÉ')
    memoria.set('celular:dono', 'outra')
    expect(contaBloqueada('ze')).toBe(false)
    memoria.set('celular:dono', 'eu')
    guardarBloqueadas('eu', [{ id: 'ana', nome: 'ANA', data: 1 }, { id: 'leo', nome: 'LEO', data: 2 }])
    expect(contasBloqueadas().map((item) => item.id)).toEqual(['leo', 'ana'])
    expect(contasBloqueadas()).toBe(contasBloqueadas()) // a mesma referência: o React não entra em laço
  })
})
