import { useMemo, useState } from 'react'
import { useTurmas } from '../store/turmas'
import { obterNuvem } from '../nuvem'
import type { PeladaCompartilhada } from '../nuvem/tipos'
import { publicar, usePeladaNaNuvem, usePublicar } from '../store/compartilhamento'
import { completarEstado } from '../store/migracao'
import { usePelada } from '../store/usePelada'
import { useConfirmar } from '../utils/confirmacao'
import { Ajudando } from '../utils/somenteLeitura'
import { useVoltar } from '../utils/voltar'
import { AbasDaPelada, AcompanharPelada, Faixa, PeladaAoVivo, SemPelada } from './PeladaAoVivo'
import { PeladaEncerrada } from './PeladaEncerrada'

/**
 * Link de controle da pelada (?controle=CÓDIGO&chave=…, PLANO.md, seção 16): quem recebeu assume o controle
 * e passa a marcar a pelada de outra pessoa. Um celular por vez: os outros só acompanham. Sem chave (o dono
 * passou o controle para esta conta, seção 28.3): marca enquanto estiver no controle; depois, só acompanha.
 * `aoVoltar`: aberto dentro do app (o botão e o "voltar" do celular).
 */
export function AjudarPelada({ codigo, chave, aoVoltar }: { codigo: string; chave: string; aoVoltar?: () => void }) {
  const { naNuvem, eu, noControle } = usePeladaNaNuvem(codigo)
  const { turmas } = useTurmas()
  // organizador da turma da pelada (seção 33): assume sem o link de controle, como o dono
  const organizo = !!naNuvem?.turma && !!turmas?.some((turma) => turma.id === naNuvem.turma)
  useVoltar(!!aoVoltar && (!!noControle || (organizo && !chave)), () => aoVoltar?.())
  const confirmar = useConfirmar()
  const [erro, setErro] = useState<string | null>(null)
  if (!naNuvem || !eu) return <SemPelada carregando={naNuvem === undefined || !eu} />

  const dono = naNuvem.nomeDoDono ?? 'quem criou a pelada'
  if (naNuvem.encerrada) return <PeladaEncerrada dados={naNuvem} aviso={naNuvem.turma && naNuvem.nomeDaTurma ? `foi para o histórico da ${naNuvem.nomeDaTurma}` : `foi para o histórico de ${dono}`} />
  if (noControle) return <PeladaControlada key={naNuvem.dono} dados={naNuvem} codigo={codigo} aoVoltar={aoVoltar} />
  // sem chave, não tem como assumir: o dono retomou (ou passou para outra pessoa) e este celular só acompanha
  if (!chave && !organizo) return <AcompanharPelada codigo={codigo} aoVoltar={aoVoltar} />

  const assumir = () => confirmar({
    titulo: 'Assumir o controle?',
    mensagem: `Você passa a marcar a pelada de ${dono}. ${naNuvem.nomeDoControlador ?? 'O celular que estava marcando'} passa a só acompanhar.`,
    botao: 'Assumir',
    aoConfirmar: async () => {
      const nuvem = await obterNuvem()
      const conseguiu = await nuvem?.assumirControleDaPelada(codigo, chave || null, eu.nome).catch(() => false)
      setErro(conseguiu ? null : organizo ? 'Não deu para assumir. Confira a internet e tente de novo.' : 'Esse link de controle não vale. Peça um novo para quem criou a pelada.')
    },
  })
  return (
    <PeladaAoVivo dados={naNuvem}
      faixa={<Faixa cor="var(--navy)">Pelada de {dono} · quem marca agora: {naNuvem.nomeDoControlador ?? dono}</Faixa>}
      extra={(
        <div className="pb" style={{ display: 'grid', gap: 6, background: '#fff' }}>
          <button className="btn" onClick={assumir}>Assumir o controle</button>
          {aoVoltar && <button className="btn w sm" onClick={aoVoltar}>Voltar</button>}
          {erro && <div role="status" className="mut" style={{ color: 'var(--vermelho)', fontWeight: 700, textAlign: 'center' }}>{erro}</div>}
        </div>
      )} />
  )
}

/** A pelada de outra pessoa, com este celular no controle: marca tudo e publica a cada mudança. */
function PeladaControlada({ dados, codigo, aoVoltar }: { dados: PeladaCompartilhada; codigo: string; aoVoltar?: () => void }) {
  // começa como está na nuvem (só na memória: a pelada salva neste celular não muda)
  const pelada = usePelada({ estado: completarEstado(dados.app.estado), iniciada: true, crono: dados.app.crono })
  const [encerrou, setEncerrou] = useState(false)
  usePublicar(codigo, pelada.app, !encerrou)
  // encerrar: publica o final (vai para o histórico do dono, que guarda quando abrir o app); cancelar não existe aqui
  const doAjudante = useMemo(() => ({
    ...pelada,
    encerrar: () => {
      setEncerrou(true)
      publicar({ codigo, app: { estado: pelada.app.estado, crono: pelada.app.crono } }, true)
    },
    cancelar: () => {},
  }), [pelada, codigo])
  const dono = dados.nomeDoDono ?? 'quem criou a pelada'
  return (
    <Ajudando.Provider value={{ nomeDoDono: dados.nomeDoDono, nomeDaTurma: dados.turma ? dados.nomeDaTurma : null }}>
      <AbasDaPelada pelada={doAjudante} faixa={(
        <Faixa cor="var(--verde)">
          {aoVoltar && <button className="lnk" onClick={aoVoltar} style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>← Voltar</button>}
          Você está no controle · pelada de {dono}
        </Faixa>
      )} />
    </Ajudando.Provider>
  )
}
