// Link da pelada, lado do organizador (PLANO.md, seção 17.2): quem abre o link se coloca nos Confirmados, e o
// organizador toca em quem chegou para pôr na fila. O link nunca mexe na fila sozinho.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { adicionarJogador, chegouGoleiro, contaNaLista, ligarConta, nomeSemRepetir, novoJogador, quemChegouNaTurma, removerJogador, todosOsJogadores, type JogadorDaTurma } from '../logic'
import { novoCodigo } from '../logic/torneio'
import { obterNuvem } from '../nuvem'
import type { ConfirmadoNaLista } from '../nuvem/tipos'
import type { Estado } from '../types/pelada'
import { dataHoje, maiusculas } from '../utils/formatar'
import { useBloqueadas } from './bloqueios'
import { codigoDaPelada, linkDaPelada } from './linkDaPelada'
import type { Pelada } from './usePelada'

export function useListaDaPelada(pelada: Pelada, ativa: boolean, turma: readonly JogadorDaTurma[] = []) {
  const { app, aplicar } = pelada
  const codigo = ativa ? (app.estado.listaDaPelada ?? null) : null
  const [todosConfirmados, setConfirmados] = useState<ConfirmadoNaLista[]>([])
  // a confirmação de quem o organizador bloqueou não aparece para ele (seção 37)
  const bloqueadas = useBloqueadas()
  const confirmados = useMemo(() => todosConfirmados.filter((item) => !item.comConta || !bloqueadas.some((conta) => conta.id === item.id)), [todosConfirmados, bloqueadas])
  // o código do link criado agora (o estado da pelada só traz ele no próximo render)
  const codigoCriado = useRef<string | null>(null)
  // o código cuja presença no servidor já foi confirmada nesta abertura (evita confiar no abrirListaDoDia de 2,5 s)
  const confirmadaNoServidor = useRef<string | null>(null)

  useEffect(() => {
    if (!codigo) return
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (nuvem && vivo) parar = nuvem.ouvirLista(codigo, (_lista, lista) => setConfirmados(lista.filter((item) => !item.naFila)))
    })
    return () => { vivo = false; parar() }
  }, [codigo])

  /** Cria o link (se ainda não tem ou se ainda não foi confirmado no servidor) e devolve o endereço. */
  const criarLink = useCallback(async (): Promise<string | null> => {
    const nuvem = await obterNuvem()
    if (!nuvem) return null
    let atual = app.estado.listaDaPelada ?? null
    if (!atual) {
      // o mesmo código do ao vivo e da cobrança: um link só para a pelada inteira
      atual = codigoDaPelada(app) ?? novoCodigo()
      const novo = atual
      await nuvem.abrirLista(novo, dataHoje())
      confirmadaNoServidor.current = novo
      codigoCriado.current = novo
      aplicar((estado) => ({ ...estado, listaDaPelada: novo }))
    } else if (confirmadaNoServidor.current !== atual) {
      // ex.: lista do dia da turma criada em segundo plano (abrirListaDoDia) que pode não ter chegado ao servidor
      await nuvem.abrirLista(atual, dataHoje())
      confirmadaNoServidor.current = atual
    }
    return linkDaPelada(atual)
  }, [app, aplicar])

  /**
   * O organizador se coloca nos Confirmados com a própria conta, como quem abre o link: o nome aparece para quem
   * olha a lista e conta no número de confirmados. Ao chegar, toca em "Chegou" como os outros. Cria o link se ainda
   * não tem. Devolve false se não deu (sem internet ou sem nuvem): aí quem chama põe direto na fila.
   */
  const meConfirmar = useCallback(async (nome: string, goleiro: boolean): Promise<boolean> => {
    try {
      const nuvem = await obterNuvem()
      if (!nuvem || !(await criarLink())) return false
      const atual = app.estado.listaDaPelada ?? codigoCriado.current
      if (!atual) return false
      await nuvem.confirmarNaLista(atual, nome, true, goleiro)
      return true
    } catch {
      return false
    }
  }, [app.estado.listaDaPelada, criarLink])

  /** Sai dos confirmados do organizador; no link, a pessoa vê que já está na fila. */
  const marcarNaFila = useCallback((id: string) => {
    setConfirmados((lista) => lista.filter((item) => item.id !== id))
    if (codigo) void obterNuvem().then((nuvem) => nuvem?.marcarNaFila(codigo, id)).catch(() => null)
  }, [codigo])

  /** Chegou ao campo: entra no fim da fila (o goleiro, no gol) e sai dos confirmados. `comoAparece`: o nome com sobrenome. Com conta, fica ligado a ela. */
  const chegou = useCallback((confirmado: ConfirmadoNaLista, comoAparece?: string) => {
    // a conta já está na pelada (o organizador se incluiu e também confirmou pelo link): só marca, não cria outro
    const jaEsta = (estado: Estado) => confirmado.comConta && contaNaLista(estado, confirmado.id)
    if (confirmado.goleiro) {
      // goleiro fixo: entra no gol (o mesmo nome entre os goleiros é a mesma pessoa)
      aplicar((estado) => (jaEsta(estado) ? estado : chegouGoleiro(estado, maiusculas(comoAparece ?? confirmado.nome), confirmado.comConta ? confirmado.id : null)))
      return marcarNaFila(confirmado.id)
    }
    aplicar((estado) => {
      if (jaEsta(estado)) return estado
      const naPelada = todosOsJogadores(estado)
      const nome = nomeSemRepetir(maiusculas(comoAparece ?? confirmado.nome), naPelada.map((jogador) => jogador.nome))
      // já é da turma: entra com o id dela (senão vira outro jogador no histórico a cada pelada)
      const daTurma = quemChegouNaTurma(turma, naPelada.map((jogador) => jogador.id), nome, confirmado.comConta ? confirmado.id : null)
      const jogador = { ...novoJogador(nome), ...(daTurma && { id: daTurma.id }), ...(confirmado.comConta && { conta: confirmado.id }) }
      // guarda de onde veio: se foi engano, volta para os Confirmados (antes da primeira partida)
      return { ...adicionarJogador(estado, jogador), vieramDoLink: { ...estado.vieramDoLink, [jogador.id]: confirmado.id } }
    })
    marcarNaFila(confirmado.id)
  }, [aplicar, marcarNaFila, turma])

  /** Era a mesma pessoa que já estava na lista: não cria outra; com conta, o jogador passa a ser dela. */
  const mesmaPessoa = useCallback((confirmado: ConfirmadoNaLista, jogadorId: string) => {
    if (confirmado.comConta) aplicar((estado) => ligarConta(estado, jogadorId, confirmado.id))
    marcarNaFila(confirmado.id)
  }, [aplicar, marcarNaFila])

  /** Tocou em "Chegou" por engano: sai da fila e volta para os Confirmados (no link, a pessoa volta a "confirmado"). */
  const voltarParaConfirmados = useCallback((jogadorId: string) => {
    const confirmadoId = app.estado.vieramDoLink?.[jogadorId]
    if (!confirmadoId) return
    aplicar((estado) => {
      const { [jogadorId]: _saiu, ...resto } = estado.vieramDoLink ?? {}
      const semEle = removerJogador(estado, jogadorId)
      // não é "foi embora": não guarda para o "Voltou?"
      return { ...semEle, foramEmbora: (semEle.foramEmbora ?? []).filter((jogador) => jogador.id !== jogadorId), vieramDoLink: resto }
    })
    if (codigo) void obterNuvem().then((nuvem) => nuvem?.voltarParaConfirmados(codigo, confirmadoId)).catch(() => null)
  }, [aplicar, app.estado.vieramDoLink, codigo])

  return { codigo, confirmados, criarLink, meConfirmar, chegou, mesmaPessoa, voltarParaConfirmados }
}
