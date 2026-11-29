// "Peladas de hoje" (PLANO.md, seções 28.1 e 28.4): quem é da turma vê a pelada do dia e entra nela sem link —
// antes do apito, a lista aberta ("Vou jogar"); depois, o jogo ao vivo ("Assistir", ou "Marcar" se recebeu o controle).

import { textoDaHora } from '../logic/agenda'
import { resumoDaPeladaDeHoje, type PeladaDeHoje, type ProximaPelada } from '../store/peladasDeHoje'
import { Icone } from './Icone'

/** O painel com as peladas de hoje da turma (nada, se não tem nenhuma). */
export function PeladasEmAndamento({ peladas, aoAbrir }: { peladas: PeladaDeHoje[] | null; aoAbrir: (pelada: PeladaDeHoje) => void }) {
  if (!peladas?.length) return null
  return (
    <section className="panel">
      <div className="ph"><span className="row" style={{ gap: 8 }}><span aria-hidden="true" style={{ color: 'var(--vermelho)' }}>●</span>Peladas de hoje</span></div>
      {peladas.map((pelada) => {
        const { detalhe, acao } = resumoDaPeladaDeHoje(pelada)
        return (
          <button key={pelada.codigo} className="tr" onClick={() => aoAbrir(pelada)}
            style={{ width: '100%', border: 0, minHeight: 60, padding: '8px 12px', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'var(--navy)' }}>
            <Icone nome="bola" tamanho={24} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="num" style={{ display: 'block', fontSize: 20, lineHeight: 1.1, textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {pelada.nome}
              </span>
              <span className="mut" style={{ display: 'block', fontSize: 13, color: pelada.noControle ? 'var(--verde)' : undefined, fontWeight: pelada.noControle ? 700 : undefined }}>
                {detalhe}{pelada.nomeDoDono ? ` · de ${pelada.nomeDoDono}` : ''}
              </span>
            </span>
            <span className="tag t-y" style={{ height: 30, fontSize: 16, flex: 'none' }}>{acao} →</span>
          </button>
        )
      })}
    </section>
  )
}

/** As próximas peladas da turma (outros dias): só para saber, sem botão; a presença abre no dia. */
export function ProximasPeladas({ proximas }: { proximas: ProximaPelada[] | null }) {
  if (!proximas?.length) return null
  return (
    <section className="panel">
      <div className="ph">Próximas peladas<span className="sub">a lista abre no dia</span></div>
      {proximas.map((pelada) => (
        <div key={pelada.chave} className="tr" style={{ minHeight: 52, padding: '8px 12px', color: 'var(--navy)' }}>
          <Icone nome="bola" tamanho={22} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="num" style={{ display: 'block', fontSize: 18, lineHeight: 1.1, textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pelada.nome}</span>
            <span className="mut" style={{ display: 'block', fontSize: 13 }}>{pelada.minha ? 'Sua' : pelada.nomeDoDono ? `de ${pelada.nomeDoDono}` : ''}</span>
          </span>
          <span style={{ textAlign: 'right', flex: 'none' }}>
            <b style={{ display: 'block' }}>{pelada.quando}</b>
            <span className="mut" style={{ fontSize: 13 }}>{textoDaHora(pelada.hora)}</span>
          </span>
        </div>
      ))}
    </section>
  )
}
