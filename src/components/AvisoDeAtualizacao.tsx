// Aviso de versão nova do app (PLANO.md, seção 31). Só no app de loja (o site se atualiza sozinho):
// - versão nova na loja: uma faixa "Nova versão disponível · Atualizar", que dá para fechar;
// - abaixo da versão mínima (config/app no console do Firebase, para emergências, como uma regra do banco
//   que mudou): uma tela "Atualize para continuar", sem fechar.

import { useEffect, useState } from 'react'
import { abaixoDaMinima } from '../logic/versao'
import { obterNuvem } from '../nuvem'
import { nativo, noIphone } from '../utils/nativo'

/** O número do app na App Store (o mesmo do codemagic.yaml). */
const ID_NA_APP_STORE = '6833735719'

type Situacao = { instalada: string | null; naLoja: boolean; minima: string | null }

async function verificar(): Promise<Situacao> {
  const { AppUpdate, AppUpdateAvailability } = await import('@capawesome/capacitor-app-update')
  // sem internet ou sem resposta da loja: não avisa nada (melhor não avisar que avisar errado)
  const info = await AppUpdate.getAppUpdateInfo(noIphone() ? { country: 'BR' } : undefined).catch(() => null)
  const minima = await obterNuvem().then((nuvem) => nuvem?.versaoMinima() ?? null).catch(() => null)
  return { instalada: info?.currentVersionName ?? null, naLoja: info?.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE, minima }
}

/** Abre a atualização: no Android, a do próprio Google Play (sem sair do app), se der; senão a página do app na loja. */
async function atualizar() {
  const { AppUpdate } = await import('@capawesome/capacitor-app-update')
  if (!noIphone()) {
    const info = await AppUpdate.getAppUpdateInfo().catch(() => null)
    if (info?.immediateUpdateAllowed && (await AppUpdate.performImmediateUpdate().then(() => true).catch(() => false))) return
  }
  await AppUpdate.openAppStore(noIphone() ? { appId: ID_NA_APP_STORE } : undefined).catch(() => null)
}

export function AvisoDeAtualizacao() {
  const [situacao, setSituacao] = useState<Situacao | null>(null)
  const [fechou, setFechou] = useState(false)
  useEffect(() => {
    if (!nativo()) return
    let vivo = true
    const conferir = () => void verificar().then((nova) => { if (vivo) setSituacao(nova) }).catch(() => null)
    conferir()
    // voltou para o app (depois de horas no bolso): confere de novo
    let parar = () => {}
    void import('@capacitor/app').then(({ App }) => App.addListener('resume', conferir)).then((ouvinte) => { parar = () => void ouvinte.remove() })
    return () => { vivo = false; parar() }
  }, [])
  if (!situacao) return null

  if (abaixoDaMinima(situacao.instalada, situacao.minima)) {
    return (
      <div className="modal" role="alertdialog" aria-modal="true" aria-label="Atualize o app" style={{ zIndex: 1000 }}>
        <section className="panel">
          <div className="ph">Atualize o app</div>
          <div className="pb" style={{ display: 'grid', gap: 12, color: 'var(--navy)' }}>
            <div style={{ lineHeight: 1.45 }}>
              Esta versão do Dois ou Dez ({situacao.instalada}) não funciona mais. Atualize para continuar: a sua turma, o histórico e a sua carta continuam iguais.
            </div>
            <button className="btn" onClick={() => void atualizar()}>Atualizar agora</button>
          </div>
        </section>
      </div>
    )
  }
  if (!situacao.naLoja || fechou) return null
  return (
    <div role="status" className="aviso-atualizacao">
      <button className="aviso-atualizacao-botao" onClick={() => void atualizar()}>Nova versão disponível · <u>Atualizar</u></button>
      <button className="aviso-atualizacao-fechar" aria-label="Fechar o aviso de versão nova" onClick={() => setFechou(true)}>×</button>
    </div>
  )
}
