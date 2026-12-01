// "Peladas que organizo" (PLANO.md, seção 28.6): as turmas da conta, com o dia e a hora. Os três pontinhos de cada
// turma (o mesmo padrão das opções do jogador na Lista) abrem "Começar" (no dia dela, o mesmo de "Peladas de hoje")
// ou "Jogar hoje" (nos outros dias: uma pelada extra, fora da agenda) e "Editar" (nome, dias, hora e remover). Toda pelada nova
// pertence a uma turma (seção 15). Quem não organiza nenhuma vê um painel com "Organizar uma pelada" (não um link solto: a tela de quem acabou de entrar ficava vazia).

import { useState, type FormEvent } from 'react'
import { nomeSugerido, resumoDasTurmas } from '../logic'
import { ehDiaDePelada, temHorario, textoDoHorario, type Horario } from '../logic/agenda'
import type { Turma } from '../nuvem/tipos'
import { useConta, useHistorico } from '../store/conta'
import { useTurmas } from '../store/turmas'
import { maiusculas, normalizarNome } from '../utils/formatar'
import { primeiroNome } from '../store/carta'
import { EditarTurma, EscolherHorario } from './EditarTurma'
import { Icone } from './Icone'

const qtd = (numero: number, um: string, varios: string) => `${numero} ${numero === 1 ? um : varios}`

/** `aoComecar`: começa uma pelada da turma (`criadaAgora`: a turma acabou de ser criada; a nuvem demora a listar). */
export function PeladasQueOrganizo({ aoComecar }: { aoComecar: (turma: string, criadaAgora: boolean) => void }) {
  const { turmas } = useTurmas()
  const { peladas } = useHistorico()
  const conta = useConta()
  const [criando, setCriando] = useState(false)
  const [editando, setEditando] = useState<Turma | null>(null)
  const [opcoes, setOpcoes] = useState<Turma | null>(null)
  const [hoje] = useState(() => new Date())

  if (turmas === null) return <div className="vazio">Carregando as turmas…</div>
  if (criando) return <NovaTurma turmas={turmas} aoCriar={(turma) => aoComecar(turma, true)} aoVoltar={() => setCriando(false)} />
  // quem só joga: nada de formulário de organizador, só a porta para começar a organizar
  if (turmas.length === 0) {
    return (
      <section className="panel">
        <div className="ph">Organizar uma pelada</div>
        <div className="pb" style={{ display: 'grid', gap: 12 }}>
          <div style={{ lineHeight: 1.4, color: 'var(--navy)' }}>
            Crie a sua turma com o dia e a hora da pelada. Quem é da turma vê a pelada aqui no app e confirma presença, sem precisar de link.
          </div>
          <button className="btn" onClick={() => setCriando(true)}>Organizar uma pelada</button>
        </div>
      </section>
    )
  }
  const eu = conta.perfil?.uid ?? null
  // vários organizadores (seção 33): "com Rafael" (os outros, pelo primeiro nome)
  const comQuem = (turma: Turma) => {
    const outros = (turma.organizadores ?? []).filter((outra) => outra !== eu).map((outra) => primeiroNome(turma.nomesDosOrganizadores?.[outra]) || 'outro')
    return outros.length ? ` · com ${outros.length > 2 ? `${outros.slice(0, 2).join(', ')} e mais ${outros.length - 2}` : outros.join(' e ')}` : ''
  }
  const peladasPorTurma = new Map(resumoDasTurmas(turmas, peladas ?? [], hoje).map((turma) => [turma.id, turma.peladas]))

  return (
    <section className="panel">
      <div className="ph">Peladas que organizo</div>
      {turmas.map((turma) => (
        <div key={turma.id} className="tr" style={{ minHeight: 56, padding: '8px 12px', color: 'var(--navy)', gap: 8 }}>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="num" style={{ display: 'block', fontSize: 18, lineHeight: 1.1, textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{turma.nome}</span>
            <span className="mut" style={{ display: 'block', fontSize: 13 }}>
              {temHorario(turma) ? textoDoHorario(turma) : 'Sem dia e hora'}{comQuem(turma)} · {(peladasPorTurma.get(turma.id) ?? 0) ? qtd(peladasPorTurma.get(turma.id) ?? 0, 'pelada', 'peladas') : 'nenhuma pelada ainda'}
            </span>
          </span>
          <button className="ib g" aria-label={`Opções de ${turma.nome}`} onClick={() => setOpcoes(turma)}><Icone nome="opcoes" tamanho={20} /></button>
        </div>
      ))}
      <div className="pb" style={{ display: 'grid', justifyItems: 'center' }}>
        <button className="chip" onClick={() => setCriando(true)}><Icone nome="mais" tamanho={16} /> Nova turma</button>
      </div>
      {opcoes && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={`Opções de ${opcoes.nome}`} onClick={() => setOpcoes(null)}>
          <section className="panel" style={{ color: 'var(--navy)', width: '100%', maxWidth: 360 }} onClick={(evento) => evento.stopPropagation()}>
            <div className="ph">{opcoes.nome}{temHorario(opcoes) && <span className="sub">{textoDoHorario(opcoes)}</span>}</div>
            <div className="pb" style={{ display: 'grid', gap: 10 }}>
              {/* sempre as duas opções, lado a lado (como as do jogador na Lista): no dia dela, "Começar"; fora, "Jogar hoje" (extra) */}
              <div className="opcoes-lado-a-lado">
                <button className="btn sm" onClick={() => { setOpcoes(null); aoComecar(opcoes.id, false) }}><Icone nome="play" tamanho={20} /> {temHorario(opcoes) && ehDiaDePelada(opcoes, hoje) ? 'Começar' : 'Jogar hoje'}</button>
                <button className="btn w sm" onClick={() => { setEditando(opcoes); setOpcoes(null) }}><Icone nome="editar" tamanho={20} /> Editar</button>
              </div>
              <div className="mut" style={{ fontSize: 13, textAlign: 'center' }}>
                {temHorario(opcoes) && ehDiaDePelada(opcoes, hoje)
                  ? 'Hoje é dia dela: é o mesmo "Começar" de "Peladas de hoje".'
                  : 'Hoje não é dia dela: começa uma pelada extra, que vai para o mesmo histórico.'}
              </div>
              <button className="btn w sm" onClick={() => setOpcoes(null)}>Fechar</button>
            </div>
          </section>
        </div>
      )}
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
        <button className="btn w sm" type="button" onClick={aoVoltar}>Voltar</button>
      </form>
    </section>
  )
}
