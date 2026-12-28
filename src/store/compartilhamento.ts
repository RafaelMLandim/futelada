// Pelada compartilhada (PLANO.md, seção 16). Quem está no controle publica a pelada na nuvem a cada mudança;
// quem acompanha pelo link vê ao vivo. O dono pode passar o controle (link com chave) e retomar depois.

import { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { peladasRolando, pessoasDaPelada, type PessoaDaPelada } from '../logic/peladaDaTurma'
import { novoCodigo } from '../logic/torneio'
import { obterNuvem } from '../nuvem'
import type { PeladaCompartilhada, PeladaDaTurma } from '../nuvem/tipos'
import type { AppState } from '../types/app'
import { enderecoDoSite } from '../utils/nativo'
import { maiusculas } from '../utils/formatar'
import { carregar } from './armazenamento'
import { useConta } from './conta'
import { codigoDaPelada, linkDaPelada } from './linkDaPelada'
import { useJogadoresDaTurma, useTurmas } from './turmas'
import type { Pelada } from './usePelada'

/** Links do compartilhamento da pelada do dono (null = quem não é o dono, ou sem nuvem: o botão de compartilhar não aparece). */
export const Compartilhamento = createContext<{
  criarLinks: () => Promise<LinksDaPelada | null>
  /** A pelada já chegou ao servidor: só então o link funciona para quem abrir (sem internet, ela fica esperando no celular). */
  noServidor: boolean
  /** Quem pode receber o controle (pessoas com conta ligadas à pelada; PLANO.md, seção 28.3). */
  pessoas: PessoaDaPelada[]
  /** Passa o controle para a pessoa escolhida. false = não deu (sem internet, ou ela saiu da lista). */
  passarPara: (pessoa: PessoaDaPelada) => Promise<boolean>
} | null>(null)

export type LinksDaPelada = { acompanhar: string; controle: string }
/** Endereço do link para assumir o controle da pelada (com a chave; pede login). */
export const linkDeControle = (codigo: string, chave: string) => `${enderecoDoSite()}/?controle=${codigo}&chave=${chave}`

/** Chave do link de controle: difícil de adivinhar (só quem recebeu o link assume o controle). */
function novaChave(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(15))
  return Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0')).join('').slice(0, 20)
}

export type Publicada = { codigo: string; app: PeladaCompartilhada['app'] }

/** Publica a pelada na nuvem (só quem está no controle consegue). */
export const publicar = (publicada: Publicada, encerrada: boolean) => void obterNuvem().then((nuvem) => nuvem?.publicarPeladaCompartilhada(
  publicada.codigo, { app: publicada.app, encerrada, atualizadaEm: Date.now() },
)).catch(() => null)

/** Ouve a pelada na nuvem e quem é este celular (para saber se ele está no controle). */
export function usePeladaNaNuvem(codigo: string | null) {
  // guarda de qual código é a resposta (trocar de código não mostra a pelada anterior)
  const [ouvida, setOuvida] = useState<{ codigo: string; dados: PeladaCompartilhada | null; noServidor: boolean } | null>(null)
  const [eu, setEu] = useState<{ uid: string; nome: string | null } | null>(null)
  // quem é este celular (o nome vai para a nuvem quando compartilha ou assume o controle)
  useEffect(() => {
    let parar = () => {}
    let vivo = true
    void obterNuvem().then(async (nuvem) => {
      if (!nuvem) return
      const uid = await nuvem.usuario()
      // só o nome: o e-mail não vai para a nuvem (quem tem o link de acompanhar veria o e-mail de quem organiza)
      if (vivo) parar = nuvem.ouvirPerfil((perfil) => setEu({ uid, nome: perfil?.nome ?? null }))
    })
    return () => { vivo = false; parar() }
  }, [])
  useEffect(() => {
    if (!codigo) return
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (nuvem && vivo) parar = nuvem.ouvirPeladaCompartilhada(codigo, (dados, noServidor) => setOuvida({ codigo, dados, noServidor }), () => setOuvida({ codigo, dados: null, noServidor: false }))
    })
    return () => { vivo = false; parar() }
  }, [codigo])
  const naNuvem = codigo && ouvida?.codigo === codigo ? ouvida.dados : undefined
  const noControle = !!naNuvem && !!eu && naNuvem.controlador === eu.uid
  const noServidor = !!naNuvem && ouvida?.codigo === codigo && ouvida.noServidor
  return { naNuvem, eu, noControle, noServidor }
}

/** Publica a pelada a cada mudança enquanto este celular está no controle (com um pequeno atraso, para juntar mudanças). */
export function usePublicar(codigo: string | null, app: Pick<AppState, 'estado' | 'crono'>, noControle: boolean) {
  // a última versão publicada: quando a pelada acaba, ela vai de novo como "encerrada"
  const ultima = useRef<Publicada | null>(null)
  /** Tira a última versão publicada (para publicar o final uma vez só). */
  const tirarUltima = useCallback(() => {
    const anterior = ultima.current
    ultima.current = null
    return anterior
  }, [])
  useEffect(() => {
    if (!codigo || !noControle) { ultima.current = null; return }
    const publicada: Publicada = { codigo, app: { estado: app.estado, crono: app.crono } }
    ultima.current = publicada
    const espera = window.setTimeout(() => publicar(publicada, false), 400)
    return () => clearTimeout(espera)
  }, [codigo, app.estado, app.crono, noControle])
  return tirarUltima
}

/** Lado do dono: cria os links, publica enquanto está no controle, retoma o controle e recebe o encerramento. */
export function useCompartilhamento(pelada: Pelada) {
  const { app, compartilhar, substituir } = pelada
  const codigo = app.compartilhada ?? null
  const { naNuvem, eu, noControle, noServidor } = usePeladaNaNuvem(codigo)
  // antes de a nuvem responder (ou sem internet), o dono segue no controle
  const controlando = !naNuvem || noControle
  const tirarUltima = usePublicar(codigo, app, controlando && naNuvem !== null)

  // a pelada acabou aqui (encerrar ou cancelar zeram o app; a tela pode até fechar em seguida): publica o final
  useEffect(() => {
    const terminou = () => {
      // a pelada continua compartilhada (só fechou a tela): nada a publicar
      if (carregar()?.compartilhada) return
      const anterior = tirarUltima()
      if (anterior) publicar(anterior, true)
      // acabou: sai da lista "Peladas em andamento" de quem é da turma
      if (codigo) void obterNuvem().then((nuvem) => nuvem?.mostrarParaATurma(codigo, { turma: null, nomeDaTurma: null, contas: [] })).catch(() => null)
    }
    if (!codigo) terminou()
    return terminou
  }, [codigo]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Cria a pelada na nuvem (na primeira vez, ou se a tentativa anterior não chegou ao servidor) e devolve os dois links. */
  const criando = useRef(false)
  const criarLinks = useCallback(async (): Promise<LinksDaPelada | null> => {
    const nuvem = await obterNuvem()
    if (!nuvem) return null
    let atual = codigo
    let chave = app.chaveDeControle
    const faltouCriar = !atual || !chave
    if (faltouCriar) {
      // o mesmo código da lista e da cobrança: um link só para a pelada inteira
      atual = codigoDaPelada(app) ?? novoCodigo()
      chave = novaChave()
      compartilhar(atual, chave)
    }
    if ((faltouCriar || naNuvem === null) && !criando.current) {
      criando.current = true
      // não espera o servidor (com internet ruim a janela demorava até 7 s para abrir): ela mostra "Enviando…"
      // até a pelada chegar, e só então o link (um link de pelada que ainda não chegou dava "Não achamos essa pelada")
      void nuvem.criarPeladaCompartilhada(atual!, { app: { estado: app.estado, crono: app.crono }, nomeDoDono: eu?.nome ?? null }, chave!)
        .catch((erro) => console.error('Não deu para criar a pelada na nuvem', erro))
        .finally(() => { criando.current = false })
    }
    return { acompanhar: linkDaPelada(atual!), controle: linkDeControle(atual!, chave!) }
  }, [codigo, app, eu, naNuvem, compartilhar])

  /** O dono retoma o controle: pega a pelada como está na nuvem (o que o outro celular marcou). */
  const retomar = useCallback(async () => {
    const nuvem = await obterNuvem()
    if (!nuvem || !codigo || !naNuvem) return false
    const conseguiu = await nuvem.assumirControleDaPelada(codigo, null, eu?.nome ?? null)
    if (conseguiu) substituir(naNuvem.app)
    return conseguiu
  }, [codigo, naNuvem, eu, substituir])

  // Pelada da turma (PLANO.md, seção 28): começou a pelada com turma e conta, ela já vai para a nuvem sozinha
  // (sem tocar em Compartilhar), para quem é da turma ver na parte Pelada do app
  const conta = useConta()
  const turma = app.estado.config.turma ?? null
  useEffect(() => {
    if (codigo || !app.iniciada || !turma || !conta.logado || !eu || criando.current) return
    void criarLinks().catch(() => null)
  }, [codigo, app.iniciada, turma, conta.logado, eu, criarLinks])

  // quem pode ver: a turma com conta, quem está na pelada com conta e quem confirmou pelo link com a conta (só o dono grava)
  const jogadoresDaTurma = useJogadoresDaTurma(codigo ? turma : null)
  const { turmas } = useTurmas()
  const confirmados = useConfirmadosComConta(codigo ? (app.estado.listaDaPelada ?? null) : null)
  const souDono = !!naNuvem && !!eu && naNuvem.dono === eu.uid && !naNuvem.encerrada
  const daTurma = turmas?.find((item) => item.id === turma)
  const nomeDaTurma = daTurma?.nome ?? null
  // os outros organizadores da turma (seção 33)
  const organizadores = useMemo(() => (daTurma?.organizadores ?? []).filter((outra) => outra !== eu?.uid)
    .map((outra) => ({ conta: outra, nome: maiusculas(daTurma?.nomesDosOrganizadores?.[outra] ?? 'Organizador') })), [daTurma, eu])
  const pessoas = useMemo(() => (souDono && eu ? pessoasDaPelada(app.estado, jogadoresDaTurma, confirmados, eu.uid, organizadores) : SEM_PESSOAS),
    [souDono, eu, app.estado, jogadoresDaTurma, confirmados, organizadores])
  const contas = souDono ? pessoas.map((pessoa) => pessoa.conta).sort() : null
  const desejado = contas ? JSON.stringify([turma, nomeDaTurma, contas]) : null
  const gravado = naNuvem ? JSON.stringify([naNuvem.turma ?? null, naNuvem.nomeDaTurma ?? null, naNuvem.contas ?? []]) : null
  useEffect(() => {
    if (!codigo || !desejado || desejado === gravado) return
    const [turmaDaPelada, nome, lista] = JSON.parse(desejado) as [string | null, string | null, string[]]
    // um pequeno atraso: junta várias mudanças da lista numa gravação só
    const espera = window.setTimeout(() => void obterNuvem().then((nuvem) => nuvem?.mostrarParaATurma(codigo, { turma: turmaDaPelada, nomeDaTurma: nome, contas: lista })).catch(() => null), 1500)
    return () => clearTimeout(espera)
  }, [codigo, desejado, gravado])

  /** Passa o controle para quem foi escolhido: antes, garante que ela está nas contas (a regra confere). */
  const passarPara = useCallback(async (pessoa: PessoaDaPelada) => {
    const nuvem = await obterNuvem()
    if (!nuvem || !codigo || !contas) return false
    await nuvem.mostrarParaATurma(codigo, { turma, nomeDaTurma, contas })
    return nuvem.passarControleDaPelada(codigo, pessoa.conta, pessoa.nome).catch(() => false)
  }, [codigo, contas, turma, nomeDaTurma])

  return { codigo, criarLinks, noServidor, naNuvem, controlando, retomar, pessoas, passarPara }
}
const SEM_PESSOAS: PessoaDaPelada[] = []

/** Quem confirmou pelo link da lista com a conta (as contas). */
function useConfirmadosComConta(lista: string | null): { conta: string; nome: string }[] {
  const [ouvidos, setOuvidos] = useState<{ de: string; contas: { conta: string; nome: string }[] } | null>(null)
  useEffect(() => {
    if (!lista) return
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (nuvem && vivo) parar = nuvem.ouvirLista(lista, (_dados, confirmados) => setOuvidos({ de: lista, contas: confirmados.filter((item) => item.comConta).map((item) => ({ conta: item.id, nome: item.nome })) }))
    })
    return () => { vivo = false; parar() }
  }, [lista])
  return lista && ouvidos?.de === lista ? ouvidos.contas : SEM_CONTAS
}
const SEM_CONTAS: { conta: string; nome: string }[] = []

/** As peladas rolando agora em que esta conta está (a turma; PLANO.md, seção 28). null = carregando. */
export function usePeladasDaTurma(): PeladaDaTurma[] | null {
  const conta = useConta()
  const [peladas, setPeladas] = useState<PeladaDaTurma[] | null>(null)
  // de minuto em minuto: a pelada parada há 12 horas sai da lista mesmo sem mudança na nuvem
  const [agora, setAgora] = useState(() => Date.now())
  useEffect(() => {
    const relogio = window.setInterval(() => setAgora(Date.now()), 60_000)
    return () => clearInterval(relogio)
  }, [])
  useEffect(() => {
    let parar = () => {}
    let vivo = true
    void obterNuvem().then((nuvem) => {
      if (!nuvem) { setPeladas([]); return }
      if (vivo) parar = nuvem.ouvirPeladasDaTurma(setPeladas, () => setPeladas([]))
    })
    return () => { vivo = false; parar() }
  }, [])
  if (!peladas) return null
  return peladasRolando(peladas, conta.perfil?.uid ?? null, agora)
}
