// Organizadores da turma (PLANO.md, seção 33): quem organiza junto. Qualquer organizador começa a pelada da turma, e
// o histórico é um só. O dono convida (entre os jogadores da turma que têm conta), tira e passa a organização; quem
// não é o dono pode sair. Sem trava no convite: as peladas grátis são contadas na hora de começar (turma e conta).

import { useState } from 'react'
import type { Turma } from '../nuvem/tipos'
import { useConta } from '../store/conta'
import { useJogadoresDaTurma, useTurmas } from '../store/turmas'
import { useConfirmar } from '../utils/confirmacao'
import { maiusculas } from '../utils/formatar'

/** Até quantos organizadores (as regras da nuvem também limitam). */
const MAXIMO_DE_ORGANIZADORES = 10

/** A parte "Organizadores" da janela de editar a turma. `aoSair`: esta conta saiu da organização (fecha a janela). */
export function OrganizadoresDaTurma({ turma, aoSair }: { turma: Turma; aoSair: () => void }) {
  const conta = useConta()
  const eu = conta.perfil?.uid ?? null
  const { convidar, tirar, passar } = useTurmas()
  const jogadores = useJogadoresDaTurma(turma.id)
  const confirmar = useConfirmar()
  const [escolhendo, setEscolhendo] = useState<'convidar' | 'passar' | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const organizadores = turma.organizadores ?? []
  if (!eu || !organizadores.length) return null
  const souDono = turma.dono === eu
  const nomeDe = (outra: string) => maiusculas(turma.nomesDosOrganizadores?.[outra] ?? jogadores.find((jogador) => jogador.conta === outra)?.nome ?? 'Organizador')
  // quem dá para convidar: jogadores da turma ligados a uma conta (a pessoa precisa ter o app e entrar com a conta)
  const convidaveis = [...new Map(jogadores.filter((jogador) => jogador.conta && !jogador.arquivado && !organizadores.includes(jogador.conta))
    .map((jogador) => [jogador.conta!, jogador.nome])).entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  const outros = organizadores.filter((outra) => outra !== eu)
  const deuErrado = () => setAviso('Não deu. Confira a internet e tente de novo.')

  const convidarConta = (outra: string, nome: string) => confirmar({
    titulo: 'Convidar para organizar?',
    mensagem: `${nome} passa a organizar a ${turma.nome} com você: começa as peladas da turma, marca o jogo e vê o histórico. Você pode tirar quando quiser.`,
    botao: 'Convidar',
    aoConfirmar: async () => { setEscolhendo(null); await convidar(turma.id, outra, nome).catch(deuErrado) },
  })
  const tirarConta = (outra: string) => confirmar({
    titulo: 'Tirar da organização?',
    mensagem: `${nomeDe(outra)} deixa de organizar a ${turma.nome}. Continua na turma como jogador.`,
    botao: 'Tirar', perigo: true,
    aoConfirmar: async () => { await tirar(turma.id, outra).catch(deuErrado) },
  })
  const passarPara = (outra: string) => confirmar({
    titulo: 'Passar a organização?',
    mensagem: `${nomeDe(outra)} passa a ser o dono da ${turma.nome}: convida, tira organizadores e pode remover a turma. Você continua como organizador.`,
    botao: 'Passar',
    aoConfirmar: async () => { setEscolhendo(null); await passar(turma.id, outra).catch(deuErrado) },
  })
  const sair = () => confirmar({
    titulo: 'Sair da organização?',
    mensagem: `Você deixa de organizar a ${turma.nome}: ela sai de "Peladas que organizo" e o histórico dela deixa de aparecer para você. Só ${nomeDe(turma.dono ?? '')} pode te convidar de novo.`,
    botao: 'Sair', perigo: true,
    aoConfirmar: async () => { await tirar(turma.id, eu).then(aoSair, deuErrado) },
  })

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div style={{ fontWeight: 600 }}>Organizadores</div>
      <div style={{ display: 'grid', border: '1px solid var(--linha, #d5dde6)', borderRadius: 8, overflow: 'hidden' }}>
        {organizadores.map((outra) => (
          <div key={outra} className="tr" style={{ minHeight: 44, padding: '6px 10px', gap: 8 }}>
            <span className="nome" style={{ flex: 1, minWidth: 0 }}>{nomeDe(outra)}{outra === eu ? ' (você)' : ''}</span>
            {outra === turma.dono && <span className="mut" style={{ fontSize: 13, fontWeight: 700 }}>dono</span>}
            {souDono && outra !== eu && <button type="button" className="lnk" style={{ color: 'var(--vermelho)' }} onClick={() => tirarConta(outra)}>Tirar</button>}
            {!souDono && outra === eu && <button type="button" className="lnk" style={{ color: 'var(--vermelho)' }} onClick={sair}>Sair</button>}
          </div>
        ))}
      </div>
      {souDono && escolhendo === null && (
        <div className="opcoes-lado-a-lado">
          <button type="button" className="btn w sm" disabled={organizadores.length >= MAXIMO_DE_ORGANIZADORES} onClick={() => { setAviso(null); setEscolhendo('convidar') }}>+ Convidar</button>
          <button type="button" className="btn w sm" disabled={!outros.length} onClick={() => { setAviso(null); setEscolhendo('passar') }}>Passar a organização</button>
        </div>
      )}
      {escolhendo === 'convidar' && (
        <div style={{ display: 'grid', gap: 6 }}>
          <div className="mut" style={{ fontSize: 13 }}>Quem já jogou na turma com a conta do app:</div>
          {convidaveis.length === 0
            ? <div className="mut" style={{ fontSize: 13 }}>Ninguém ainda. A pessoa precisa entrar no app com a conta e jogar uma pelada da turma (ou confirmar presença pelo app).</div>
            : convidaveis.map(([outra, nome]) => <button key={outra} type="button" className="btn w sm" onClick={() => convidarConta(outra, maiusculas(nome))}>{maiusculas(nome)}</button>)}
          <button type="button" className="lnk" style={{ justifySelf: 'center' }} onClick={() => setEscolhendo(null)}>Cancelar</button>
        </div>
      )}
      {escolhendo === 'passar' && (
        <div style={{ display: 'grid', gap: 6 }}>
          <div className="mut" style={{ fontSize: 13 }}>Para quem? Só entre os organizadores:</div>
          {outros.map((outra) => <button key={outra} type="button" className="btn w sm" onClick={() => passarPara(outra)}>{nomeDe(outra)}</button>)}
          <button type="button" className="lnk" style={{ justifySelf: 'center' }} onClick={() => setEscolhendo(null)}>Cancelar</button>
        </div>
      )}
      {aviso && <div role="status" style={{ color: 'var(--vermelho)', fontWeight: 600 }}>{aviso}</div>}
    </div>
  )
}
