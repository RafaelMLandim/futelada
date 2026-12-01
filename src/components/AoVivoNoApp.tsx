// O jogo ao vivo é só no app (PLANO.md, seção 33): no link da pelada aberto no navegador, a aba "Ao vivo" mostra
// isto no lugar do jogo, com a loja do aparelho. No iPhone, enquanto o app não está na App Store, leva ao TestFlight.

import type { ReactNode } from 'react'
import { ENDERECO_NA_LOJA } from '../store/compras'
import { Barra } from './Barra'

/** Enquanto o app não está na App Store: o link público do TestFlight. Quando sair, trocar por https://apps.apple.com/app/id6833735719. */
const ENDERECO_NO_IPHONE = 'https://testflight.apple.com/join/7Z3mzMh5'

type Loja = { nome: string; endereco: string }
const PLAY_STORE: Loja = { nome: 'Baixar na Play Store', endereco: ENDERECO_NA_LOJA }
const IPHONE: Loja = { nome: 'Baixar para iPhone', endereco: ENDERECO_NO_IPHONE }

/** As lojas para mostrar: a do aparelho (no computador, as duas). */
function lojasDoAparelho(): Loja[] {
  if (typeof navigator === 'undefined') return [PLAY_STORE, IPHONE]
  const agente = navigator.userAgent
  if (/iPhone|iPad|iPod/.test(agente) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return [IPHONE]
  if (/Android/.test(agente)) return [PLAY_STORE]
  return [PLAY_STORE, IPHONE]
}

/** `abas`: as abas do link da pelada (Presença, Ao vivo, Pagar), embaixo da barra. */
export function AoVivoNoApp({ abas }: { abas?: ReactNode }) {
  const lojas = lojasDoAparelho()
  return (
    <div className="scr">
      <Barra titulo="Ao vivo" sub="No app Dois ou Dez" />
      {abas}
      <div className="conteudo">
        <section className="panel">
          <div className="ph"><span className="row" style={{ gap: 8 }}><span aria-hidden="true" style={{ color: 'var(--vermelho)' }}>●</span>O jogo ao vivo é no app</span></div>
          <div className="pb" style={{ display: 'grid', gap: 12, color: 'var(--navy)' }}>
            <div style={{ lineHeight: 1.45 }}>
              Placar, times, fila e gols na hora, direto no seu celular. Baixe o Dois ou Dez e entre com a sua conta: a pelada da sua turma aparece sozinha em <b>Pelada</b>, sem precisar de link.
            </div>
            {lojas.map((loja) => (
              <a key={loja.endereco} className="btn" style={{ textDecoration: 'none' }} href={loja.endereco} target="_blank" rel="noopener noreferrer">{loja.nome}</a>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
