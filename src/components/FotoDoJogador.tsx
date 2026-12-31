// Foto de outro jogador nos painéis (Seleção da pelada, Time do ano, ranking do bolão). Tocar abre a foto maior, a denúncia
// e o bloquear (seção 37). Quem tem conta e está sem foto também abre: o apelido pode ser denunciado e a pessoa, bloqueada.
// (PLANO.md, seção 17.6): quem denuncia deixa de ver a foto na hora; com 3 pessoas, o servidor tira de todo mundo.

import { useState, type ReactNode } from 'react'
import type { MotivoDaDenuncia } from '../nuvem/tipos'
import { bloquearConta, desbloquearConta, NOME_DO_BLOQUEADO, useBloqueadas } from '../store/bloqueios'
import { denunciarFoto } from '../store/denuncias'
import { donoDoCelular } from '../store/donoDoCelular'
import { Icone } from './Icone'

const MOTIVOS: { motivo: MotivoDaDenuncia; texto: string }[] = [
  { motivo: 'impropria', texto: 'Imprópria ou ofensiva' },
  { motivo: 'nao-e-a-pessoa', texto: 'Não é a pessoa' },
  { motivo: 'outro', texto: 'Outro motivo' },
]

/** comEspaco: alguém do painel tem foto ou conta; quem não tem ganha o avatar padrão (nomes alinhados). `gatilho`: outro desenho no lugar da foto. */
export function FotoDoJogador({ foto, conta, nome: nomeDele, comEspaco, gatilho }: { foto: string | undefined; conta: string | undefined; nome: string; comEspaco: boolean; gatilho?: ReactNode }) {
  const bloqueado = useBloqueadas().some((item) => item.id === conta)
  const nome = bloqueado ? NOME_DO_BLOQUEADO : nomeDele
  const [aberta, setAberta] = useState(false)
  const [denunciando, setDenunciando] = useState(false)
  const [bloqueando, setBloqueando] = useState(false)
  const [motivo, setMotivo] = useState<MotivoDaDenuncia | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [enviada, setEnviada] = useState(false)
  // sem foto: um espaço do mesmo tamanho, para os nomes ficarem alinhados
  // sem foto, mas alguém do painel tem: avatar padrão (silhueta), para os nomes ficarem alinhados
  const silhueta = <svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="12.5" r="6" /><path d="M3 36c0-9 5.8-15 13-15s13 6 13 15z" /></svg>
  const vazio = gatilho ?? (comEspaco ? <span className="foto-do-jogador vazia" aria-hidden="true">{silhueta}</span> : null)
  // a própria conta: só vê a foto (não se denuncia nem se bloqueia); sem login, também não
  const eu = donoDoCelular()
  const podeAgir = !!eu && conta !== eu
  if (!conta || (!foto && !enviada && !podeAgir)) return vazio

  const fechar = () => { setAberta(false); setDenunciando(false); setBloqueando(false); setMotivo(null); setErro(null); setEnviada(false) }
  const enviar = async () => {
    if (!motivo) return
    setEnviando(true)
    setErro(null)
    try {
      await denunciarFoto(conta, motivo) // deu certo: a foto some daqui
      setEnviada(true)
    } catch {
      setErro('Não deu para enviar. Confira a internet e tente de novo.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <>
      {gatilho ? (
        <button className="gatilho-do-jogador" aria-label={`Opções de ${nome}`} onClick={() => setAberta(true)}>{gatilho}</button>
      ) : (
        <button className={'foto-do-jogador' + (foto ? '' : ' vazia tocavel')} aria-label={foto ? `Foto de ${nome}` : `Opções de ${nome}`} onClick={() => setAberta(true)}>
          {foto ? <img src={foto} alt="" /> : silhueta}
        </button>
      )}
      {aberta && (
        <div className="modal" role="dialog" aria-modal="true" aria-label={`Foto de ${nome}`} onClick={fechar}>
          <section className="panel" style={{ color: 'var(--navy)', width: '100%', maxWidth: 360 }} onClick={(ev) => ev.stopPropagation()}>
            <div className="ph">{nome}</div>
            {enviada ? (
              <div className="pb" style={{ display: 'grid', gap: 12 }}>
                <div style={{ fontWeight: 600, lineHeight: 1.4 }}>Denúncia enviada. A foto não aparece mais para você.</div>
                <button className="btn sm" onClick={fechar}>Ok</button>
              </div>
            ) : bloqueando ? (
              <div className="pb" style={{ display: 'grid', gap: 10 }}>
                <div style={{ fontWeight: 600, lineHeight: 1.4 }}>Bloquear {nome}?</div>
                <div className="mut" style={{ lineHeight: 1.35 }}>Você deixa de ver a foto dessa pessoa, o nome dela no bolão, as confirmações dela pelo link e as peladas que ela organiza. Ela não é avisada. Para desfazer: sua foto no topo → Jogadores bloqueados.</div>
                <div className="opcoes-lado-a-lado">
                  <button className="btn w sm" onClick={() => setBloqueando(false)}>Cancelar</button>
                  <button className="btn sm r" onClick={() => { bloquearConta(conta, nomeDele); fechar() }}>Bloquear</button>
                </div>
              </div>
            ) : !denunciando ? (
              <div className="pb" style={{ display: 'grid', gap: 12, justifyItems: 'center' }}>
                {foto && <img className="foto-do-jogador-grande" src={foto} alt={`Foto de ${nome}`} />}
                {podeAgir && (bloqueado
                  ? <button className="btn sm" style={{ width: '100%' }} onClick={() => { desbloquearConta(conta); fechar() }}>Desbloquear</button>
                  : (
                    <div className="opcoes-lado-a-lado" style={{ width: '100%' }}>
                      <button className="btn sm r" onClick={() => setDenunciando(true)}><Icone nome="denunciar" tamanho={20} /> Denunciar</button>
                      <button className="btn sm r" onClick={() => setBloqueando(true)}>Bloquear</button>
                    </div>
                  ))}
                <button className="btn w sm" style={{ width: '100%' }} onClick={fechar}>Fechar</button>
              </div>
            ) : (
              <div className="pb" style={{ display: 'grid', gap: 10 }}>
                <div style={{ fontWeight: 600, lineHeight: 1.4 }}>O que tem de errado na foto ou no apelido?</div>
                <div role="radiogroup" aria-label="Motivo da denúncia" style={{ display: 'grid', gap: 8 }}>
                  {MOTIVOS.map((item) => (
                    <button key={item.motivo} type="button" role="radio" aria-checked={motivo === item.motivo}
                      className={'btn sm' + (motivo === item.motivo ? '' : ' w')} onClick={() => setMotivo(item.motivo)}>
                      {item.texto}
                    </button>
                  ))}
                </div>
                <div className="mut" style={{ lineHeight: 1.35 }}>A foto deixa de aparecer para você. Se outras pessoas também denunciarem, ela sai do app.</div>
                {erro && <div role="status" style={{ color: 'var(--vermelho)', fontWeight: 600 }}>{erro}</div>}
                <div className="opcoes-lado-a-lado">
                  <button className="btn w sm" onClick={fechar}>Cancelar</button>
                  <button className="btn sm r" disabled={!motivo || enviando} onClick={() => void enviar()}>{enviando ? 'Enviando…' : 'Enviar denúncia'}</button>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </>
  )
}
