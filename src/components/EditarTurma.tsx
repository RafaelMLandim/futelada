// Editar a turma (PLANO.md, seção 28.5): o nome, os dias e a hora. O id da turma não muda, então o histórico, o
// ranking, o caixa e as cartas de todo mundo continuam ligados a ela (só passam a mostrar o nome novo).

import { useState, type FormEvent } from 'react'
import { NOMES_DOS_DIAS, temHorario, type Horario } from '../logic/agenda'
import type { Turma } from '../nuvem/tipos'
import { peladasDaTurma } from '../logic'
import { useConta, useHistorico } from '../store/conta'
import { useConfirmar } from '../utils/confirmacao'
import { useTurmas } from '../store/turmas'
import { maiusculas, normalizarNome } from '../utils/formatar'
import { OrganizadoresDaTurma } from './OrganizadoresDaTurma'

/** Os dias da semana (pode mais de um: a mesma turma joga segunda e quinta) e a hora da pelada. */
export function EscolherHorario({ horario, aoMudar }: { horario: Horario; aoMudar: (horario: Horario) => void }) {
  const alternar = (dia: number) => aoMudar({ ...horario, dias: horario.dias.includes(dia) ? horario.dias.filter((item) => item !== dia) : [...horario.dias, dia].sort((a, b) => a - b) })
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div role="group" aria-label="Dias da pelada" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
        {NOMES_DOS_DIAS.map((nome, dia) => (
          <button key={nome} type="button" aria-pressed={horario.dias.includes(dia)} className={'btn sm' + (horario.dias.includes(dia) ? '' : ' w')}
            style={{ padding: 0, fontSize: 13 }} onClick={() => alternar(dia)}>{nome}</button>
        ))}
      </div>
      <label className="row" style={{ gap: 8 }}>
        <span style={{ fontWeight: 600 }}>Hora</span>
        <input className="inp" type="time" aria-label="Hora da pelada" value={horario.hora} style={{ flex: 1 }}
          onChange={(evento) => aoMudar({ ...horario, hora: evento.target.value })} />
      </label>
    </div>
  )
}

/** A janela de editar a turma: Salvar só salva (não começa pelada nenhuma). */
export function EditarTurma({ turma, aoFechar }: { turma: Turma; aoFechar: () => void }) {
  const { turmas, editar, remover } = useTurmas()
  const conta = useConta()
  const { peladas } = useHistorico()
  const confirmar = useConfirmar()
  const [nome, setNome] = useState(turma.nome)
  const [horario, setHorario] = useState<Horario>({ dias: turma.dias ?? [], hora: turma.hora ?? '' })
  const [aviso, setAviso] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const salvar = async (evento: FormEvent) => {
    evento.preventDefault()
    const limpo = nome.trim()
    if (!limpo) return
    // o mesmo cuidado de criar: duas turmas com o mesmo nome confundem a escolha e o histórico
    if (turmas?.some((outra) => outra.id !== turma.id && normalizarNome(outra.nome) === normalizarNome(limpo))) return setAviso('Já existe outra turma com esse nome.')
    if (!temHorario(horario)) return setAviso('Escolha o dia e a hora da pelada.')
    setSalvando(true)
    const deuCerto = await editar(turma.id, { nome: limpo, ...horario }, conta.perfil?.nome ?? null).then(() => true, () => false)
    setSalvando(false)
    if (!deuCerto) return setAviso('Não deu para salvar. Confira a internet e tente de novo.')
    aoFechar()
  }

  // remover fica aqui dentro (não ao lado de "Nova turma"): apaga o histórico da turma, então só digitando o nome
  const removerTurma = () => {
    const daTurma = peladasDaTurma(peladas ?? [], turma.id, turmas?.[0]?.id ?? null)
    const quantas = `${daTurma.length} ${daTurma.length === 1 ? 'pelada' : 'peladas'}`
    confirmar({
      titulo: 'Remover turma',
      mensagem: `Excluir a turma ${turma.nome} remove o histórico dela (${quantas}). As cartas dos jogadores não mudam. Deseja confirmar?`,
      botao: 'Remover', perigo: true,
      digitar: turma.nome,
      aoConfirmar: () => { aoFechar(); void remover(turma.id, daTurma.map((pelada) => pelada.id)) },
    })
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Editar turma" onClick={aoFechar}>
      <form className="panel" onClick={(evento) => evento.stopPropagation()} onSubmit={(evento) => void salvar(evento)}>
        <div className="ph">Editar turma</div>
        <div className="pb" style={{ display: 'grid', gap: 12, color: 'var(--navy)' }}>
          <label style={{ display: 'grid', gap: 6 }}>
            <span style={{ fontWeight: 600 }}>Nome</span>
            <input className="inp" maxLength={40} value={nome} onChange={(evento) => { setNome(maiusculas(evento.target.value)); setAviso(null) }} />
          </label>
          <div style={{ fontWeight: 600 }}>Quando é a pelada?</div>
          <EscolherHorario horario={horario} aoMudar={(novo) => { setHorario(novo); setAviso(null) }} />
          <div className="mut" style={{ fontSize: 13 }}>Nada no histórico se perde se você alterar esses dados.</div>
          <OrganizadoresDaTurma turma={turmas?.find((atual) => atual.id === turma.id) ?? turma} aoSair={aoFechar} />
          {aviso && <div role="status" style={{ color: 'var(--vermelho)', fontWeight: 600 }}>{aviso}</div>}
          <button className="btn" type="submit" disabled={!nome.trim() || !temHorario(horario) || salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button>
          <button className="btn w sm" type="button" onClick={aoFechar}>Cancelar</button>
          {/* remover: só o dono (seção 33); o co-organizador sai da organização na lista acima */}
          {(!turma.dono || turma.dono === conta.perfil?.uid) && <button className="lnk" type="button" style={{ justifySelf: 'center', color: 'var(--vermelho)' }} onClick={removerTurma}>Remover esta turma</button>}
        </div>
      </form>
    </div>
  )
}
