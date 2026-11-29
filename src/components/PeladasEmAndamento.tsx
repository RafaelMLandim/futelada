// "Peladas em andamento" (PLANO.md, seção 28): quem é da turma vê a pelada rolando e entra para acompanhar,
// sem precisar do link.

import { todosOsJogadores } from '../logic'
import type { PeladaDaTurma } from '../nuvem/tipos'
import { completarEstado } from '../store/migracao'
import { Icone } from './Icone'

/** O que está acontecendo na pelada agora: o jogo rolando (com o placar), o intervalo ou a lista. */
function situacaoDaPelada(pelada: PeladaDaTurma): string {
  const estado = completarEstado(pelada.app.estado)
  const jogadores = todosOsJogadores(estado).length
  const jogos = estado.historico.length
  // o placar primeiro ("1 × 0 · Time 1 x Time 2"): número de time colado no placar confunde
  if (estado.emCampo) return `${jogos + 1}º jogo · ${estado.placar[0]} × ${estado.placar[1]} · Time ${estado.emCampo.A.numero} x Time ${estado.emCampo.B.numero}`
  if (jogos > 0) return `Entre os jogos · ${jogos} ${jogos === 1 ? 'jogo' : 'jogos'} · ${jogadores} na lista`
  return `Montando a lista · ${jogadores} ${jogadores === 1 ? 'jogador' : 'jogadores'}`
}

/** O painel com as peladas da turma rolando agora (nada, se não tem nenhuma). */
/** `eu`: a conta deste celular (a pelada que o dono passou para ela aparece com "Marcar"). */
export function PeladasEmAndamento({ peladas, eu, aoAssistir }: { peladas: PeladaDaTurma[] | null; eu: string | null; aoAssistir: (codigo: string) => void }) {
  if (!peladas?.length) return null
  return (
    <section className="panel">
      <div className="ph"><span className="row" style={{ gap: 8 }}><span aria-hidden="true" style={{ color: 'var(--vermelho)' }}>●</span>Peladas em andamento</span></div>
      {peladas.map((pelada) => {
        const noControle = !!eu && pelada.controlador === eu
        return (
        <button key={pelada.codigo} className="tr" onClick={() => aoAssistir(pelada.codigo)}
          style={{ width: '100%', border: 0, minHeight: 60, padding: '8px 12px', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'var(--navy)' }}>
          <Icone nome="bola" tamanho={24} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="num" style={{ display: 'block', fontSize: 20, lineHeight: 1.1, textTransform: 'uppercase', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {pelada.nomeDaTurma ?? 'Pelada'}
            </span>
            <span className="mut" style={{ display: 'block', fontSize: 13 }}>
              {noControle && <b style={{ color: 'var(--verde)' }}>Você está no controle · </b>}
              {situacaoDaPelada(pelada)}{pelada.nomeDoDono ? ` · de ${pelada.nomeDoDono}` : ''}
            </span>
          </span>
          <span className="tag t-y" style={{ height: 30, fontSize: 16, flex: 'none' }}>{noControle ? 'Marcar' : 'Assistir'} →</span>
        </button>
        )
      })}
    </section>
  )
}
