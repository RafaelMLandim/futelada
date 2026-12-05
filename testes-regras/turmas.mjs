// Turma compartilhada (PLANO.md, seção 33) no emulador do Firestore: vários organizadores, passar a organização,
// sair, o contador de peladas grátis só do servidor e a lista do dia, a agenda e o controle da pelada para os organizadores.
// Rodar: npm run test:regras
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'

let ambiente
before(async () => {
  ambiente = await initializeTestEnvironment({ projectId: 'demo-dois-ou-dez', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
beforeEach(() => ambiente.clearFirestore())
after(() => ambiente.cleanup())

const comGoogle = (uid) => ambiente.authenticatedContext(uid, { firebase: { sign_in_provider: 'google.com' } }).firestore()
// bruno é o dono da turma, rafael vira co-organizador, beto é um estranho
const bruno = () => comGoogle('bruno')
const rafael = () => comGoogle('rafael')
const beto = () => comGoogle('beto')
const anonimo = () => ambiente.authenticatedContext('anonimo', { firebase: { sign_in_provider: 'anonymous' } }).firestore()
const servidor = (fazer) => ambiente.withSecurityRulesDisabled((contexto) => fazer(contexto.firestore()))

const TURMA = 'turmas/T1'
const nova = (dono = 'bruno') => ({ nome: 'PELADA DE TERÇA', criadaEm: 1, dias: [2], hora: '20:00', dono, organizadores: [dono], nomesDosOrganizadores: { [dono]: 'Bruno' } })
const criarComRafael = async () => {
  await assertSucceeds(setDoc(doc(bruno(), TURMA), nova()))
  await assertSucceeds(updateDoc(doc(bruno(), TURMA), { organizadores: arrayUnion('rafael'), 'nomesDosOrganizadores.rafael': 'Rafael' }))
}

describe('turma compartilhada', () => {
  test('criar: só a própria conta como dona e única organizadora, sem contador', async () => {
    await assertFails(setDoc(doc(anonimo(), TURMA), nova('anonimo')))
    await assertFails(setDoc(doc(beto(), TURMA), nova('bruno')))
    await assertFails(setDoc(doc(bruno(), TURMA), { ...nova(), organizadores: ['bruno', 'beto'] }))
    await assertFails(setDoc(doc(bruno(), TURMA), { ...nova(), peladasGratis: 0 }))
    await assertSucceeds(setDoc(doc(bruno(), TURMA), nova()))
  })

  test('ler: só os organizadores; listar, só as próprias', async () => {
    await criarComRafael()
    await assertSucceeds(getDoc(doc(rafael(), TURMA)))
    await assertFails(getDoc(doc(beto(), TURMA)))
    await assertSucceeds(getDocs(query(collection(rafael(), 'turmas'), where('organizadores', 'array-contains', 'rafael'))))
    await assertFails(getDocs(query(collection(beto(), 'turmas'), where('organizadores', 'array-contains', 'bruno'))))
    // turma que não existe: confere antes de migrar
    await assertSucceeds(getDoc(doc(beto(), 'turmas/NAOEXISTE')))
  })

  test('o co-organizador muda o nome, os dias e a hora, mas não convida, não passa e não tira ninguém', async () => {
    await criarComRafael()
    await assertSucceeds(updateDoc(doc(rafael(), TURMA), { nome: 'PELADA DE QUARTA', dias: [3], 'nomesDosOrganizadores.rafael': 'Rafa' }))
    await assertFails(updateDoc(doc(rafael(), TURMA), { 'nomesDosOrganizadores.bruno': 'Outro' }))
    await assertFails(updateDoc(doc(rafael(), TURMA), { organizadores: arrayUnion('beto') }))
    await assertFails(updateDoc(doc(rafael(), TURMA), { dono: 'rafael' }))
    await assertFails(updateDoc(doc(rafael(), TURMA), { organizadores: arrayRemove('bruno') }))
    await assertFails(deleteDoc(doc(rafael(), TURMA)))
    await assertFails(updateDoc(doc(beto(), TURMA), { nome: 'INVADIDA' }))
  })

  test('o co-organizador sai sozinho; o dono só sai depois de passar a organização', async () => {
    await criarComRafael()
    await assertFails(updateDoc(doc(bruno(), TURMA), { organizadores: arrayRemove('bruno') }))
    await assertSucceeds(updateDoc(doc(rafael(), TURMA), { organizadores: arrayRemove('rafael'), 'nomesDosOrganizadores.rafael': deleteField() }))
    await assertFails(getDoc(doc(rafael(), TURMA)))
  })

  test('passar a organização: só para quem já é organizador; o novo dono manda', async () => {
    await criarComRafael()
    await assertFails(updateDoc(doc(bruno(), TURMA), { dono: 'beto' }))
    await assertSucceeds(updateDoc(doc(bruno(), TURMA), { dono: 'rafael' }))
    await assertSucceeds(updateDoc(doc(bruno(), TURMA), { organizadores: arrayRemove('bruno'), 'nomesDosOrganizadores.bruno': deleteField() }))
    await assertSucceeds(updateDoc(doc(rafael(), TURMA), { organizadores: arrayUnion('beto') }))
    await assertSucceeds(deleteDoc(doc(rafael(), TURMA)))
  })

  test('as peladas grátis da turma só o servidor conta (nem o dono zera)', async () => {
    await criarComRafael()
    await servidor((banco) => updateDoc(doc(banco, TURMA), { peladasGratis: 10 }))
    await assertFails(updateDoc(doc(bruno(), TURMA), { peladasGratis: 0 }))
    await assertFails(updateDoc(doc(rafael(), TURMA), { peladasGratis: 0 }))
    await assertSucceeds(updateDoc(doc(bruno(), TURMA), { nome: 'OUTRO NOME' }))
  })

  test('jogadores e histórico: os organizadores leem e gravam; só o dono apaga; estranho nada', async () => {
    await criarComRafael()
    await assertSucceeds(setDoc(doc(rafael(), `${TURMA}/jogadores/j1`), { nome: 'FELIPE', peladas: 1 }))
    await assertSucceeds(setDoc(doc(rafael(), `${TURMA}/historico/p1`), { data: 1, dia: 'TER', turma: 'T1', estado: {} }))
    await assertSucceeds(getDocs(collection(bruno(), `${TURMA}/historico`)))
    await assertFails(getDocs(collection(beto(), `${TURMA}/historico`)))
    await assertFails(setDoc(doc(beto(), `${TURMA}/jogadores/j2`), { nome: 'INTRUSO' }))
    await assertFails(deleteDoc(doc(rafael(), `${TURMA}/historico/p1`)))
    await assertSucceeds(deleteDoc(doc(bruno(), `${TURMA}/historico/p1`)))
  })
})

describe('o que a turma compartilhada libera para os organizadores', () => {
  const agenda = (dono) => ({ dono, nomeDoDono: 'Bruno', nomeDaTurma: 'PELADA DE TERÇA', dias: [2], hora: '20:00', contas: ['beto'] })

  test('agenda: qualquer organizador regrava, sempre em nome do dono da turma', async () => {
    await criarComRafael()
    await assertSucceeds(setDoc(doc(rafael(), 'agendas/T1'), agenda('bruno')))
    await assertFails(setDoc(doc(rafael(), 'agendas/T1'), agenda('rafael')))
    await assertFails(setDoc(doc(beto(), 'agendas/T1'), agenda('bruno')))
  })

  test('agenda de turma antiga (sem turma compartilhada): só o dono, como antes', async () => {
    await assertSucceeds(setDoc(doc(bruno(), 'agendas/ANTIGA'), agenda('bruno')))
    await assertFails(setDoc(doc(rafael(), 'agendas/ANTIGA'), agenda('rafael')))
  })

  test('lista do dia aberta pelo dono: o co-organizador põe na fila e apaga; estranho não', async () => {
    await criarComRafael()
    const LISTA = 'listas/T1-20261201'
    await assertSucceeds(setDoc(doc(bruno(), LISTA), { organizador: 'bruno', data: 'TER, 01 DE DEZ' }))
    await assertSucceeds(setDoc(doc(beto(), `${LISTA}/confirmados/beto`), { nome: 'BETO', comConta: true, em: 1 }))
    await assertSucceeds(updateDoc(doc(rafael(), `${LISTA}/confirmados/beto`), { naFila: true }))
    await assertFails(updateDoc(doc(anonimo(), `${LISTA}/confirmados/beto`), { naFila: false }))
    await assertSucceeds(deleteDoc(doc(rafael(), `${LISTA}/confirmados/beto`)))
    await assertSucceeds(deleteDoc(doc(rafael(), LISTA)))
  })

  test('pelada da turma começada pelo dono: o co-organizador retoma o controle sem a chave; estranho não', async () => {
    await criarComRafael()
    const PELADA = 'peladas/T1-20261201'
    await assertSucceeds(setDoc(doc(bruno(), PELADA), {
      dono: 'bruno', nomeDoDono: 'Bruno', controlador: 'bruno', nomeDoControlador: 'Bruno', app: { estado: {}, crono: {} }, encerrada: false, atualizadaEm: 1, turma: 'T1',
    }))
    await assertFails(updateDoc(doc(beto(), PELADA), { controlador: 'beto', nomeDoControlador: 'Beto' }))
    await assertSucceeds(updateDoc(doc(rafael(), PELADA), { controlador: 'rafael', nomeDoControlador: 'Rafael' }))
    await assertSucceeds(updateDoc(doc(rafael(), PELADA), { app: { estado: { placar: [1, 0] }, crono: {} }, encerrada: true, atualizadaEm: 2 }))
  })
})

describe('caixa da turma (seção 34)', () => {
  test('o caixa e as caixinhas da turma: os organizadores leem, lançam e apagam; estranho nada', async () => {
    await criarComRafael()
    await assertSucceeds(setDoc(doc(rafael(), `${TURMA}/caixa/l1`), { tipo: 'entrada', valor: 10, descricao: 'Campo · BETO', data: 1, turma: 'T1' }))
    await assertSucceeds(getDocs(collection(bruno(), `${TURMA}/caixa`)))
    await assertSucceeds(deleteDoc(doc(bruno(), `${TURMA}/caixa/l1`)))
    await assertSucceeds(setDoc(doc(bruno(), `${TURMA}/caixinhas/c1`), { nome: 'Bola nova', meta: 100, data: 1, turma: 'T1' }))
    await assertFails(getDocs(collection(beto(), `${TURMA}/caixa`)))
    await assertFails(setDoc(doc(beto(), `${TURMA}/caixa/l2`), { tipo: 'saida', valor: 999, descricao: 'Roubo', data: 1 }))
    await assertFails(getDoc(doc(beto(), `${TURMA}/caixinhas/c1`)))
  })

  test('cobrança da turma: o co-organizador confirma e republica; estranho só avisa', async () => {
    await criarComRafael()
    const COBRANCA = 'cobrancas/CAMPO1'
    const cobranca = (organizador) => ({ organizador, data: 'TER', valor: 10, pix: 'x', chave: 'k', recebedor: 'Bruno', confirmarAuto: false, jogadores: [], turma: 'T1' })
    // só cria com turma quem organiza a turma
    await assertFails(setDoc(doc(beto(), COBRANCA), cobranca('beto')))
    await assertSucceeds(setDoc(doc(bruno(), COBRANCA), cobranca('bruno')))
    await assertSucceeds(setDoc(doc(beto(), `${COBRANCA}/avisos/beto`), { status: 'avisou', nome: 'BETO', em: 1 }))
    await assertFails(setDoc(doc(beto(), `${COBRANCA}/avisos/beto`), { status: 'pago', nome: 'BETO', em: 2 }))
    await assertSucceeds(setDoc(doc(rafael(), `${COBRANCA}/avisos/beto`), { status: 'pago', nome: 'BETO', em: 3 }))
    await assertSucceeds(setDoc(doc(rafael(), COBRANCA), cobranca('rafael')))
    await assertFails(setDoc(doc(beto(), COBRANCA), cobranca('beto')))
    // cobrança sem turma: só quem criou, como antes
    await assertSucceeds(setDoc(doc(bruno(), 'cobrancas/SO'), { organizador: 'bruno', valor: 1 }))
    await assertFails(setDoc(doc(rafael(), 'cobrancas/SO/avisos/beto'), { status: 'pago', nome: 'BETO', em: 1 }))
  })
})

describe('login do iPhone pela ponte (seção 36)', () => {
  // no iPhone o banco é o nativo, que entra com um token do servidor: o "sign_in_provider" vira "custom"
  const visitantePelaPonte = () => ambiente.authenticatedContext('anonimo', { anonimo: true, firebase: { sign_in_provider: 'custom' } }).firestore()
  const contaPelaPonte = (uid) => ambiente.authenticatedContext(uid, { firebase: { sign_in_provider: 'custom' } }).firestore()

  test('o visitante pela ponte continua visitante; a conta pela ponte continua conta', async () => {
    // criar turma é só para quem tem conta
    await assertFails(setDoc(doc(visitantePelaPonte(), TURMA), nova('anonimo')))
    await assertSucceeds(setDoc(doc(contaPelaPonte('bruno'), TURMA), nova('bruno')))
    // a lista de presença: o visitante pela ponte abre a dele, como o visitante de sempre
    await assertSucceeds(setDoc(doc(visitantePelaPonte(), 'listas/LINKIPHONE'), { organizador: 'anonimo', data: '2026-12-05' }))
  })
})
