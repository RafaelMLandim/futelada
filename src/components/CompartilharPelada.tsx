import { useContext, useEffect, useState } from 'react'
import { Compartilhamento, type LinksDaPelada } from '../store/compartilhamento'
import { useBateriaFraca } from '../utils/bateria'
import type { PessoaDaPelada } from '../logic/peladaDaTurma'
import { useConfirmar } from '../utils/confirmacao'
import { compartilharTexto } from '../utils/nativo'
import { Icone } from './Icone'
import { QrCode } from './QrCode'

type Tipo = 'acompanhar' | 'controle'

const EXPLICACAO: Record<Tipo, string> = {
  acompanhar: 'O link da pelada: o mesmo da lista e do pagamento. Quem abrir vê a fila, o jogo e a tabela ao vivo, sem login e sem poder mexer em nada.',
  controle: 'Para alguém marcar a pelada no seu lugar (por exemplo, se o seu celular vai descarregar). Toque em quem vai marcar: o celular dela assume e o seu passa a só acompanhar. Você retoma quando quiser.',
}
const MENSAGEM: Record<Tipo, string> = {
  acompanhar: 'Acompanhe a pelada ao vivo (fila, jogo e tabela)',
  controle: 'Assuma o controle da pelada (marcar gols, fila e jogos)',
}

/**
 * Botão da barra do topo (PLANO.md, seção 16): o link para acompanhar a pelada ao vivo e o link para
 * passar o controle para outra pessoa, cada um com o QR code (para passar de um celular para o outro).
 */
export function BotaoCompartilhar() {
  const compartilhamento = useContext(Compartilhamento)
  const [links, setLinks] = useState<LinksDaPelada | null>(null)
  const [tipo, setTipo] = useState<Tipo>('acompanhar')
  const [aviso, setAviso] = useState<string | null>(null)
  // passar o controle: primeiro a lista de pessoas; o QR code (link de controle) só para quem não está nela
  const [comQrCode, setComQrCode] = useState(false)
  const confirmar = useConfirmar()
  // bateria em 15% ou menos (fora da tomada): o botão fica piscando, para passar o controle a tempo
  const bateriaFraca = useBateriaFraca()
  const abrir = async (inicial: Tipo = bateriaFraca ? 'controle' : 'acompanhar') => {
    if (!compartilhamento) return
    setAviso(null)
    setComQrCode(false)
    setTipo(inicial)
    const criados = await compartilhamento.criarLinks()
    if (criados) setLinks(criados)
    else setAviso('Sem conexão com a nuvem agora. Tente de novo.')
  }
  if (!compartilhamento) return null
  const link = links?.[tipo] ?? ''
  const copiar = async () => {
    await navigator.clipboard.writeText(link).catch(() => null)
    setAviso('Link copiado! É só colar na conversa.')
  }
  const passarPara = (pessoa: PessoaDaPelada) => confirmar({
    titulo: `Passar o controle para ${pessoa.nome}?`,
    mensagem: `Avise ${pessoa.nome}: no app, é só tocar em "Pelada do dia" e em "Marcar". O seu celular passa a só acompanhar, e você retoma quando quiser.`,
    botao: 'Passar o controle',
    aoConfirmar: async () => {
      const conseguiu = await compartilhamento.passarPara(pessoa)
      if (conseguiu) setLinks(null)
      else setAviso('Não deu para passar agora. Confira a internet e tente de novo.')
    },
  })
  const enviar = async () => {
    if (!(await compartilharTexto({ text: `${MENSAGEM[tipo]}: ${link}` }))) await copiar()
  }

  return (
    <>
      <button className={'ib s' + (bateriaFraca ? ' piscando' : '')} aria-label={bateriaFraca ? 'Compartilhar a pelada (bateria fraca)' : 'Compartilhar a pelada'} onClick={() => void abrir()}>
        <Icone nome="compartilhar" />
      </button>
      {links && (
        <div className="modal" role="dialog" aria-modal="true" aria-label="Compartilhar a pelada" onClick={() => setLinks(null)}>
          <section className="panel" onClick={(evento) => evento.stopPropagation()}>
            <div className="ph">Compartilhar a pelada</div>
            <div className="pb" style={{ display: 'grid', gap: 10 }}>
              <div role="tablist" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {(['acompanhar', 'controle'] as const).map((opcao) => (
                  <button key={opcao} role="tab" aria-selected={tipo === opcao} className={'btn sm' + (tipo === opcao ? '' : ' w')}
                    onClick={() => { setTipo(opcao); setAviso(null); setComQrCode(false) }}>
                    {opcao === 'acompanhar' ? 'Acompanhar' : 'Passar o controle'}
                  </button>
                ))}
              </div>
              <div style={{ fontWeight: 600, lineHeight: 1.45, color: 'var(--navy)' }}>{EXPLICACAO[tipo]}</div>
              {tipo === 'controle' && comQrCode && (
                <div className="tag t-warn" style={{ justifySelf: 'center', whiteSpace: 'normal', height: 'auto', padding: '4px 8px' }}>
                  Mande só para quem vai marcar a pelada
                </div>
              )}
              {tipo === 'controle' && !comQrCode && (
                <>
                  {compartilhamento.pessoas.length === 0 && (
                    <div className="mut" style={{ textAlign: 'center' }}>Ninguém com conta na pelada ainda. Quem confirmar presença com a conta ou jogar ligado a ela aparece aqui.</div>
                  )}
                  <div style={{ display: 'grid', gap: 6 }} aria-label="Quem vai marcar a pelada">
                    {compartilhamento.pessoas.map((pessoa) => (
                      <button key={pessoa.conta} className="btn w sm" style={{ justifyContent: 'space-between' }} onClick={() => passarPara(pessoa)}>
                        <span>{pessoa.nome}</span><span className="mut" style={{ fontSize: 12 }}>{pessoa.hoje ? 'na pelada' : 'da turma'}</span>
                      </button>
                    ))}
                  </div>
                  {aviso && <div role="status" className="tag t-warn" style={{ justifySelf: 'center', whiteSpace: 'normal', height: 'auto' }}>{aviso}</div>}
                  <button className="lnk" style={{ justifySelf: 'center' }} onClick={() => { setComQrCode(true); setAviso(null) }}>Não está na lista? Mostrar o QR code</button>
                </>
              )}
              {(tipo === 'acompanhar' || comQrCode) && !compartilhamento.noServidor && <EnviandoAPelada />}
              {(tipo === 'acompanhar' || comQrCode) && compartilhamento.noServidor && (
                <>
                  <div style={{ display: 'flex', justifyContent: 'center' }}><QrCode texto={link} /></div>
                  <div className="mut" aria-label={`Link para ${tipo === 'acompanhar' ? 'acompanhar' : 'passar o controle'}`}
                    style={{ wordBreak: 'break-all', textAlign: 'center', fontSize: 13 }}>{link}</div>
                  {aviso && <div role="status" className="tag t-ok" style={{ justifySelf: 'center' }}>{aviso}</div>}
                  <button className="btn" onClick={() => void enviar()}><Icone nome="compartilhar" /> Enviar o link</button>
                  <button className="btn w sm" onClick={() => void copiar()}>Copiar o link</button>
                </>
              )}
              <button className="btn w sm" onClick={() => setLinks(null)}>Fechar</button>
            </div>
          </section>
        </div>
      )}
      {!links && aviso && <span className="tag t-warn">{aviso}</span>}
    </>
  )
}

/**
 * A pelada ainda não chegou ao servidor (internet ruim ou sem internet): no lugar do link, que ainda daria
 * "Não achamos essa pelada" para quem abrisse. Ela sobe sozinha quando a internet voltar, e o link aparece.
 */
function EnviandoAPelada() {
  // passou um tempo e não chegou: provavelmente é a internet
  const [demorando, setDemorando] = useState(false)
  const [semInternet, setSemInternet] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false)
  useEffect(() => {
    const espera = window.setTimeout(() => setDemorando(true), 8000)
    const mudou = () => setSemInternet(navigator.onLine === false)
    window.addEventListener('online', mudou)
    window.addEventListener('offline', mudou)
    return () => { clearTimeout(espera); window.removeEventListener('online', mudou); window.removeEventListener('offline', mudou) }
  }, [])
  return (
    <div role="status" style={{ display: 'grid', gap: 6, textAlign: 'center', color: 'var(--navy)', padding: '12px 0' }}>
      <b>{semInternet ? 'Sem internet agora' : 'Enviando a pelada…'}</b>
      <span className="mut" style={{ lineHeight: 1.4 }}>
        {semInternet || demorando
          ? 'A pelada sobe sozinha quando a internet voltar, e o link aparece aqui. Enquanto isso, a pelada segue normal no seu celular.'
          : 'O link aparece assim que ela chegar.'}
      </span>
    </div>
  )
}
