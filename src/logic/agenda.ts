// Dia e hora da turma (PLANO.md, seção 28.4): "toda segunda, 20h". No dia da pelada, quem é da turma entra na
// lista pelo app, sem link e antes de o organizador abrir a pelada. A lista do dia tem um código fixo (turma + data),
// assim quem confirma e o organizador caem na mesma lista sem combinar nada.

/** 0 = domingo … 6 = sábado (como Date.getDay). */
export const NOMES_DOS_DIAS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const
const NOMES_INTEIROS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'] as const

export type Horario = { dias: number[]; hora: string } // hora "20:00"

/** A turma tem dia e hora válidos. */
export const temHorario = (horario: Partial<Horario> | null | undefined): horario is Horario =>
  !!horario?.dias?.length && /^\d{2}:\d{2}$/.test(horario.hora ?? '')

/** "20h" ou "20h30". */
export function textoDaHora(hora: string): string {
  const [horas, minutos] = hora.split(':')
  return `${Number(horas)}h${minutos === '00' ? '' : minutos}`
}

/** "Toda segunda · 20h", "Seg e Qui · 20h", "Seg, Qua e Sex · 20h". */
export function textoDoHorario({ dias, hora }: Horario): string {
  const ordem = [...dias].sort((a, b) => a - b)
  const nomes = ordem.length === 1 ? [`Toda ${NOMES_INTEIROS[ordem[0]]}`] : ordem.map((dia) => NOMES_DOS_DIAS[dia])
  const juntos = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(', ')} e ${nomes[nomes.length - 1]}`
  return `${juntos} · ${textoDaHora(hora)}`
}

/** Hoje é dia de pelada da turma. */
export const ehDiaDePelada = (horario: Horario, agora: Date) => horario.dias.includes(agora.getDay())

/** O código da lista do dia: a turma e a data ("abc123-20261130"). O mesmo para quem confirma e para o organizador. */
export function codigoDoDia(turma: string, agora: Date): string {
  const data = `${agora.getFullYear()}${String(agora.getMonth() + 1).padStart(2, '0')}${String(agora.getDate()).padStart(2, '0')}`
  return `${turma}-${data}`
}

/** Os próximos dias de pelada depois de hoje, nos próximos `dias` dias (hoje não entra: hoje é "Peladas de hoje"). */
export function proximasDatas(horario: Horario, agora: Date, dias = 6): Date[] {
  const datas: Date[] = []
  for (let adiante = 1; adiante <= dias; adiante++) {
    const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + adiante)
    if (horario.dias.includes(data.getDay())) datas.push(data)
  }
  return datas
}

/** "Amanhã", ou "Qui, 03/12". */
export function textoDaData(data: Date, agora: Date): string {
  const amanha = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + 1)
  if (data.toDateString() === amanha.toDateString()) return 'Amanhã'
  return `${NOMES_DOS_DIAS[data.getDay()]}, ${String(data.getDate()).padStart(2, '0')}/${String(data.getMonth() + 1).padStart(2, '0')}`
}
