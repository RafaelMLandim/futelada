// Plano pago da conta (PLANO.md, seção 14): o que a pessoa pode usar e o contador das peladas grátis.

import { useEffect } from 'react'
import { dadosNesteAparelho, situacaoDoPlano, type DadosDoPlano, type Situacao } from '../logic/plano'
import { obterNuvem } from '../nuvem'
import type { ComecoDaPelada } from '../nuvem/tipos'
import { codigoDoAparelho } from '../utils/nativo'
import { mostraPlanos } from './compras'
import { useLembrado } from './lembrado'

const SEM_DADOS: DadosDoPlano = { plano: null, contadores: null, aparelho: null, config: null }
const agora = () => Date.now()

/** Situação do plano (sem nuvem, sem internet ou onde não dá para comprar: tudo liberado). */
export function usePlano(): Situacao {
  const [dados, setDados] = useLembrado<DadosDoPlano>('plano', SEM_DADOS, true)
  useEffect(() => {
    let parar = () => {}
    let vivo = true
    void Promise.all([obterNuvem(), codigoDoAparelho()]).then(([n, aparelho]) => {
      if (n && vivo) parar = n.ouvirPlano(aparelho, setDados)
    })
    return () => { vivo = false; parar() }
  }, [])
  return situacaoDoPlano(dadosNesteAparelho(dados, mostraPlanos()), agora())
}

/** Torneio novo com crédito: o servidor desconta 1. false = sem crédito; erro = sem internet. */
export async function usarCreditoDeTorneio(): Promise<boolean> {
  const n = await obterNuvem()
  return n ? n.usarCreditoDeTorneio() : true
}

/**
 * Primeiro apito da pelada com a cobrança ligada (contador duplo, PLANO.md, seção 33): o servidor confere as grátis da
 * turma e da conta e o Premium dos organizadores, e conta. Sem resposta em 8 s (internet ruim), não trava a pelada.
 */
export async function comecarPelada(turma: string | null): Promise<ComecoDaPelada> {
  const [n, aparelho] = await Promise.all([obterNuvem(), codigoDoAparelho()])
  if (!n) return { ok: true }
  const espera = new Promise<ComecoDaPelada>((liberar) => window.setTimeout(() => liberar({ ok: true }), 8000))
  return Promise.race([n.comecarPeladaDaTurma(turma, aparelho), espera])
}

/** Soma 1 no uso (pelada começada ou torneio grátis criado). */
export async function contarUso(tipo: 'peladas' | 'torneios') {
  const [n, aparelho] = await Promise.all([obterNuvem(), codigoDoAparelho()])
  await n?.contarUso(tipo, aparelho)
}
