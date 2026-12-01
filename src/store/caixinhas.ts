// Caixinhas do caixa (PLANO.md, seção 19): criar, acompanhar quem pagou pelo link e lançar no caixa sozinho
// o que o organizador confirma (e tirar o que ele desfaz). O link e o QR são os mesmos do campo pago.

import { useCallback, useEffect, useRef, useState } from 'react'
import { entradasDesfeitas, entradasQueFaltam, pagantes, valorPorPessoaDaCaixinha, type Caixinha, type JogadorDaCaixinha } from '../logic'
import { novoCodigo } from '../logic/torneio'
import { obterNuvem } from '../nuvem'
import type { CobrancaNuvem, Lancamento } from '../nuvem/tipos'
import type { Estado, StatusPagamento } from '../types/pelada'
import { dataDo, dataHoje, reais } from '../utils/formatar'
import { pixCopiaECola } from '../utils/pix'
import { useLembrado } from './lembrado'

/** Caixinhas de quem está logado (null = carregando). */
export function useCaixinhas(): Caixinha[] | null {
  const [caixinhas, setCaixinhas] = useLembrado<Caixinha[] | null>('caixinhas', null, true)
  useEffect(() => {
    let parar = () => {}
    let ativo = true
    void obterNuvem().then((nuvem) => {
      if (!nuvem) return setCaixinhas([])
      if (ativo) parar = nuvem.ouvirCaixinhas(setCaixinhas, () => setCaixinhas([]))
    })
    return () => { ativo = false; parar() }
  }, [])
  return caixinhas
}

/** O que vai para o link do grupo (a mesma página do campo pago, com o nome e o motivo da caixinha). */
function cobrancaDaCaixinha(caixinha: Caixinha): Omit<CobrancaNuvem, 'organizador'> {
  // a do campo (seção 34) é a página "Pagar a pelada" do dia dela, sem o nome de caixinha no topo
  const doCampo = !!caixinha.campo
  return {
    data: doCampo ? dataDo(caixinha.data) : dataHoje(), valor: caixinha.valorPorPessoa,
    pix: pixCopiaECola({ chave: caixinha.chavePix, recebedor: caixinha.recebedor, valor: caixinha.valorPorPessoa, identificador: caixinha.nome }),
    chave: caixinha.chavePix, recebedor: caixinha.recebedor, confirmarAuto: !!caixinha.confirmarAuto,
    jogadores: caixinha.jogadores, ...(!doCampo && { titulo: caixinha.nome }), descricao: caixinha.descricao, ...(caixinha.turma && { turma: caixinha.turma }),
  }
}

/** Quanto sai para cada um no "Dividir o campo" ao encerrar (seção 34): o campo ÷ quem jogou; null = não cobra no fim. */
export function contaDoCampo(estado: Estado): { valor: number; pessoas: number; campo: number } | null {
  const { pagamento } = estado.config
  const pessoas = pagantes(estado).length
  if (!pagamento.ativo || pagamento.modo !== 'proporcional' || pagamento.valorCampo <= 0 || !pessoas) return null
  return { valor: valorPorPessoaDaCaixinha(pagamento.valorCampo, pessoas), pessoas, campo: pagamento.valorCampo }
}

/**
 * "Dividir o campo" (seção 34): ao encerrar, a conta do campo vira a caixinha do campo no caixa da turma, com o valor
 * fechado (o campo ÷ quem jogou) e o link da própria pelada (aba Pagar). Sai o campo do caixa; quem já estava marcado
 * como pago (em dinheiro, durante a pelada) entra pago. `codigo`: o código da pelada.
 */
export async function abrirCobrancaDoCampo(estado: Estado, codigo: string): Promise<void> {
  const conta = contaDoCampo(estado)
  const nuvem = await obterNuvem()
  if (!conta || !nuvem) return
  const { pagamento, turma } = estado.config
  const jogadores = pagantes(estado).map((jogador) => ({ id: jogador.id, nome: jogador.nome }))
  const agora = Date.now()
  const dia = new Date(agora).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  const caixinha: Caixinha = {
    id: `campo-${codigo}-${agora.toString(36)}`, nome: `Campo · ${dia}`, descricao: `${reais(conta.campo)} do campo ÷ ${conta.pessoas} que jogaram`,
    meta: conta.campo, valorPorPessoa: conta.valor, turma: turma ?? null, jogadores, cobranca: codigo,
    chavePix: pagamento.chavePix, recebedor: pagamento.recebedor, data: agora, confirmarAuto: pagamento.confirmarAuto, campo: true,
  }
  await nuvem.publicarCobranca(codigo, cobrancaDaCaixinha(caixinha))
  for (const jogador of jogadores) {
    if (estado.pagamentos[jogador.id]?.status === 'pago') await nuvem.avisarPagamento(codigo, jogador.id, { status: 'pago', nome: jogador.nome, em: agora })
  }
  await nuvem.salvarCaixinha(caixinha)
  await nuvem.lancarNoCaixa([{ id: `${caixinha.id}-campo`, tipo: 'saida', valor: conta.campo, descricao: `Campo · pelada ${dia}`, data: agora, caixinha: caixinha.id, ...(turma && { turma }) }])
}

export type NovaCaixinha = { nome: string; descricao: string; meta: number; turma: string | null; jogadores: JogadorDaCaixinha[]; chavePix: string; recebedor: string }

/** Cria a caixinha e publica o link de pagamento. */
export async function criarCaixinha(dados: NovaCaixinha): Promise<Caixinha> {
  const nuvem = await obterNuvem()
  if (!nuvem) throw new Error('sem nuvem')
  const caixinha: Caixinha = {
    ...dados, id: `c${Date.now().toString(36)}`, cobranca: novoCodigo(), data: Date.now(),
    valorPorPessoa: valorPorPessoaDaCaixinha(dados.meta, dados.jogadores.length),
  }
  await nuvem.publicarCobranca(caixinha.cobranca, cobrancaDaCaixinha(caixinha))
  await nuvem.salvarCaixinha(caixinha)
  return caixinha
}

/** Muda quem participa: o valor por pessoa é refeito e o link passa a mostrar a lista nova (os avisos ficam). */
export async function mudarParticipantes(caixinha: Caixinha, jogadores: JogadorDaCaixinha[]): Promise<Caixinha> {
  const nuvem = await obterNuvem()
  if (!nuvem) throw new Error('sem nuvem')
  const nova: Caixinha = { ...caixinha, jogadores, valorPorPessoa: valorPorPessoaDaCaixinha(caixinha.meta, jogadores.length) }
  await nuvem.publicarCobranca(nova.cobranca, cobrancaDaCaixinha(nova))
  await nuvem.salvarCaixinha(nova)
  return nova
}

export async function encerrarCaixinha(caixinha: Caixinha): Promise<void> {
  await (await obterNuvem())?.salvarCaixinha({ ...caixinha, encerrada: true })
}

/** Quem pagou cada caixinha (por id do jogador), pelo link: avisou (amarelo) ou pago (confirmado). */
export function useStatusDaCaixinha(caixinha: Caixinha): Record<string, StatusPagamento> {
  const [status, setStatus] = useState<Record<string, StatusPagamento>>({})
  useEffect(() => {
    let parar = () => {}
    let ativo = true
    void obterNuvem().then((nuvem) => {
      if (nuvem && ativo) parar = nuvem.ouvirCobranca(caixinha.cobranca, (_cobranca, avisos) =>
        setStatus(Object.fromEntries(Object.entries(avisos).map(([id, aviso]) => [id, aviso.status]))))
    })
    return () => { ativo = false; parar() }
  }, [caixinha.cobranca])
  return status
}

/** O organizador confirma (pago) ou volta para pendente (null). */
export async function marcarNaCaixinha(caixinha: Caixinha, jogador: JogadorDaCaixinha, status: StatusPagamento | null): Promise<void> {
  await (await obterNuvem())?.avisarPagamento(caixinha.cobranca, jogador.id, status ? { status, nome: jogador.nome, em: Date.now() } : null)
}

/** Lança no caixa o que foi confirmado e ainda não entrou, e tira o que foi desfeito (uma vez cada). */
export function useLancarCaixinha(caixinha: Caixinha, status: Record<string, StatusPagamento>, lancamentos: Lancamento[] | null,
  lancar: (movimentos: (Omit<Lancamento, 'id'> & { id?: string })[]) => Promise<void>, apagar: (lancamento: Lancamento) => Promise<void>) {
  const pedidos = useRef(new Set<string>()) // já pedido para a nuvem (o retorno demora)
  const chave = JSON.stringify(status)
  const sincronizar = useCallback(() => {
    if (!lancamentos) return
    const faltam = entradasQueFaltam(caixinha, status, lancamentos, Date.now()).filter((entrada) => !pedidos.current.has(`+${entrada.jogador}`))
    const desfeitas = entradasDesfeitas(caixinha, status, lancamentos).filter((entrada) => !pedidos.current.has(`-${entrada.id}`))
    faltam.forEach((entrada) => pedidos.current.add(`+${entrada.jogador}`))
    desfeitas.forEach((entrada) => pedidos.current.add(`-${entrada.id}`))
    if (faltam.length) void lancar(faltam)
    desfeitas.forEach((entrada) => void apagar(entrada))
    // quem voltou a pendente pode pagar de novo depois
    for (const pedido of [...pedidos.current]) if (pedido.startsWith('+') && status[pedido.slice(1)] !== 'pago') pedidos.current.delete(pedido)
  }, [caixinha, status, lancamentos, lancar, apagar]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(sincronizar, [chave, lancamentos, sincronizar])
}
