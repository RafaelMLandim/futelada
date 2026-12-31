import { useEffect, useState, type ReactNode } from 'react'
import { LuvaDoGoleiro } from '../components/LuvaDoGoleiro'
import { Barra } from '../components/Barra'
import { obterNuvem } from '../nuvem'
import type { ConfirmadoNaLista, ListaDaPelada } from '../nuvem/tipos'
import { nomeVisivel, useBloqueadas } from '../store/bloqueios'
import { ENDERECO_NA_LOJA } from '../store/compras'
import { primeiroNome, useDadosDoJogador } from '../store/carta'
import { useConta } from '../store/conta'
import { maiusculas } from '../utils/formatar'
import { abrirLink, nativo } from '../utils/nativo'
import { useRecemAberto } from '../utils/recemAberto'
import { Login } from './Login'

const celularAndroid = () => /android/i.test(navigator.userAgent)

/**
 * Página do link da pelada (quem joga abre pelo grupo, sem instalar nada): entra com a conta ou só digita o nome.
 * A pessoa cai nos Confirmados; quem define a ordem de chegada é o organizador.
 */
/** `abas`: as abas do link da pelada (Presença, Ao vivo, Pagar), embaixo da barra. */
export function EntrarNaLista({ codigo, abas }: { codigo: string; abas?: ReactNode }) {
  const conta = useConta()
  const { apelido, salvar } = useDadosDoJogador()
  const [apelidoEditado, setApelidoEditado] = useState<string | null>(null)
  const [lista, setLista] = useState<ListaDaPelada | null | undefined>(undefined)
  const recemAberto = useRecemAberto()
  useBloqueadas() // o nome de quem esta conta bloqueou não aparece
  const [confirmados, setConfirmados] = useState<ConfirmadoNaLista[]>([])
  const [eu, setEu] = useState<string | null>(null)
  const [nome, setNome] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [chamadaFechada, setChamadaFechada] = useState(false)
  const [noGol, setNoGol] = useState(false) // vai como goleiro fixo
  // erro ao ler a lista (não é "link não encontrado"): mostra o código para dar para saber o motivo
  const [erroAoAbrir, setErroAoAbrir] = useState<string | null>(null)
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    let parar = () => {}
    let vivo = true
    let tentouDeNovo = false
    const falhou = (erro: unknown) => {
      if (!vivo) return
      parar()
      // tenta mais uma vez sozinho antes de mostrar o erro
      if (!tentouDeNovo) { tentouDeNovo = true; window.setTimeout(abrir, 1500); return }
      setErroAoAbrir((erro as { code?: string })?.code ?? String((erro as Error)?.message ?? erro))
    }
    const abrir = () => void obterNuvem().then(async (nuvem) => {
      if (!nuvem) return setLista(null)
      const id = await nuvem.usuario()
      if (!vivo) return
      setEu(id)
      parar = nuvem.ouvirLista(codigo, (dados, lista) => { setErroAoAbrir(null); setLista(dados); setConfirmados(lista) }, falhou)
    }).catch(falhou)
    abrir()
    return () => { vivo = false; parar() }
  }, [codigo, conta.perfil?.uid, tentativa])

  const confirmar = async (quem: string, comConta: boolean) => {
    setErro(null)
    await obterNuvem().then((nuvem) => nuvem?.confirmarNaLista(codigo, quem.trim(), comConta, noGol))
      .catch(() => setErro('Não deu para entrar na lista. Confira a internet e tente de novo.'))
  }
  const sair = async () => {
    if (eu) await obterNuvem().then((nuvem) => nuvem?.tirarDaLista(codigo, eu)).catch(() => null)
  }

  if (entrando && !conta.logado) return <Login conta={conta} onVoltar={() => setEntrando(false)} />
  const euNaLista = confirmados.find((confirmado) => confirmado.id === eu)
  // o e-mail nunca aparece para os outros: sem nome na conta, a pessoa escolhe o apelido
  const nomeNaLista = apelidoEditado ?? apelido ?? maiusculas(primeiroNome(conta.perfil?.nome))
  const entrarComConta = async () => {
    const quem = nomeNaLista.trim()
    if (quem !== apelido) await salvar({ apelido: quem }).catch(() => null)
    await confirmar(quem, true)
  }

  return (
    <div className="scr" style={{ height: 'var(--altura-tela)' }}>
      <Barra titulo="Lista da pelada" sub={lista ? lista.data : ''} />
      {abas}
      <div className="conteudo">
        {erroAoAbrir ? (
          <div className="panel pb" style={{ display: 'grid', gap: 10, textAlign: 'center', color: 'var(--navy)' }}>
            <b>Não deu para abrir a lista agora.</b>
            <span className="mut">Confira a internet. Se abriu pelo WhatsApp ou Instagram, tente abrir no Safari ou no Chrome.</span>
            <button className="btn" onClick={() => { setErroAoAbrir(null); setLista(undefined); setTentativa((numero) => numero + 1) }}>Tentar de novo</button>
            <span className="mut" style={{ fontSize: 12 }}>Código do erro: {erroAoAbrir}</span>
          </div>
        ) : (
          <>
            {lista === undefined && <div className="vazio">Carregando…</div>}
            {/* link recém-enviado: a lista pode ainda estar subindo do celular de quem organiza (aparece sozinha) */}
            {lista === null && recemAberto && <div className="vazio">Abrindo a lista…</div>}
            {lista === null && !recemAberto && <div className="vazio">Link não encontrado. Peça um novo para quem organiza a pelada.</div>}
          </>
        )}
        {lista && !erroAoAbrir && (
          <>
            {euNaLista?.naFila ? (
              <section className="panel pb" style={{ display: 'grid', gap: 8, textAlign: 'center', color: 'var(--navy)' }}>
                <b style={{ fontSize: 18 }}>{euNaLista.goleiro ? 'Você já está no gol!' : 'Você já está na fila!'}</b>
                <span className="mut">Boa pelada! Se precisar sair, avise o organizador.</span>
              </section>
            ) : euNaLista ? (
              <section className="panel pb" style={{ display: 'grid', gap: 8, textAlign: 'center', color: 'var(--navy)' }}>
                <b style={{ fontSize: 18 }}>{euNaLista.goleiro ? 'Você está na lista como goleiro!' : 'Você está na lista!'}</b>
                <span className="mut">A ordem de chegada quem define é o organizador, no campo.</span>
                <button className="btn w sm" onClick={() => void sair()}>Não vou mais</button>
              </section>
            ) : (
              <section className="panel">
                <div className="ph">Vai jogar?</div>
                <div className="pb" style={{ display: 'grid', gap: 10 }}>
                  <div role="radiogroup" aria-label="Onde você vai jogar" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    <button type="button" role="radio" aria-checked={!noGol} className={'btn sm' + (noGol ? ' w' : '')} onClick={() => setNoGol(false)}>Na linha</button>
                    <button type="button" role="radio" aria-checked={noGol} className={'btn sm' + (noGol ? '' : ' w')} onClick={() => setNoGol(true)}>No gol</button>
                  </div>
                  {noGol && <span className="mut" style={{ textAlign: 'center' }}>Goleiro fixo: você fica no gol a pelada toda.</span>}
                  {conta.logado
                    ? (
                      <>
                        <label style={{ display: 'grid', gap: 4 }}>
                          <span className="mut" style={{ color: 'var(--navy)', fontWeight: 700 }}>Como você quer aparecer</span>
                          <input className="inp" maxLength={20} placeholder="Seu apelido" value={nomeNaLista} autoCapitalize="characters" onChange={(ev) => setApelidoEditado(maiusculas(ev.target.value))} />
                        </label>
                        <button className="btn" disabled={!nomeNaLista.trim()} onClick={() => void entrarComConta()}>Entrar na lista</button>
                      </>
                    )
                    : <button className="btn" onClick={() => setEntrando(true)}>Entrar com a minha conta</button>}
                  {!conta.logado && (
                    <form style={{ display: 'grid', gap: 8 }} onSubmit={(ev) => { ev.preventDefault(); if (nome.trim()) void confirmar(nome, false) }}>
                      <span className="mut" style={{ textAlign: 'center' }}>ou só com o nome (sem carta e sem histórico)</span>
                      <label style={{ display: 'flex' }}>
                        <span className="vh">Seu nome</span>
                        <input className="inp" placeholder="Seu nome" maxLength={40} value={nome} autoCapitalize="characters" onChange={(ev) => setNome(maiusculas(ev.target.value))} />
                      </label>
                      <button className="btn w" type="submit" disabled={!nome.trim()}>Entrar só com o nome</button>
                    </form>
                  )}
                  {erro && <div role="status" className="mut" style={{ color: 'var(--vermelho)', fontWeight: 600 }}>{erro}</div>}
                </div>
              </section>
            )}

            {!nativo() && celularAndroid() && !chamadaFechada && (
              <section className="panel pb" style={{ display: 'grid', gap: 8, textAlign: 'center', color: 'var(--navy)' }}>
                <b>Baixe o app e tenha todo o seu histórico de jogos!</b>
                <button className="btn sm" onClick={() => void abrirLink(ENDERECO_NA_LOJA)}>Baixar para Android</button>
                <button className="lnk" onClick={() => setChamadaFechada(true)}>Agora não</button>
              </section>
            )}

            <section className="panel">
              <div className="ph"><span>Confirmados <span className="num">({confirmados.length})</span></span></div>
              {confirmados.length === 0 && <div className="pb mut">Ninguém confirmou ainda. Seja o primeiro!</div>}
              {confirmados.map((confirmado) => <div key={confirmado.id} className="tr"><span className="nome">{confirmado.comConta ? nomeVisivel(confirmado.id, confirmado.nome) : confirmado.nome}</span>{confirmado.goleiro && <LuvaDoGoleiro tamanho={26} rotulo="goleiro" />}{confirmado.naFila && <span className="mut">{confirmado.goleiro ? 'no gol' : 'na fila'}</span>}</div>)}
            </section>
          </>
        )}
      </div>
    </div>
  )
}
