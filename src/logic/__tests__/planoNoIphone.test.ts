import { expect, it } from 'vitest'
import { comoCriarTorneio, dadosNesteAparelho, situacaoDoPlano, textoDasPeladasGratis, type DadosDoPlano } from '../plano'

const gastou = { plano: null, contadores: { peladas: 10, torneios: 3 }, aparelho: 10, config: { ativa: true } } as unknown as DadosDoPlano

it('onde não dá para comprar, ninguém fica preso no limite', () => {
  const s = situacaoDoPlano(dadosNesteAparelho(gastou, false), 1)
  expect(s.cobrancaAtiva).toBe(false)
  expect(s.podeComecarPelada).toBe(true)
  expect(comoCriarTorneio(s)).toEqual(comoCriarTorneio(situacaoDoPlano({ ...gastou, config: { ativa: false } }, 1)))
  expect(textoDasPeladasGratis(s)).toBeNull()
})

it('onde dá para comprar, o limite continua', () => {
  expect(situacaoDoPlano(dadosNesteAparelho(gastou, true), 1).podeComecarPelada).toBe(false)
})
