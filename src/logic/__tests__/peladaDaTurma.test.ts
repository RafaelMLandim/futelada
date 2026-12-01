import { describe, expect, it } from 'vitest'
import { adicionarJogador, chegouGoleiro, novoJogador } from '..'
import { contasQueVeem, PELADA_PARADA_MS, peladasRolando, pessoasDaPelada } from '../peladaDaTurma'
import { sessao } from './utils'

describe('pelada em andamento para a turma (PLANO.md, seção 28)', () => {
  const turma = [
    { id: 'j1', nome: 'Ana', peladas: 3, ultimaPelada: 0, conta: 'conta-ana' },
    { id: 'j2', nome: 'Beto', peladas: 1, ultimaPelada: 0 }, // sem conta: não tem como ver
    { id: 'j3', nome: 'Carla', peladas: 2, ultimaPelada: 0, conta: 'conta-carla', arquivado: true }, // parou de vir
    { id: 'j4', nome: 'Dono', peladas: 9, ultimaPelada: 0, conta: 'conta-dono' },
  ]

  it('vê quem é da turma com conta, quem está na pelada com conta e quem confirmou pelo link; sem o dono e sem repetir', () => {
    let estado = adicionarJogador(sessao(['Zé']), { ...novoJogador('Duda'), conta: 'conta-duda' })
    estado = chegouGoleiro(estado, 'TAFFAREL', 'conta-taffarel')
    const confirmados = [{ conta: 'conta-eva', nome: 'Eva' }, { conta: 'conta-ana', nome: 'Ana' }, { conta: 'conta-dono', nome: 'Dono' }]
    expect(contasQueVeem(estado, turma, confirmados, 'conta-dono'))
      .toEqual(['conta-ana', 'conta-duda', 'conta-eva', 'conta-taffarel'])
    // para passar o controle: com o nome, quem está hoje primeiro (Ana confirmou hoje; ninguém só da turma sobra)
    expect(pessoasDaPelada(estado, turma, confirmados, 'conta-dono')).toEqual([
      { conta: 'conta-ana', nome: 'Ana', hoje: true },
      { conta: 'conta-duda', nome: 'Duda', hoje: true },
      { conta: 'conta-eva', nome: 'Eva', hoje: true },
      { conta: 'conta-taffarel', nome: 'TAFFAREL', hoje: true },
    ])
    expect(pessoasDaPelada(sessao(['Zé']), turma, [], 'conta-dono')).toEqual([{ conta: 'conta-ana', nome: 'Ana', hoje: false }])
  })

  it('os outros organizadores da turma (seção 33) também veem e podem receber o controle; o dono e quem já está não repetem', () => {
    const organizadores = [{ conta: 'conta-rafa', nome: 'RAFAEL' }, { conta: 'conta-ana', nome: 'ANA ORGANIZA' }, { conta: 'conta-dono', nome: 'DONO' }]
    expect(pessoasDaPelada(sessao(['Zé']), turma, [], 'conta-dono', organizadores)).toEqual([
      { conta: 'conta-ana', nome: 'Ana', hoje: false },
      { conta: 'conta-rafa', nome: 'RAFAEL', hoje: false },
    ])
  })

  it('rolando: sem as encerradas, as paradas há 12 horas e as da própria conta; a mais recente primeiro', () => {
    const agora = 100 * PELADA_PARADA_MS
    const peladas = [
      { codigo: 'A', dono: 'outra', encerrada: false, atualizadaEm: agora - 60_000 },
      { codigo: 'B', dono: 'outra', encerrada: true, atualizadaEm: agora },
      { codigo: 'C', dono: 'outra', encerrada: false, atualizadaEm: agora - PELADA_PARADA_MS },
      { codigo: 'D', dono: 'eu', encerrada: false, atualizadaEm: agora },
      { codigo: 'E', dono: 'mais-uma', encerrada: false, atualizadaEm: agora - 1_000 },
    ]
    expect(peladasRolando(peladas, 'eu', agora).map((pelada) => pelada.codigo)).toEqual(['E', 'A'])
  })
})
