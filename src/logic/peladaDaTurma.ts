// Pelada em andamento para a turma (PLANO.md, seção 28): quem é da turma vê a pelada na parte Pelada do app,
// sem precisar do link. Aqui ficam as contas que podem ver e quais peladas ainda estão rolando.

import type { Estado } from '../types/pelada'
import { contasDaPelada, todosOsJogadores } from './jogadores'
import type { JogadorDaTurma } from './turma'

/** Pelada sem mudança há mais tempo que isso já não está rolando (o celular do dono fechou sem encerrar). */
export const PELADA_PARADA_MS = 12 * 60 * 60 * 1000

/** Quem tem conta ligada à pelada: `hoje` = está na pelada ou confirmou presença (senão, é só da turma). */
export type PessoaDaPelada = { conta: string; nome: string; hoje: boolean }

/**
 * As pessoas com conta ligadas à pelada: quem está nela com a conta (com o nome de hoje), quem confirmou pelo link
 * com a conta e os jogadores da turma ligados a uma conta (sem os arquivados). Sem o dono e sem repetir; quem está
 * hoje vem primeiro, cada grupo em ordem alfabética.
 */
export function pessoasDaPelada(estado: Estado, turma: readonly JogadorDaTurma[], confirmados: readonly { conta: string; nome: string }[], dono: string,
  organizadores: readonly { conta: string; nome: string }[] = []): PessoaDaPelada[] {
  const pessoas = new Map<string, PessoaDaPelada>()
  const incluir = (conta: string, nome: string, hoje: boolean) => { if (conta !== dono && !pessoas.has(conta)) pessoas.set(conta, { conta, nome, hoje }) }
  const nomes = new Map([...todosOsJogadores(estado), ...estado.historico.flatMap((partida) => [...partida.timeA.jogadores, ...partida.timeB.jogadores])].map((jogador) => [jogador.id, jogador.nome]))
  for (const [id, conta] of Object.entries(contasDaPelada(estado))) incluir(conta, nomes.get(id) ?? nomeDoGoleiro(estado, conta) ?? id, true)
  for (const confirmado of confirmados) incluir(confirmado.conta, confirmado.nome, true)
  for (const jogador of turma) if (jogador.conta && !jogador.arquivado) incluir(jogador.conta, jogador.nome, false)
  // os outros organizadores da turma (seção 33) veem a pelada no app e podem receber o controle
  for (const organizador of organizadores) incluir(organizador.conta, organizador.nome, false)
  return [...pessoas.values()].sort((a, b) => Number(b.hoje) - Number(a.hoje) || a.nome.localeCompare(b.nome, 'pt-BR'))
}

/** O nome do goleiro fixo ligado à conta (o goleiro entra pelo nome, não pelo id). */
const nomeDoGoleiro = (estado: Estado, conta: string) => Object.entries(estado.contasDosGoleiros ?? {}).find(([, daConta]) => daConta === conta)?.[0]

/** As contas que veem a pelada (as pessoas ligadas a ela), em ordem: para comparar sem regravar à toa. */
export function contasQueVeem(estado: Estado, turma: readonly JogadorDaTurma[], confirmados: readonly { conta: string; nome: string }[], dono: string): string[] {
  return pessoasDaPelada(estado, turma, confirmados, dono).map((pessoa) => pessoa.conta).sort()
}

/** Das peladas em que a conta está, as que estão rolando agora (sem as encerradas, as paradas e as da própria conta), a mais recente primeiro. */
export function peladasRolando<T extends { dono: string; encerrada: boolean; atualizadaEm: number }>(peladas: readonly T[], eu: string | null, agora: number): T[] {
  return peladas
    .filter((pelada) => !pelada.encerrada && pelada.dono !== eu && agora - pelada.atualizadaEm < PELADA_PARADA_MS)
    .sort((a, b) => b.atualizadaEm - a.atualizadaEm)
}
