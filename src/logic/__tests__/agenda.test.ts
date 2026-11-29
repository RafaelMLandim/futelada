import { describe, expect, it } from 'vitest'
import { codigoDoDia, ehDiaDePelada, proximasDatas, temHorario, textoDaData, textoDaHora, textoDoHorario } from '../agenda'

describe('dia e hora da turma (PLANO.md, seção 28.4)', () => {
  const segunda = new Date(2026, 10, 30, 9, 0) // 30/11/2026 é segunda
  it('texto do horário', () => {
    expect(textoDoHorario({ dias: [1], hora: '20:00' })).toBe('Toda segunda · 20h')
    expect(textoDoHorario({ dias: [4, 1], hora: '19:30' })).toBe('Seg e Qui · 19h30')
    expect(textoDoHorario({ dias: [5, 1, 3], hora: '07:00' })).toBe('Seg, Qua e Sex · 7h')
    expect(textoDaHora('08:15')).toBe('8h15')
  })
  it('só vale com pelo menos um dia e a hora', () => {
    expect(temHorario({ dias: [1], hora: '20:00' })).toBe(true)
    expect(temHorario({ dias: [], hora: '20:00' })).toBe(false)
    expect(temHorario({ dias: [1], hora: '' })).toBe(false)
    expect(temHorario(undefined)).toBe(false)
  })
  it('dia de pelada e o código da lista do dia', () => {
    expect(ehDiaDePelada({ dias: [1, 4], hora: '20:00' }, segunda)).toBe(true)
    expect(ehDiaDePelada({ dias: [2], hora: '20:00' }, segunda)).toBe(false)
    expect(codigoDoDia('t1', segunda)).toBe('t1-20261130')
    expect(codigoDoDia('t1', new Date(2026, 0, 5))).toBe('t1-20260105')
  })
  it('próximas: os dias de pelada depois de hoje, até 6 dias adiante', () => {
    const domingo = new Date(2026, 10, 29, 10, 0)
    const datas = proximasDatas({ dias: [0, 2, 5], hora: '19:00' }, domingo) // dom, ter e sex
    expect(datas.map((data) => textoDaData(data, domingo))).toEqual(['Ter, 01/12', 'Sex, 04/12']) // o próximo domingo fica de fora
    expect(textoDaData(new Date(2026, 10, 30), domingo)).toBe('Amanhã')
  })
})
