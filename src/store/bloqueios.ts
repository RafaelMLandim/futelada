// Bloquear outra conta (PLANO.md, seção 37). Quem bloqueia deixa de ver a foto e o nome que a pessoa escolheu, as
// confirmações dela pelo link e as peladas que ela organiza. Só vale para quem bloqueou, e a outra pessoa não é avisada.
// Fica na conta (usuarios/{uid}/bloqueados) e uma cópia no celular, para valer na hora e sem internet.

import { useEffect, useSyncExternalStore } from 'react'
import { obterNuvem } from '../nuvem'
import type { ContaBloqueada } from '../nuvem/tipos'
import { donoDoCelular } from './donoDoCelular'

const CHAVE = 'contas:bloqueadas'
export const NOME_DO_BLOQUEADO = 'Jogador bloqueado'
const NENHUMA: ContaBloqueada[] = []
const ouvintes = new Set<() => void>()
// a mesma lista enquanto nada muda (o React compara a referência)
let lido: { dono: string; bruto: string; lista: ContaBloqueada[] } | null = null

/** As contas que quem está logado bloqueou, da mais nova para a mais antiga. */
export function contasBloqueadas(): ContaBloqueada[] {
  const dono = donoDoCelular()
  if (!dono) return NENHUMA
  try {
    const bruto = localStorage.getItem(CHAVE) ?? '{}'
    if (lido?.dono === dono && lido.bruto === bruto) return lido.lista
    const lista = (JSON.parse(bruto) as Record<string, ContaBloqueada[]>)[dono]
    lido = { dono, bruto, lista: Array.isArray(lista) ? lista : NENHUMA }
    return lido.lista
  } catch {
    return NENHUMA
  }
}

export const contaBloqueada = (conta: string | null | undefined) => !!conta && contasBloqueadas().some((item) => item.id === conta)

/** O nome para mostrar: o de quem foi bloqueado não aparece. */
export const nomeVisivel = (conta: string | null | undefined, nome: string) => (contaBloqueada(conta) ? NOME_DO_BLOQUEADO : nome)

/** Guarda a cópia do celular (de `dono`) e avisa as telas. */
export function guardarBloqueadas(dono: string, lista: ContaBloqueada[]) {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CHAVE) ?? '{}') as Record<string, ContaBloqueada[]>
    guardadas[dono] = [...lista].sort((a, b) => b.data - a.data)
    localStorage.setItem(CHAVE, JSON.stringify(guardadas))
  } catch {
    // sem armazenamento: vale o que está na nuvem quando ela responder
  }
  ouvintes.forEach((ouvinte) => ouvinte())
}

/** Bloqueia: vale na hora neste celular; na conta, grava em seguida (sem internet, sobe quando ela voltar). */
export function bloquearConta(conta: string, nome: string) {
  const dono = donoDoCelular()
  if (!dono || dono === conta) return
  const nova: ContaBloqueada = { id: conta, nome, data: Date.now() }
  guardarBloqueadas(dono, [nova, ...contasBloqueadas().filter((item) => item.id !== conta)])
  void obterNuvem().then((nuvem) => nuvem?.bloquearConta(nova)).catch((erro) => console.error('Não deu para guardar o bloqueio na conta', erro))
}

export function desbloquearConta(conta: string) {
  const dono = donoDoCelular()
  if (!dono) return
  guardarBloqueadas(dono, contasBloqueadas().filter((item) => item.id !== conta))
  void obterNuvem().then((nuvem) => nuvem?.desbloquearConta(conta)).catch((erro) => console.error('Não deu para tirar o bloqueio da conta', erro))
}

// uma escuta só para o app inteiro (várias telas usam ao mesmo tempo)
let ouvindo = false
function ouvirDaConta() {
  if (ouvindo) return
  ouvindo = true
  void obterNuvem().then((nuvem) => nuvem?.ouvirBloqueadas(guardarBloqueadas)).catch(() => { ouvindo = false })
}

/** As contas bloqueadas; a tela muda sozinha ao bloquear ou desbloquear. */
export function useBloqueadas(): ContaBloqueada[] {
  useEffect(ouvirDaConta, [])
  return useSyncExternalStore((ouvinte) => { ouvintes.add(ouvinte); return () => ouvintes.delete(ouvinte) }, contasBloqueadas)
}
