// "Peladas que organizo" (PLANO.md, seção 28.6): as turmas da conta, com o dia, a hora e "Editar" (nome, dias,
// hora e remover). Toda pelada nova pertence a uma turma (seção 15): no dia, ela aparece em "Peladas de hoje" com
// "Começar"; nos outros dias, a própria linha da turma tem "Jogar hoje" (pelada extra, fora da agenda). Quem não
// organiza nenhuma vê só "Organizar uma pelada", discreto.

import { useState, type FormEvent } from 'react'
import { nomeSugerido, resumoDasTurmas } from '../logic'
import { ehDiaDePelada, temHorario, textoDoHorario, type Horario } from '../logic/agenda'
import type { Turma } from '../nuvem/tipos'
import { useConta, useHistorico } from '../store/conta'
import { useTurmas } from '../store/turmas'
import { maiusculas, normalizarNome } from '../utils/formatar'
import { EditarTurma, EscolherHorario } from './EditarTurma'
import { Icone } from './Icone'

const qtd = (numero: number, um: string, varios: string) => `${numero} ${numero === 1 ? um : varios}`

/** `aoComecar`: começa uma pelada da turma (`criadaAgora`: a turma acabou de ser criada; a nuvem demora a listar). */
export function PeladasQueOrganizo({ aoComecar }: { aoComecar: (turma: string, criadaAgora: boolean) => void }) {
  const { turmas } = useTurmas()
  const { peladas } = useHistorico()
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState<Turma | null>(null)
  const [hoje] = useState(() => new Date())

  if (turmas === null) return <div className="vazio">Carregando as turmas…</div>
  if (criando) return <NovaTurma turmas={turmas} aoCriar={(turma) => aoComecar(turma, true)} aoVoltar={() => setCriando(false)} />
  // quem só joga: nada de formulário de organizador, só a porta para começar a organizar
  if (turmas.length === 0) {
    return <button className="lnk" style={{ justifySelf: 'center', color: '#fff' }} onClick={() => setCriando(true)}>+ Organizar uma pelada</button>
  }
  const peladasPorTurma = new Map(resumoDasTurmas(turmas, peladas ?? [], hoje).map((turma) => [turma.id, turma.peladas]))

  return (
    <section className="panel">
      <div className="ph">Peladas que organizo</div>
      {turmas.map((turma) => {
        // hoje é dia dela: o "Começar" já está em "Peladas de hoje"; nos outros dias, "Jogar hoje" faz uma pelada extra
        const ehHoje = temHorario(turma) && ehDiaDePelada(turma, hoje)
        return (
        <div key={turma.id} className="tr" style={{ minHeight: 56, padding: '8px 12px', color: 'var(--navy)', gap: 8 }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="num" style={{ display: 'block', fontSize: 18, lineHeight: 1.1, textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{turma.nome}</span>
            <span className="mut" style={{ display: 'block', fontSize: 13 }}>
              {temHorario(turma) ? textoDoHorario(turma) : 'Sem dia e hora'} · {(peladasPorTurma.get(turma.id) ?? 0) ? qtd(peladasPorTurma.get(turma.id) ?? 0, 'pelada', 'peladas') : 'nenhuma pelada ainda'}
            </span>
          </span>
          <button className="ib s" aria-label={`Editar ${turma.nome}`} title="Editar" onClick={() => setEditando(turma)}><Icone nome="editar" tamanho={18} /></button>
          {ehHoje
            ? <span className="tag" style={{ height: 30, fontSize: 14, flex: 'none' }}>É hoje ↑</span>
            : <button className="tag t-y" style={{ height: 30, fontSize: 16, flex: 'none', border: 0, cursor: 'pointer' }} onClick={() => aoComecar(turma.id, false)}>Jogar hoje →</button>}
        </div>
        )
      })}
      <div className="pb" style={{ display: 'grid', gap: 8, justifyItems: 'center' }}>
        {turmas.some((turma) => !(temHorario(turma) && ehDiaDePelada(turma, hoje))) && (
          <div className="mut" style={{ fontSize: 13, textAlign: 'center' }}>Jogar hoje: uma pelada extra, fora dos dias da turma (vai para o mesmo histórico).</div>
        )}
        <button className="chip" onClick={() => setCriando(true)}><Icone nome="mais" tamanho={16} /> Nova turma</button>
      </div>
      {editando && <EditarTurma turma={editando} aoFechar={() => setEditando(null)} />}
    </section>
  )
}

/** Criar a turma: o nome, os dias e a hora (obrigatórios). Ao criar, já começa a pelada dela. */
function NovaTurma({ turmas, aoCriar, aoVoltar }: { turmas: Turma[]; aoCriar: (turma: string) => void; aoVoltar: () => void }) {
  const { criar, editar } = useTurmas()
  const conta = useConta()
  const [hoje] = useState(() => new Date())
  const [nome, setNome] = useState(() => (turmas.length === 0 ? nomeSugerido(hoje) : ''))
  // na turma nova, já vem o dia de hoje; a hora a pessoa escolhe
  const [horario, setHorario] = useState<Horario>(() => ({ dias: [hoje.getDay()], hora: '' }))
  const [aviso, setAviso] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const criarTurma = async (evento: FormEvent) => {
    evento.preventDefault()
    const limpo = nome.trim()
    if (!limpo) return
    if (turmas.some((turma) => normalizarNome(turma.nome) === normalizarNome(limpo))) return setAviso('Já existe uma turma com esse nome.')
    if (!temHorario(horario)) return setAviso('Escolha o dia e a hora da pelada.')
    setSalvando(true)
    const id = await criar(limpo).catch(() => null)
    setSalvando(false)
    if (!id) return setAviso('Não deu para criar a turma. Confira a internet e tente de novo.')
    void editar(id, { nome: limpo, ...horario }, conta.perfil?.nome ?? null).catch(() => null)
    aoCriar(id)
  }

  return (
    <section className="panel">
      <div className="ph">{turmas.length === 0 ? 'Organizar uma pelada' : 'Nova turma'}</div>
      <form className="pb" style={{ display: 'grid', gap: 12 }} onSubmit={(evento) => void criarTurma(evento)}>
        <div style={{ fontWeight: 600, lineHeight: 1.4 }}>
          {turmas.length === 0 ? 'Dê um nome para a sua pelada. Ele separa os jogadores, o histórico e o ranking de cada grupo.' : 'Nome da nova turma'}
        </div>
        <label style={{ display: 'flex' }}>
          <span className="vh">Nome da turma</span>
          <input className="inp" autoFocus maxLength={40} placeholder="Ex.: PELADA DE TERÇA" value={nome}
            onChange={(evento) => { setNome(maiusculas(evento.target.value)); setAviso(null) }} />
        </label>
        <div style={{ fontWeight: 600 }}>Quando é a pelada?</div>
        <EscolherHorario horario={horario} aoMudar={(novo) => { setHorario(novo); setAviso(null) }} />
        {aviso && <div role="status" style={{ color: 'var(--vermelho)', fontWeight: 600 }}>{aviso}</div>}
        <button className="btn" type="submit" disabled={!nome.trim() || !temHorario(horario) || salvando}>{salvando ? 'Criando…' : 'Criar e começar'}</button>
        <button className="lnk" type="button" style={{ justifySelf: 'center' }} onClick={aoVoltar}>Voltar</button>
      </form>
    </section>
  )
}
