// "Peladas de hoje" (PLANO.md, seções 28.1 e 28.4): o que quem é da turma vê na parte Pelada do app, sem link.
// No dia da pelada (pela agenda da turma), a lista aberta com "Vou jogar", antes mesmo de o organizador abrir a pelada;
// depois do primeiro apito, o jogo ao vivo. Turma sem dia e hora: só aparece quando o organizador começa a pelada.

import { useEffect, useMemo, useState } from 'react'
import { todosOsJogadores } from '../logic'
import { codigoDoDia, ehDiaDePelada, proximasDatas, temHorario, textoDaData, textoDaHora, type Horario } from '../logic/agenda'
import { obterNuvem } from '../nuvem'
import type { AgendaDaTurma, ConfirmadoNaLista, PeladaCompartilhada } from '../nuvem/tipos'
import { useBloqueadas } from './bloqueios'
import { usePeladasDaTurma } from './compartilhamento'
import { useConta } from './conta'
import { completarEstado } from './migracao'
import { useTurmas } from './turmas'

export type PeladaDeHoje = {
  codigo: string
  nome: string // o nome da turma
  horario: Horario | null // null = turma sem dia e hora (só aparece depois que o organizador começa)
  organizador: string
  nomeDoDono: string | null
  aoVivo: PeladaCompartilhada | null // a pelada na nuvem (null = o organizador ainda não começou)
  comecou: boolean // já teve apito (o jogo está rolando ou já rolou)
  confirmados: number
  euConfirmado: boolean
  noControle: boolean // o dono passou o controle para esta conta
  minha: boolean // esta conta organiza a turma e ninguém começou ainda (seção 28.6): o botão é "Começar"
  organizo: boolean // esta conta é organizadora da turma (seção 33): retoma o controle da pelada de outro organizador
  turma: string // o id da turma
}

/** A pelada já teve apito. */
export const peladaComecou = (pelada: PeladaCompartilhada | null) => !!pelada && (!!pelada.app.estado.emCampo || pelada.app.estado.historico.length > 0)

/**
 * As agendas: as das turmas em que esta conta joga (da nuvem) e as das turmas que ela organiza (com dia e hora;
 * seção 28.6), e o dia de hoje (muda à meia-noite).
 */
function useAgendas() {
  const conta = useConta()
  const eu = conta.perfil?.uid ?? null
  const { turmas } = useTurmas()
  const [agendas, setAgendas] = useState<AgendaDaTurma[] | null>(null)
  // a data muda à meia-noite: confere de minuto em minuto
  const [agora, setAgora] = useState(() => new Date())
  useEffect(() => {
    const relogio = window.setInterval(() => setAgora(new Date()), 60_000)
    return () => clearInterval(relogio)
  }, [])
  useEffect(() => {
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (!nuvem) { setAgendas([]); return }
      if (vivo) parar = nuvem.ouvirAgendas(setAgendas, () => setAgendas([]))
    })
    return () => { vivo = false; parar() }
  }, [])
  // as turmas que esta conta organiza (dona ou co-organizadora, seção 33): vêm das turmas, não da agenda
  const organizo = new Set((turmas ?? []).map((turma) => turma.id))
  const minhas: AgendaDaTurma[] = !eu ? [] : (turmas ?? []).flatMap((turma) => (temHorario(turma)
    ? [{ turma: turma.id, dono: turma.dono ?? eu, nomeDoDono: turma.dono && turma.dono !== eu ? (turma.nomesDosOrganizadores?.[turma.dono] ?? null) : null, nomeDaTurma: turma.nome, dias: turma.dias, hora: turma.hora, contas: [] }] : []))
  // as peladas de quem esta conta bloqueou não aparecem (seção 37)
  const bloqueadas = new Set(useBloqueadas().map((item) => item.id))
  const dosOutros = agendas?.filter((agenda) => agenda.dono !== eu && !organizo.has(agenda.turma) && !bloqueadas.has(agenda.dono)) ?? null
  return { agendas: dosOutros && [...minhas, ...dosOutros], agora, eu, organizo, bloqueadas }
}

/** Pelada que ainda vai acontecer (outro dia): só para saber, a presença abre no dia. */
export type ProximaPelada = { chave: string; nome: string; data: Date; quando: string; hora: string; nomeDoDono: string | null; minha: boolean }

/**
 * A próxima pelada de cada turma desta conta (uma linha por turma, seção 28.6), depois de hoje e em até 7 dias, da
 * mais perto para a mais longe (null = carregando). Só a próxima: a semana inteira de quem joga em várias turmas ficava longa.
 */
export function useProximasPeladas(): ProximaPelada[] | null {
  const { agendas, agora, organizo } = useAgendas()
  const dia = agora.toDateString()
  const organizadas = [...organizo].sort().join(',')
  return useMemo(() => agendas && agendas
    .flatMap((agenda) => proximasDatas(agenda, new Date(dia), 7).slice(0, 1).map((data) => ({
      chave: `${agenda.turma}-${data.getTime()}`, nome: agenda.nomeDaTurma, data, quando: textoDaData(data, new Date(dia)), hora: agenda.hora, nomeDoDono: agenda.nomeDoDono, minha: organizadas.split(',').includes(agenda.turma),
    })))
    .sort((a, b) => a.data.getTime() - b.data.getTime() || a.hora.localeCompare(b.hora)), [agendas, dia, organizadas])
}

/** As peladas de hoje desta conta (null = carregando). */
export function usePeladasDeHoje(): PeladaDeHoje[] | null {
  const aoVivo = usePeladasDaTurma()
  const { agendas, agora, eu, organizo, bloqueadas } = useAgendas()

  // as agendas de hoje (a presença abre só no dia) e o código da lista do dia de cada uma
  const dia = agora.toDateString()
  const deHoje = useMemo(() => (agendas ?? [])
    .filter((agenda) => ehDiaDePelada(agenda, new Date(dia)))
    .map((agenda) => ({ agenda, codigo: codigoDoDia(agenda.turma, new Date(dia)) })), [agendas, dia])
  const codigos = deHoje.map((item) => item.codigo).join(',')

  // de cada pelada de hoje: quem confirmou e a pelada na nuvem (se o organizador já começou)
  const [listas, setListas] = useState<Record<string, ConfirmadoNaLista[]>>({})
  const [peladas, setPeladas] = useState<Record<string, PeladaCompartilhada | null>>({})
  useEffect(() => {
    if (!codigos) return
    const paradas: (() => void)[] = []
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (!nuvem || !vivo) return
      for (const codigo of codigos.split(',')) {
        paradas.push(
          nuvem.ouvirLista(codigo, (_dados, confirmados) => setListas((antes) => ({ ...antes, [codigo]: confirmados })), () => null),
          nuvem.ouvirPeladaCompartilhada(codigo, (pelada) => setPeladas((antes) => ({ ...antes, [codigo]: pelada })), () => null),
        )
      }
    })
    return () => { vivo = false; paradas.forEach((parar) => parar()) }
  }, [codigos])

  if (agendas === null || aoVivo === null) return null
  const daAgenda: PeladaDeHoje[] = deHoje.flatMap(({ agenda, codigo }) => {
    const pelada = peladas[codigo] ?? null
    if (pelada?.encerrada) return [] // acabou: sai da lista
    const confirmados = listas[codigo] ?? []
    // outro organizador já começou (seção 33): esta conta acompanha e pode retomar, não começa outra
    const organizoEsta = organizo.has(agenda.turma)
    const deOutro = !!pelada && pelada.dono !== eu
    return [{
      codigo, nome: agenda.nomeDaTurma, horario: { dias: agenda.dias, hora: agenda.hora }, organizador: agenda.dono,
      nomeDoDono: pelada?.nomeDoDono ?? agenda.nomeDoDono, aoVivo: pelada, comecou: peladaComecou(pelada),
      confirmados: confirmados.length, euConfirmado: !!eu && confirmados.some((item) => item.id === eu),
      noControle: !!eu && pelada?.controlador === eu && deOutro, minha: organizoEsta && !deOutro, organizo: organizoEsta, turma: agenda.turma,
    }]
  })
  // as peladas ao vivo de turmas sem dia e hora (ou de outro dia): como antes, só depois que o organizador começa
  const jaTem = new Set(daAgenda.map((item) => item.codigo))
  const soAoVivo: PeladaDeHoje[] = aoVivo.filter((pelada) => !jaTem.has(pelada.codigo) && (!bloqueadas.has(pelada.dono) || (!!pelada.turma && organizo.has(pelada.turma)))).map((pelada) => ({
    codigo: pelada.codigo, nome: pelada.nomeDaTurma ?? 'Pelada', horario: null, organizador: pelada.dono, nomeDoDono: pelada.nomeDoDono,
    aoVivo: pelada, comecou: peladaComecou(pelada), confirmados: 0, euConfirmado: false, noControle: !!eu && pelada.controlador === eu,
    minha: false, organizo: !!pelada.turma && organizo.has(pelada.turma), turma: pelada.turma ?? '',
  }))
  // ao vivo primeiro, depois as listas abertas
  return [...daAgenda, ...soAoVivo].sort((a, b) => Number(b.comecou) - Number(a.comecou))
}

/** O que está acontecendo no jogo agora: a partida rolando (com o placar) ou o intervalo entre os jogos. */
function situacaoDoJogo(pelada: PeladaCompartilhada): string {
  const estado = completarEstado(pelada.app.estado)
  const jogadores = todosOsJogadores(estado).length
  const jogos = estado.historico.length
  // o placar primeiro ("1 × 0 · Time 1 x Time 2"): número de time colado no placar confunde
  if (estado.emCampo) return `${jogos + 1}º jogo · ${estado.placar[0]} × ${estado.placar[1]} · Time ${estado.emCampo.A.numero} x Time ${estado.emCampo.B.numero}`
  if (jogos > 0) return `Entre os jogos · ${jogos} ${jogos === 1 ? 'jogo' : 'jogos'} · ${jogadores} na lista`
  return `Montando a lista · ${jogadores} ${jogadores === 1 ? 'jogador' : 'jogadores'}`
}

/** A linha de baixo e o botão de cada pelada. */
export function resumoDaPeladaDeHoje(pelada: PeladaDeHoje): { detalhe: string; acao: string } {
  const hora = pelada.horario ? `${textoDaHora(pelada.horario.hora)} · ` : ''
  const quantosConfirmados = `${pelada.confirmados} ${pelada.confirmados === 1 ? 'confirmado' : 'confirmados'}`
  // a turma desta conta: quem organiza começa (os confirmados pelo app já estão na lista do dia)
  if (pelada.minha) return { detalhe: `Sua · Hoje · ${hora}${quantosConfirmados}`, acao: 'Começar' }
  if (pelada.noControle) return { detalhe: `Você está no controle${pelada.aoVivo ? ` · ${situacaoDoJogo(pelada.aoVivo)}` : ''}`, acao: 'Marcar' }
  // outro organizador da turma começou (seção 33): esta conta acompanha e pode retomar o controle
  if (pelada.organizo && pelada.aoVivo) return { detalhe: `${pelada.aoVivo.nomeDoControlador ?? pelada.nomeDoDono ?? 'Outro organizador'} marcando · ${situacaoDoJogo(pelada.aoVivo)}`, acao: 'Abrir' }
  if (pelada.comecou && pelada.aoVivo) return { detalhe: `● Ao vivo · ${situacaoDoJogo(pelada.aoVivo)}`, acao: 'Assistir' }
  // turma sem dia e hora: só aparece depois que o organizador começa (sem a contagem de confirmados)
  if (!pelada.horario && pelada.aoVivo) return { detalhe: situacaoDoJogo(pelada.aoVivo), acao: 'Abrir' }
  const quantos = `${pelada.confirmados} ${pelada.confirmados === 1 ? 'confirmado' : 'confirmados'}`
  return pelada.euConfirmado
    ? { detalhe: `Hoje · ${hora}${quantos} · ✓ você vai`, acao: 'Ver lista' }
    : { detalhe: `Hoje · ${hora}${quantos}`, acao: 'Vou jogar' }
}

