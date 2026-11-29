// Pelada em andamento para a turma (PLANO.md, seção 28): quem é da turma vê a pelada na parte Pelada do app,
// sem precisar do link. Aqui ficam as contas que podem ver e quais peladas ainda estão rolando.

import type { Estado } from '../types/pelada'
import { contasDaPelada } from './jogadores'
import type { JogadorDaTurma } from './turma'

/** Pelada sem mudança há mais tempo que isso já não está rolando (o celular do dono fechou sem encerrar). */
export const PELADA_PARADA_MS = 12 * 60 * 60 * 1000

/**
 * As contas que veem a pelada: os jogadores da turma ligados a uma conta, quem está na pelada com a conta e quem
 * confirmou pelo link com a conta. Sem o dono (ele já está nela) e em ordem (para comparar sem regravar à toa).
 */
export function contasQueVeem(estado: Estado, turma: readonly JogadorDaTurma[], confirmadosComConta: readonly string[], dono: string): string[] {
  const contas = new Set<string>([
    ...turma.flatMap((jogador) => (jogador.conta && !jogador.arquivado ? [jogador.conta] : [])),
    ...Object.values(contasDaPelada(estado)),
    ...confirmadosComConta,
  ])
  contas.delete(dono)
  return [...contas].sort()
}

/** Das peladas em que a conta está, as que estão rolando agora (sem as encerradas, as paradas e as da própria conta), a mais recente primeiro. */
export function peladasRolando<T extends { dono: string; encerrada: boolean; atualizadaEm: number }>(peladas: readonly T[], eu: string | null, agora: number): T[] {
  return peladas
    .filter((pelada) => !pelada.encerrada && pelada.dono !== eu && agora - pelada.atualizadaEm < PELADA_PARADA_MS)
    .sort((a, b) => b.atualizadaEm - a.atualizadaEm)
}
