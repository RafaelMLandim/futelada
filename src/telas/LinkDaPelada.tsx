// O link da pelada (?pelada=CÓDIGO, PLANO.md, seção 28.2): um link só no grupo, para a semana inteira. Abre sem
// login e mostra as abas de cada parte que existir: a lista (entrar nela), o jogo ao vivo e o pagamento do campo.
// O jogo ao vivo é só no app (seção 33): no navegador, a aba "Ao vivo" convida a baixar o app.

import { useEffect, useState } from 'react'
import { obterNuvem } from '../nuvem'
import type { PeladaCompartilhada } from '../nuvem/tipos'
import { EntrarNaLista } from './EntrarNaLista'
import { PagarPelada } from './PagarPelada'
import { nativo } from '../utils/nativo'
import { useVoltar } from '../utils/voltar'
import { useRecemAberto } from '../utils/recemAberto'
import { AoVivoNoApp } from '../components/AoVivoNoApp'
import { AcompanharPelada, SemPelada } from './PeladaAoVivo'

type Parte = 'lista' | 'aovivo' | 'pagar'
// "Presença", não "Lista": no ao vivo, a aba de baixo "Lista" é a fila do jogo
const ROTULO: Record<Parte, string> = { lista: 'Presença', aovivo: 'Ao vivo', pagar: 'Pagar' }

/** Quais partes a pelada tem na nuvem (undefined = ainda carregando). */
function usePartesDaPelada(codigo: string, noApp: boolean) {
  const [lista, setLista] = useState<boolean | undefined>(undefined)
  const [pagar, setPagar] = useState<boolean | undefined>(undefined)
  const [aoVivo, setAoVivo] = useState<PeladaCompartilhada | null | undefined>(undefined)
  useEffect(() => {
    const paradas: (() => void)[] = []
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (!nuvem || !vivo) { setLista(false); setPagar(false); setAoVivo(null); return }
      paradas.push(
        nuvem.ouvirLista(codigo, (dados) => setLista(!!dados), () => setLista(false)),
        nuvem.ouvirCobranca(codigo, (cobranca) => setPagar(!!cobranca), () => setPagar(false)),
      )
      // o jogo só no app: no navegador nem ouve (a nuvem também não deixa quem está sem conta ler)
      if (noApp) paradas.push(nuvem.ouvirPeladaCompartilhada(codigo, setAoVivo, () => setAoVivo(null)))
      else setAoVivo(null)
    })
    return () => { vivo = false; paradas.forEach((parar) => parar()) }
  }, [codigo, noApp])
  return { lista, pagar, aoVivo }
}

/** A pelada já começou (tem jogo rolando ou jogado) ou acabou: abre no ao vivo. */
const comecou = (pelada: PeladaCompartilhada) => pelada.encerrada || !!pelada.app.estado.emCampo || pelada.app.estado.historico.length > 0

/** `aoVoltar`: aberto dentro do app ("Peladas de hoje", seção 28.4): o "← Voltar" e o "voltar" do celular. */
export function LinkDaPelada({ codigo, aoVoltar }: { codigo: string; aoVoltar?: () => void }) {
  const [noApp] = useState(nativo)
  const { lista, pagar, aoVivo } = usePartesDaPelada(codigo, noApp)
  const recemAberto = useRecemAberto()
  const [escolhida, setEscolhida] = useState<Parte | null>(null)
  useVoltar(!!aoVoltar, () => aoVoltar?.())
  // no navegador, a aba "Ao vivo" sempre aparece (é o convite para o app)
  const partes = ([['lista', lista], ['aovivo', noApp ? !!aoVivo : true], ['pagar', pagar]] as const).filter(([, tem]) => tem).map(([parte]) => parte)
  const carregando = lista === undefined || pagar === undefined || aoVivo === undefined
  if (carregando && !noApp) return <SemPelada carregando />
  // link recém-enviado: a pelada pode ainda estar subindo do celular de quem organiza
  if (!partes.length) return <SemPelada carregando={carregando || recemAberto} />
  // sem escolha: o pagamento, se a pelada acabou e cobra o campo; o jogo, se já começou; senão, a lista; senão, o que tiver
  const padrao: Parte = aoVivo?.encerrada && pagar ? 'pagar' : aoVivo && comecou(aoVivo) ? 'aovivo' : lista ? 'lista' : pagar ? 'pagar' : partes[0]
  const parte = escolhida && partes.includes(escolhida) ? escolhida : padrao

  const abas = (partes.length > 1 || aoVoltar) && (
    <div style={{ display: 'grid', gap: 6, padding: '8px 12px', background: 'var(--navy)' }}>
      {aoVoltar && <button className="lnk" onClick={aoVoltar} style={{ color: '#fff', fontWeight: 700, justifySelf: 'start' }}>← Voltar</button>}
      {partes.length > 1 && (
        <div role="tablist" aria-label="Partes da pelada" style={{ display: 'grid', gridTemplateColumns: `repeat(${partes.length}, 1fr)`, gap: 6 }}>
          {partes.map((item) => (
            <button key={item} role="tab" aria-selected={parte === item} className={'btn sm' + (parte === item ? '' : ' w')} onClick={() => setEscolhida(item)}>
              {item === 'aovivo' && <span aria-hidden="true" style={{ color: 'var(--vermelho)' }}>● </span>}{ROTULO[item]}
            </button>
          ))}
        </div>
      )}
    </div>
  )
  if (parte === 'lista') return <EntrarNaLista codigo={codigo} abas={abas} />
  if (parte === 'pagar') return <PagarPelada codigo={codigo} abas={abas} />
  if (!noApp) return <AoVivoNoApp abas={abas} />
  return <AcompanharPelada codigo={codigo} abas={abas} />
}
