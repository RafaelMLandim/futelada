import { useEffect, useRef, useState } from 'react'
import { Barra } from '../../components/Barra'
import { useMusicaDeFundo } from '../../utils/musica'
import { Icone, type NomeIcone } from '../../components/Icone'
import { StatusDaBarra } from '../../components/navegacao'
import { campeao, siglaDoTime, timesDoJogo } from '../../logic/torneio'
import { useTorneio } from '../../store/torneio'
import { codigoDoLink, limparLink } from '../../utils/convite'
import { AjustesTorneio } from './AjustesTorneio'
import { CriarTorneio } from './CriarTorneio'
import { JogoTorneio } from './JogoTorneio'
import { Jogos } from './Jogos'
import { TabelaTorneio } from './TabelaTorneio'
import { Times } from './Times'
import { useVoltar } from '../../utils/voltar'
import { TelaPremium } from '../../components/TelaPremium'
import { comoCriarTorneio, TIMES_DO_TORNEIO_GRATIS } from '../../logic/plano'
import { contarUso, usarCreditoDeTorneio, usePlano } from '../../store/plano'
import { useConfirmar } from '../../utils/confirmacao'
import { useInscricaoDoTorneio } from '../../store/inscricaoDoTorneio'
import { useTorneioNaCarta } from '../../store/torneioNaCarta'
import { useTorneioNoHistorico } from '../../store/historicoDeTorneios'
import { useEsseSouEuAutomatico } from './EsseSouEu'

type Aba = 'times' | 'jogos' | 'jogo' | 'tabela' | 'ajustes'

/** O torneio: criação e depois as abas Times, Jogos e Ajustes. */
export function TorneioApp({ onInicio }: { onInicio: () => void }) {
  const hook = useTorneio()
  const { torneio } = hook
  useMusicaDeFundo(!torneio) // música enquanto cria o torneio; com o torneio rolando, silêncio
  const [abaEscolhida, setAba] = useState<Aba | null>(null)
  const [jogoAberto, setJogoAberto] = useState<string | null>(null)
  const { compartilhado } = hook
  // Plano pago (PLANO.md, seção 14): o 1º torneio é grátis (até 8 times); depois, Torneio avulso
  const plano = usePlano()
  const [premium, setPremium] = useState(false)
  const confirmar = useConfirmar()
  // inscrição dos times pelo link: o celular do organizador junta os times que chegam (em qualquer aba)
  const inscricao = useInscricaoDoTorneio(hook, torneio?.limiteDeTimes && plano.cobrancaAtiva && !plano.ultimate ? torneio.limiteDeTimes : null)
  // a carta de quem joga com conta: o celular do organizador manda os números a cada jogo que acaba
  useTorneioNaCarta(hook)
  useTorneioNoHistorico(hook)
  // "esse sou eu": o celular do organizador liga sozinho quem pediu
  useEsseSouEuAutomatico(hook)

  // Entrou pelo link de convite (?entrar=CÓDIGO)
  const { entrar } = hook
  useEffect(() => {
    const cod = codigoDoLink()
    if (cod) { limparLink(); void entrar(cod) }
  }, [entrar])
  // "voltar" do celular numa aba escolhida: volta para a aba principal
  useVoltar(abaEscolhida !== null, () => setAba(null))

  // Acabou o torneio (saiu o campeão agora): volta para o início, que mostra o campeão.
  // Quem abre um torneio que já tinha acabado continua nele (para ver a tabela e a chave).
  const vencedor = torneio ? campeao(torneio) : null
  const vencedorAntes = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    if (!torneio) return
    if (vencedorAntes.current === null && vencedor) onInicio()
    vencedorAntes.current = vencedor
  }, [torneio, vencedor, onInicio])

  if (compartilhado && compartilhado.status !== 'ok') {
    const textos = {
      carregando: `Conectando ao torneio ${compartilhado.codigo}…`,
      'nao-encontrado': `O torneio ${compartilhado.codigo} não existe mais (o organizador apagou).`,
      erro: 'Não deu para abrir o torneio compartilhado. Confira a internet.',
    } as const
    return (
      <div className="scr" style={{ height: 'var(--altura-tela)' }}>
        <Barra titulo="Torneio" sub={`Código ${compartilhado.codigo}`} />
        <div className="conteudo" style={{ justifyContent: 'safe center' }}>
          <div className="panel pb" style={{ fontWeight: 600, fontSize: 16 }}>{textos[compartilhado.status]}</div>
          <button className="btn w sm" onClick={() => { hook.sair(); onInicio() }}>Voltar ao início</button>
        </div>
      </div>
    )
  }

  if (!torneio) {
    return (<>
      <CriarTorneio
        onEntrar={hook.podeCompartilhar ? (cod) => hook.entrar(cod) : undefined}
        onCriar={async (t) => {
          const como = comoCriarTorneio(plano)
          if (como === 'bloqueado') return setPremium(true)
          if (como === 'credito') {
            // o servidor desconta 1 crédito (precisa de internet)
            const usou = await usarCreditoDeTorneio().catch(() => null)
            if (usou === false) return setPremium(true)
            if (usou === null) {
              return confirmar({ titulo: 'Sem internet', mensagem: 'Para usar o crédito de torneio, o celular precisa de internet. Tente de novo.', botao: 'OK', aoConfirmar: () => {} })
            }
          }
          if (como === 'gratis') void contarUso('torneios').catch(() => null)
          hook.criar(como === 'gratis' ? { ...t, limiteDeTimes: TIMES_DO_TORNEIO_GRATIS } : t)
          setAba('times')
          // com nuvem configurada, o torneio já nasce compartilhado (se não der, fica no celular)
          if (hook.podeCompartilhar) void hook.compartilhar().catch(() => null)
        }} />
      {premium && <TelaPremium motivo="torneio" onFechar={() => setPremium(false)} />}
    </>)
  }
  const aba: Aba = (abaEscolhida === 'ajustes' && hook.soAcompanha ? null : abaEscolhida) ?? (torneio.emAndamento.length ? 'jogo' : torneio.sorteado ? 'jogos' : 'times')

  // Jogos em andamento (por campo) e qual está aberto na aba Jogo
  const emAndamento = [...torneio.emAndamento].sort((a, b) => a.campo - b.campo)
  // mesário abre direto o jogo do campo dele
  const atual = emAndamento.find((p) => p.jogoId === jogoAberto)
    ?? emAndamento.find((p) => p.campo === hook.meuCampo) ?? emAndamento[0]
  const podeMarcar = (campo: number) => hook.souOrganizador || hook.meuCampo === campo
  const abrirJogo = (jogoId: string) => { setJogoAberto(jogoId); setAba('jogo') }
  // Quando um jogo acaba: se ainda tem outro rolando, fica nele; senão volta para a lista
  const aoTerminar = () => {
    setJogoAberto(null)
    setAba(emAndamento.length > 1 ? 'jogo' : 'jogos')
  }

  const abas: [Aba, NomeIcone, string][] = [
    ['times', 'times', 'Times'],
    ['jogos', torneio.sorteado ? 'lista' : 'sorteio', torneio.sorteado ? 'Jogos' : 'Sorteio'],
    ...(torneio.emAndamento.length ? [['jogo', 'bola', torneio.emAndamento.length > 1 ? `Ao vivo (${torneio.emAndamento.length})` : 'Ao vivo'] as [Aba, NomeIcone, string]] : []),
    ...(torneio.sorteado ? [['tabela', 'tabela', 'Tabela'] as [Aba, NomeIcone, string]] : []),
    // quem só acompanha (joga nele) não tem o que ajustar
    ...(hook.soAcompanha ? [] : [['ajustes', 'ajustes', 'Ajustes'] as [Aba, NomeIcone, string]]),
  ]

  // torneio compartilhado: o código e se está ao vivo ficam no canto do cabeçalho de todas as abas
  const status = compartilhado && (
    <>
      <b>{compartilhado.codigo}</b>
      <span className={compartilhado.online ? 'on' : 'off'}>{compartilhado.online ? '● ao vivo' : '● sem internet'}</span>
    </>
  )

  return (
    <StatusDaBarra.Provider value={status}>
    <div style={{ display: 'flex', flexDirection: 'column', height: 'var(--altura-tela)' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {aba === 'times' && <Times hook={hook} inscricao={inscricao} onSorteio={() => setAba('jogos')} />}
        {aba === 'jogos' && <Jogos hook={hook} onJogar={abrirJogo} onVerTimes={() => setAba('times')} />}
        {aba === 'jogo' && atual && (
          <>
            <JogoTorneio key={atual.jogoId} hook={hook} jogoId={atual.jogoId} editavel={podeMarcar(atual.campo)} onTerminou={aoTerminar}
              seletorDeJogos={emAndamento.length > 1 && (
                <div className="seletor-jogos" role="tablist" aria-label="Jogos em andamento">
                  {emAndamento.map((p) => {
                    const jogo = torneio.jogos.find((j) => j.id === p.jogoId)!
                    const ids = timesDoJogo(torneio, jogo)
                    const sigla = (id: string | null) => { const time = torneio.times.find((x) => x.id === id); return time ? siglaDoTime(time) : '?' }
                    return (
                      <button key={p.jogoId} role="tab" aria-selected={p.jogoId === atual.jogoId}
                        className={'chip' + (p.jogoId === atual.jogoId ? ' on' : '')} onClick={() => setJogoAberto(p.jogoId)}>
                        C{p.campo} · {sigla(ids.A)} {p.placar[0]}-{p.placar[1]} {sigla(ids.B)}
                      </button>
                    )
                  })}
                </div>
              )} />
          </>
        )}
        {aba === 'jogo' && !atual && <Jogos hook={hook} onJogar={abrirJogo} />}
        {aba === 'tabela' && <TabelaTorneio torneio={torneio}
          onEscolherMelhor={hook.souOrganizador ? (jogadorId) => hook.aplicar((atual) => {
            const { melhorJogador: _antes, ...resto } = atual
            return jogadorId ? { ...resto, melhorJogador: jogadorId } : resto
          }) : undefined} />}
        {aba === 'ajustes' && <AjustesTorneio hook={hook} onInicio={onInicio} />}
      </div>
      <nav className="nav" aria-label="Navegação do torneio">
        {abas.map(([id, icone, rotulo]) => (
          <button key={id} className={aba === id ? 'on' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>
            <Icone nome={icone} tamanho={24} />
            <span>{rotulo}</span>
          </button>
        ))}
      </nav>
    </div>
    </StatusDaBarra.Provider>
  )
}
