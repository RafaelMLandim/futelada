// Quem abre o link da pelada no navegador do celular vê o jogo e um convite para baixar o app, com a loja do aparelho.
// No app (nativo) e no computador, nada. No iPhone, enquanto o app não está na App Store, o convite leva ao TestFlight
// (o link público do grupo "Galera da pelada"). Fechou: some até fechar o navegador.

import { useState } from 'react'
import { ENDERECO_NA_LOJA } from '../store/compras'
import { nativo } from '../utils/nativo'

/** Enquanto o app não está na App Store: o link público do TestFlight. Quando sair, trocar por https://apps.apple.com/app/id6833735719. */
const ENDERECO_NO_IPHONE = 'https://testflight.apple.com/join/7Z3mzMh5'
const CHAVE_FECHADO = 'baixe-o-app:fechado'

function lojaDoAparelho(): string | null {
  if (nativo() || typeof navigator === 'undefined') return null
  const agente = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(agente) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return ENDERECO_NO_IPHONE
  if (/Android/.test(agente)) return ENDERECO_NA_LOJA
  return null
}

function jaFechou(): boolean {
  try { return sessionStorage.getItem(CHAVE_FECHADO) === '1' } catch { return false }
}

export function BaixeOApp() {
  const [loja] = useState(lojaDoAparelho)
  const [fechado, setFechado] = useState(jaFechou)
  if (!loja || fechado) return null
  const fechar = () => {
    try { sessionStorage.setItem(CHAVE_FECHADO, '1') } catch { /* sem armazenamento: só fecha agora */ }
    setFechado(true)
  }
  return (
    <div className="baixe-o-app">
      <a className="baixe-o-app-botao" href={loja} target="_blank" rel="noopener noreferrer">
        <span className="baixe-o-app-texto">Acompanhe melhor no app</span>
        <span className="baixe-o-app-acao">Baixar</span>
      </a>
      <button className="baixe-o-app-fechar" aria-label="Fechar o convite" onClick={fechar}>×</button>
    </div>
  )
}
