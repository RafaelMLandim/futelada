import { useContext, useEffect, useState } from 'react'
import { FaixaDaBateria, VoltarAoInicio } from '../components/navegacao'
import { nuvemDisponivel, obterNuvem } from '../nuvem'
import type { PeladaCompartilhada } from '../nuvem/tipos'
import { Compartilhamento, useCompartilhamento } from '../store/compartilhamento'
import { usePeladasDeHoje, useProximasPeladas, type PeladaDeHoje } from '../store/peladasDeHoje'
import { codigoDoDia, ehDiaDePelada, temHorario } from '../logic/agenda'
import { LinkDaPelada } from './LinkDaPelada'
import { PeladasEmAndamento, ProximasPeladas } from '../components/PeladasEmAndamento'
import { useConta } from '../store/conta'
import { useTurmas } from '../store/turmas'
import { Barra } from '../components/Barra'
import { PeladasQueOrganizo } from '../components/PeladasQueOrganizo'
import { dataHoje } from '../utils/formatar'
import { guardarPeladaEncerrada, peladaEncerrada } from '../store/encerramento'
import { completarEstado } from '../store/migracao'
import { codigoDaPelada } from '../store/linkDaPelada'
import { Faixa, PeladaAoVivo } from './PeladaAoVivo'
import { AjudarPelada } from './AjudarPelada'
import { PeladaEncerrada } from './PeladaEncerrada'
import { useConfirmar } from '../utils/confirmacao'
import { Icone, type NomeIcone } from '../components/Icone'
import { useCobranca } from '../store/cobranca'
import { useVoltar } from '../utils/voltar'
import { useMusicaDeFundo } from '../utils/musica'
import { usePelada } from '../store/usePelada'
import { Config } from './Config'
import { Jogo } from './jogo/Jogo'
import { Lista } from './Lista'
import { Tabela } from './Tabela'
import { useBateriaFraca } from '../utils/bateria'

type Aba = 'lista' | 'jogo' | 'tabela' | 'ajustes'

/** A pelada do dia: abas Lista/Fila, Jogo, Tabela e Ajustes. */
export function PeladaApp() {
  const pelada = usePelada()
  // campo pago: fica ouvindo os "Já paguei" mesmo fora da Lista
  const cobranca = useCobranca(pelada)
  // pelada compartilhada: publica a cada mudança para quem acompanha pelo link (PLANO.md, seção 16)
  const compartilhamento = useCompartilhamento(pelada)
  const conta = useConta()
  const { app } = pelada
  // música de fundo enquanto prepara a pelada; o primeiro apito para a música
  useMusicaDeFundo(app.estado.historico.length === 0 && !app.estado.emCampo)
  const emJogo = app.estado.emCampo !== null
  const { turmas } = useTurmas()
  // a turma desta pelada nova já foi escolhida nesta tela (a de antes não vale: pode ser de outra pelada)
  const [turmaEscolhida, setTurmaEscolhida] = useState(false)
  const [turmaCriadaAgora, setTurmaCriadaAgora] = useState<string | null>(null) // a nuvem demora um instante para listar
  if (app.iniciada && turmaEscolhida) setTurmaEscolhida(false) // a próxima pelada escolhe de novo
  const [aba, setAba] = useState<Aba>(emJogo ? 'jogo' : 'lista')
  const bateriaFraca = useBateriaFraca() // 15% ou menos e fora da tomada: faixa vermelha para passar o controle
  // peladas de hoje da turma (PLANO.md, seções 28.1 e 28.4): entrar na lista, assistir ou marcar, sem link
  const peladasDeHoje = usePeladasDeHoje()
  const proximasPeladas = useProximasPeladas()
  const [abertaDeHoje, setAbertaDeHoje] = useState<{ codigo: string; marcar: boolean } | null>(null)
  // começar uma pelada de uma turma desta conta (a de hoje, fora do dia ou a que acabou de criar): vai para os ajustes
  const comecarDaTurma = (turma: string, criadaAgora: boolean) => {
    pelada.aplicar((estado) => ({ ...estado, config: { ...estado.config, turma } }))
    if (criadaAgora) setTurmaCriadaAgora(turma)
    setTurmaEscolhida(true)
  }
  const abrirDeHoje = async (escolhida: PeladaDeHoje) => {
    if (escolhida.minha) return comecarDaTurma(escolhida.turma, false)
    // antes do organizador começar, a lista do dia ainda pode não existir: quem é da turma abre (em nome do dono)
    if (!escolhida.aoVivo) await obterNuvem().then((nuvem) => nuvem?.abrirListaDoDia(escolhida.codigo, escolhida.organizador, dataHoje())).catch(() => null)
    // organizador da turma (seção 33): abre a pelada de outro organizador com o "Assumir o controle"
    setAbertaDeHoje({ codigo: escolhida.codigo, marcar: escolhida.noControle || (escolhida.organizo && !!escolhida.aoVivo) })
  }

  // Quem ajudou encerrou a pelada: o celular do dono guarda sozinho no histórico dele (só ele grava na
  // própria conta) e fecha a pelada; fica o resultado final na tela até ele fechar.
  const [encerradaPorOutro, setEncerradaPorOutro] = useState<PeladaCompartilhada | null>(null)
  const { naNuvem, controlando } = compartilhamento
  useEffect(() => {
    if (!naNuvem?.encerrada || controlando) return
    const final = peladaEncerrada(completarEstado(naNuvem.app.estado), naNuvem.app.crono)
    if (conta.logado) guardarPeladaEncerrada(final, codigoDaPelada(pelada.app))
    setEncerradaPorOutro(naNuvem) // eslint-disable-line react-hooks/set-state-in-effect
    pelada.encerrar()
  }, [naNuvem, controlando]) // eslint-disable-line react-hooks/exhaustive-deps
  // "voltar" do celular em outra aba: volta para a principal (Jogo, se tem jogo; senão Lista)
  const principal: Aba = emJogo ? 'jogo' : 'lista'
  useVoltar(app.iniciada && aba !== principal, () => setAba(principal))

  // Cancelar: descarta a pelada (nada vai para o histórico nem para o caixa) e volta os ajustes de antes
  const voltarAoInicio = useContext(VoltarAoInicio)
  const confirmar = useConfirmar()
  const cancelar = () => confirmar({
    titulo: 'Cancelar a pelada?',
    mensagem: app.iniciada
      ? 'A lista, os jogos e os pagamentos de hoje serão apagados. Nada vai para o histórico nem para o caixa, e o link de pagamento deixa de funcionar.'
      : 'Os ajustes que você mudou agora voltam a ser como antes.',
    botao: 'Cancelar pelada', voltar: 'Continuar', perigo: true,
    aoConfirmar: () => {
      const codigo = app.estado.cobranca
      if (codigo) void obterNuvem().then((n) => n?.apagarCobranca(codigo)).catch(() => null)
      const lista = pelada.app.estado.listaDaPelada
      if (lista) void obterNuvem().then((n) => n?.apagarLista(lista)).catch(() => null)
      pelada.cancelar()
      setAba('lista')
      voltarAoInicio?.()
    },
  })

  if (encerradaPorOutro) {
    const quem = encerradaPorOutro.nomeDoControlador ?? 'Outra pessoa'
    const fechar = () => { setEncerradaPorOutro(null); setAba('lista'); voltarAoInicio?.() }
    return <PeladaEncerrada dados={encerradaPorOutro} aviso={`${quem} encerrou${conta.logado ? ' · guardada no seu histórico' : ''}`} aoFechar={fechar} />
  }

  // da turma: o link da pelada dentro do app (presença, ao vivo, pagar); com o controle passado para esta conta, marca (seção 28.3)
  if (abertaDeHoje && !app.iniciada) {
    const voltar = () => setAbertaDeHoje(null)
    const passadaParaMim = abertaDeHoje.marcar || !!peladasDeHoje?.some((item) => item.codigo === abertaDeHoje.codigo && item.noControle)
    return passadaParaMim ? <AjudarPelada codigo={abertaDeHoje.codigo} chave="" aoVoltar={voltar} /> : <LinkDaPelada codigo={abertaDeHoje.codigo} aoVoltar={voltar} />
  }

  // Criando a pelada: primeiro a turma (obrigatória, escolhida de propósito), depois os ajustes, depois a lista
  if (!app.iniciada) {
    const turmaValida = !!app.estado.config.turma && (app.estado.config.turma === turmaCriadaAgora || !!turmas?.some((turma) => turma.id === app.estado.config.turma))
    if (conta.logado && nuvemDisponivel() && (!turmaEscolhida || !turmaValida)) {
      return (
        <div className="scr">
          <Barra titulo="Pelada" sub={dataHoje()} />
          {/* seção 28.6: hoje (jogar ou começar), as próximas (só para saber) e, embaixo, o que esta conta organiza */}
          <div className="conteudo">
            <PeladasEmAndamento peladas={peladasDeHoje} aoAbrir={(escolhida) => void abrirDeHoje(escolhida)} />
            <ProximasPeladas proximas={proximasPeladas} />
            <PeladasQueOrganizo aoComecar={comecarDaTurma} />
          </div>
        </div>
      )
    }
    // dia de pelada da turma: a lista é a do dia (código fixo), onde quem é da turma já pode ter confirmado pelo app
    const comecar = () => {
      const turmaDaPelada = turmas?.find((turma) => turma.id === app.estado.config.turma)
      const agora = new Date()
      if (turmaDaPelada && temHorario(turmaDaPelada) && ehDiaDePelada(turmaDaPelada, agora) && !app.estado.listaDaPelada && conta.perfil) {
        const codigo = codigoDoDia(turmaDaPelada.id, agora)
        pelada.aplicar((estado) => ({ ...estado, listaDaPelada: codigo }))
        void obterNuvem().then((nuvem) => nuvem?.abrirListaDoDia(codigo, conta.perfil!.uid, dataHoje())).catch(() => null)
      }
      pelada.iniciar()
      setAba('lista')
    }
    return <Config pelada={pelada} onCancelar={cancelar} onPronto={comecar} />
  }

  // Pelada compartilhada com outra pessoa no controle: este celular só acompanha (e retoma quando quiser)
  if (naNuvem && !controlando && !naNuvem.encerrada) {
    const quem = naNuvem.nomeDoControlador ?? 'Outra pessoa'
    const retomar = () => confirmar({
      titulo: 'Retomar o controle?',
      mensagem: `Você volta a marcar a pelada, do jeito que ${quem} deixou. O celular de ${quem} passa a só acompanhar.`,
      botao: 'Retomar',
      aoConfirmar: () => void compartilhamento.retomar(),
    })
    return (
      <PeladaAoVivo dados={naNuvem} faixa={<Faixa cor="var(--navy)">{quem} está no controle · seu celular só acompanha</Faixa>}
        extra={<div className="pb" style={{ background: '#fff' }}><button className="btn" onClick={retomar}>Retomar o controle</button></div>} />
    )
  }

  const abas: [Aba, NomeIcone, string][] = [
    ['lista', 'lista', emJogo ? 'Fila' : 'Lista'],
    ['jogo', 'bola', 'Jogo'],
    ['tabela', 'tabela', 'Tabela'],
    ['ajustes', 'ajustes', 'Ajustes'],
  ]

  return (
    <Compartilhamento.Provider value={nuvemDisponivel() ? compartilhamento : null}>
    {/* bateria fraca: a Barra mostra a faixa vermelha embaixo dela */}
    <FaixaDaBateria.Provider value={nuvemDisponivel() && bateriaFraca}>
    <div style={{ display: 'flex', flexDirection: 'column', height: 'var(--altura-tela)' }}>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        {aba === 'lista' && <Lista pelada={pelada} cobranca={cobranca} onApitar={() => setAba('jogo')} />}
        {aba === 'jogo' && <Jogo pelada={pelada} onLista={() => setAba('lista')} />}
        {aba === 'tabela' && <Tabela pelada={pelada} cobranca={cobranca} />}
        {aba === 'ajustes' && <Config pelada={pelada} onCancelar={cancelar} />}
      </div>
      <nav className="nav" aria-label="Navegação">
        {abas.map(([id, icone, rotulo]) => (
          <button key={id} className={aba === id ? 'on' : ''} aria-current={aba === id ? 'page' : undefined} onClick={() => setAba(id)}>
            <Icone nome={icone} tamanho={24} />
            <span>{rotulo}</span>
          </button>
        ))}
      </nav>
    </div>
    </FaixaDaBateria.Provider>
    </Compartilhamento.Provider>
  )
}
