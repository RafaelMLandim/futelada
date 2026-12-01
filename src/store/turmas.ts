// Turmas e os jogadores de cada uma (PLANO.md, seção 15). Desde a seção 33, a turma é compartilhada entre os
// organizadores (`turmas/{id}`); as turmas de antes, na conta, são copiadas para lá na primeira vez.

import { useCallback, useEffect, useRef, useState } from 'react'
import { jogaramNaPelada, turmaDoHistorico, type JogadorDaTurma } from '../logic'
import type { Horario } from '../logic/agenda'
import { obterNuvem } from '../nuvem'
import type { PeladaNoHistorico, Turma } from '../nuvem/tipos'
import type { Estado } from '../types/pelada'
import { useLembrado } from './lembrado'

let seq = 0
const novoId = () => `t${Date.now().toString(36)}${(seq++).toString(36)}`

/** As turmas da conta (null = carregando). */
export function useTurmas() {
  const [turmas, setTurmas] = useLembrado<Turma[] | null>('turmas', null, true)
  useEffect(() => {
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((n) => {
      if (!n) { setTurmas([]); return }
      if (vivo) parar = n.ouvirTurmas(setTurmas)
    })
    return () => { vivo = false; parar() }
  }, [])
  const criar = useCallback(async (nome: string) => (await obterNuvem())!.criarTurma(nome.trim()), [])
  const remover = useCallback(async (turma: string, peladas: string[]) => (await obterNuvem())?.removerTurma(turma, peladas), [])
  /** Nome, dias e hora da turma (seções 28.4 e 28.5): grava na turma e na agenda que a turma vê. O id não muda. */
  const editar = useCallback(async (turma: string, dados: Horario & { nome: string }, nomeDoDono: string | null) =>
    (await obterNuvem())?.editarTurma(turma, dados, nomeDoDono), [])
  const convidar = useCallback(async (turma: string, conta: string, nome: string | null) => (await obterNuvem())?.convidarOrganizador(turma, conta, nome), [])
  const tirar = useCallback(async (turma: string, conta: string) => (await obterNuvem())?.tirarOrganizador(turma, conta), [])
  const passar = useCallback(async (turma: string, conta: string) => (await obterNuvem())?.passarOrganizacao(turma, conta), [])
  return { turmas, criar, remover, editar, convidar, tirar, passar }
}

/** Jogadores de uma turma (vazio sem turma). */
export function useJogadoresDaTurma(turma: string | null): JogadorDaTurma[] {
  const [jogadores, setJogadores] = useState<{ de: string | null; lista: JogadorDaTurma[] }>({ de: null, lista: [] })
  useEffect(() => {
    if (!turma) return
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((n) => {
      if (n && vivo) parar = n.ouvirJogadoresDaTurma(turma, (lista) => setJogadores({ de: turma, lista }))
    })
    return () => { vivo = false; parar() }
  }, [turma])
  return turma && jogadores.de === turma ? jogadores.lista : []
}

/** Pelada encerrada: quem jogou ganha +1 de presença na turma (os novos entram nela). */
export async function registrarNaTurma(estado: Estado, data: number) {
  const turma = estado.config.turma
  if (!turma) return
  // quem jogou ligado à conta fica com ela na turma: na próxima pelada, a sugestão já entra ligada (pontua na carta)
  const jogadores = jogaramNaPelada(estado).map(({ id, nome, conta }) => ({ id, nome, ...(conta && { conta }) }))
  if (jogadores.length) await (await obterNuvem())?.registrarPeladaNaTurma(turma, jogadores, data)
}

/**
 * Primeira vez (há peladas no histórico e nenhuma turma): cria "Minha pelada" com os jogadores dessas
 * peladas e liga as peladas a ela. Roda uma vez só.
 */
export function useImportarTurmaAntiga(turmas: Turma[] | null, peladas: PeladaNoHistorico[] | null) {
  const feito = useRef(false)
  useEffect(() => {
    if (feito.current || !turmas || !peladas || turmas.length > 0 || peladas.length === 0) return
    // pelada com turma: a conta já teve turma (está migrando, seção 33, ou sem internet); não cria outra
    if (peladas.some((pelada) => pelada.turma)) return
    feito.current = true
    void (async () => {
      const n = await obterNuvem()
      if (!n) return
      const id = await n.criarTurma('Minha pelada')
      await n.importarTurma(id, turmaDoHistorico(peladas, novoId), peladas.map((p) => p.id))
    })().catch((e) => console.error('Não deu para montar a turma com as peladas antigas', e))
  }, [turmas, peladas])
}
