// Funções do servidor (PLANO.md, seção 14.5, passo 3): o aviso de compra do RevenueCat grava o plano da
// conta, e o crédito de torneio é descontado aqui (o app não consegue mexer em planos/{uid}).

import { initializeApp } from 'firebase-admin/app'
import { FieldValue, getFirestore } from 'firebase-admin/firestore'
import { setGlobalOptions } from 'firebase-functions/v2'
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https'
import { onDocumentCreated } from 'firebase-functions/v2/firestore'
import { logger } from 'firebase-functions'
import { defineSecret } from 'firebase-functions/params'
import { codigoValido, idDaPeladaNaCarta, jogadoresDoTorneioValidos, jogadoresValidos } from './carta.js'
import { denunciaValida, deveRemover, idDaDenuncia } from './denuncia.js'
import { quemRecebe, resumoDoHistoricoValido } from './historico.js'
import { aplicarEvento, decidirComeco } from './plano.js'
import { getAuth } from 'firebase-admin/auth'
import nodemailer from 'nodemailer'
import { chaveDoEmail, emailValido, montarEmail, PEDIDOS_POR_HORA, registrarPedido } from './senha.js'

initializeApp()
const db = getFirestore()
setGlobalOptions({ region: 'southamerica-east1', maxInstances: 5 })

/** Senha que o RevenueCat manda no cabeçalho Authorization (configurada nos dois lados). */
const SENHA_DO_AVISO = defineSecret('REVENUECAT_WEBHOOK')

/** Webhook do RevenueCat: cada compra, renovação, cancelamento ou reembolso. */
// público na internet (o RevenueCat chama de fora); quem protege é a senha no cabeçalho
export const avisoDeCompra = onRequest({ secrets: [SENHA_DO_AVISO], invoker: 'public' }, async (req, res) => {
  if (req.method !== 'POST' || req.get('Authorization') !== `Bearer ${SENHA_DO_AVISO.value().trim()}`) {
    res.status(401).send('não autorizado')
    return
  }
  const evento = req.body?.event
  if (!evento?.id || !evento.type) {
    res.status(400).send('sem evento')
    return
  }
  const uid = evento.app_user_id
  // TEST: botão de teste do RevenueCat; sem uid do Firebase (comprou sem login): nada a gravar
  if (evento.type === 'TEST' || !uid || uid.startsWith('$RCAnonymousID')) {
    logger.info('aviso ignorado', { tipo: evento.type, uid })
    res.send('ok')
    return
  }
  await db.runTransaction(async (t) => {
    // o RevenueCat pode mandar o mesmo aviso de novo: cada um só conta uma vez
    const recebido = db.doc(`avisosDeCompra/${evento.id}`)
    const plano = db.doc(`planos/${uid}`)
    const [jaVeio, atual] = await Promise.all([t.get(recebido), t.get(plano)])
    if (jaVeio.exists) return
    t.set(plano, aplicarEvento(atual.data(), evento, Date.now()))
    t.set(recebido, { uid, tipo: evento.type, produto: evento.product_id ?? null, em: Date.now() })
  })
  res.send('ok')
})

/** Torneio novo com crédito: desconta 1. { ok: false } = não tinha crédito. */
export const usarCreditoDeTorneio = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com o Google.')
  return db.runTransaction(async (t) => {
    const ref = db.doc(`planos/${uid}`)
    const creditos = (await t.get(ref)).data()?.creditosTorneio ?? 0
    if (creditos <= 0) return { ok: false }
    t.update(ref, { creditosTorneio: creditos - 1 })
    t.set(db.doc(`contadores/${uid}`), { torneios: FieldValue.increment(1) }, { merge: true })
    return { ok: true, restantes: creditos - 1 }
  })
})

/**
 * Começar a pelada (contador duplo, PLANO.md, seção 33): confere as peladas grátis da turma e da conta (e do celular)
 * e o Premium de todos os organizadores da turma; se for grátis, conta 1 nos três. Só um organizador da turma começa.
 */
/**
 * Ponte do login do iPhone (PLANO.md, seção 36): lá o banco é o SDK nativo do Firestore, que tem o próprio login. O app
 * entra no Firebase do navegador como sempre e pede aqui um token para entrar no lado nativo com a MESMA conta. O
 * visitante (anônimo) leva a marca `anonimo`, porque pelo token as regras não veem mais o "anonymous" do login.
 */
export const tokenDoAparelho = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid) throw new HttpsError('unauthenticated', 'Sem login.')
  const anonimo = req.auth.token.firebase?.sign_in_provider === 'anonymous'
  return { token: await getAuth().createCustomToken(uid, anonimo ? { anonimo: true } : {}) }
})

export const comecarPeladaDaTurma = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com a sua conta.')
  const { turma, aparelho } = req.data ?? {}
  const idValido = (valor) => typeof valor === 'string' && valor.length > 0 && valor.length <= 100 && !valor.includes('/')
  if ((turma != null && !idValido(turma)) || (aparelho != null && !idValido(aparelho))) throw new HttpsError('invalid-argument', 'Pedido inválido.')
  return db.runTransaction(async (t) => {
    const refDaTurma = turma ? db.doc(`turmas/${turma}`) : null
    const refDoAparelho = aparelho ? db.doc(`aparelhos/${aparelho}`) : null
    const refDaConta = db.doc(`contadores/${uid}`)
    const [config, daTurma, daConta, doAparelho] = await Promise.all([
      t.get(db.doc('config/cobranca')), refDaTurma ? t.get(refDaTurma) : null, t.get(refDaConta), refDoAparelho ? t.get(refDoAparelho) : null,
    ])
    // turma antiga (ainda não migrada): conta só a conta, como antes
    const compartilhada = daTurma?.exists ? daTurma.data() : null
    if (compartilhada && !(compartilhada.organizadores ?? []).includes(uid)) throw new HttpsError('permission-denied', 'Só os organizadores da turma começam a pelada.')
    const organizadores = [...new Set([uid, ...(compartilhada?.organizadores ?? [])])].slice(0, 10)
    const planos = await Promise.all(organizadores.map((conta) => t.get(db.doc(`planos/${conta}`))))
    const decisao = decidirComeco({
      cobrancaAtiva: config.data()?.ativa === true,
      premiumAte: planos.map((plano) => plano.data()?.premiumAte ?? null),
      agora: Date.now(),
      daTurma: compartilhada ? (compartilhada.peladasGratis ?? 0) : null,
      daConta: Math.max(daConta.data()?.peladas ?? 0, doAparelho?.data()?.peladas ?? 0),
    })
    if (!decisao.ok) return { ok: false, motivo: decisao.motivo }
    if (decisao.contar) {
      t.set(refDaConta, { peladas: FieldValue.increment(1) }, { merge: true })
      if (refDoAparelho) t.set(refDoAparelho, { peladas: FieldValue.increment(1) }, { merge: true })
      if (compartilhada) t.update(refDaTurma, { peladasGratis: FieldValue.increment(1) })
    }
    return { ok: true }
  })
})

/** Pelada encerrada: grava na carta de quem jogou com conta. Só o servidor grava, e o id impede de somar duas vezes. */
export const registrarPeladaNaCarta = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com a sua conta.')
  const { data, turma } = req.data ?? {}
  const jogadores = jogadoresValidos(req.data?.jogadores)
  if (!Number.isInteger(data) || data <= 0 || !jogadores) throw new HttpsError('invalid-argument', 'Resumo da pelada inválido.')
  const idDaTurma = typeof turma === 'string' && turma && !turma.includes('/') ? turma : null
  // o nome: da turma compartilhada (seção 33); turma antiga, da conta de quem encerrou
  const nomeDaTurma = idDaTurma
    ? ((await db.doc(`turmas/${idDaTurma}`).get()).data()?.nome ?? (await db.doc(`usuarios/${uid}/turmas/${idDaTurma}`).get()).data()?.nome ?? 'Pelada')
    : 'Pelada'
  const lote = db.batch()
  for (const { conta, ...numeros } of jogadores) {
    lote.set(db.doc(`cartas/${conta}/peladas/${idDaPeladaNaCarta(uid, data)}`), {
      ...numeros, data, organizador: uid, turma: idDaTurma ?? `sem-turma-${uid}`, nomeDaTurma,
    })
  }
  await lote.commit()
  return { ok: true, jogadores: jogadores.length }
})

/**
 * Torneio na carta (PLANO.md, seção 22.2): o celular do organizador manda o resumo de quem jogou com conta a cada
 * jogo encerrado. Só o organizador daquele torneio manda; regravar o mesmo torneio só refaz os números dele (o id é o
 * código). Quem saiu do resumo (tirado do time) sai da carta.
 */
export const registrarTorneioNaCarta = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com a sua conta.')
  const { codigo, nome, data } = req.data ?? {}
  const jogadores = jogadoresDoTorneioValidos(req.data?.jogadores)
  if (!codigoValido(codigo) || typeof nome !== 'string' || !nome.trim() || nome.length > 60 || !Number.isInteger(data) || data <= 0 || !jogadores) {
    throw new HttpsError('invalid-argument', 'Resumo do torneio inválido.')
  }
  const torneio = await db.doc(`torneios/${codigo}`).get()
  if (torneio.data()?.nuvem?.organizador !== uid) throw new HttpsError('permission-denied', 'Só o organizador do torneio.')
  // quem já estava na carta por este torneio (para tirar quem saiu)
  const registro = db.doc(`torneios/${codigo}/privado/carta`)
  const antes = (await registro.get()).data()?.contas ?? []
  const agora = jogadores.map((jogador) => jogador.conta)
  const lote = db.batch()
  for (const { conta, ...numeros } of jogadores) {
    lote.set(db.doc(`cartas/${conta}/torneios/${codigo}`), { ...numeros, nome: nome.trim(), data, organizador: uid })
  }
  for (const conta of antes) if (!agora.includes(conta)) lote.delete(db.doc(`cartas/${conta}/torneios/${codigo}`))
  lote.set(registro, { contas: agora })
  await lote.commit()
  return { ok: true, jogadores: jogadores.length }
})

/**
 * Histórico de torneios (PLANO.md, seção 24): o celular do organizador manda o resumo do torneio encerrado e o servidor
 * grava uma cópia na conta de cada participante (organizador, quem jogou com conta e quem entrou no bolão). Mandar de
 * novo (resultado corrigido) regrava; quem saiu do torneio sai do histórico.
 */
export const registrarTorneioNoHistorico = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com a sua conta.')
  const codigo = req.data?.codigo
  const resumo = resumoDoHistoricoValido(req.data?.resumo)
  if (!codigoValido(codigo) || !resumo) throw new HttpsError('invalid-argument', 'Resumo do torneio inválido.')
  const torneio = await db.doc(`torneios/${codigo}`).get()
  if (torneio.data()?.nuvem?.organizador !== uid) throw new HttpsError('permission-denied', 'Só o organizador do torneio.')
  const bolao = await db.collection(`torneios/${codigo}/bolao`).select().get()
  const contas = quemRecebe(uid, torneio.data(), bolao.docs.map((participante) => participante.id))
  const registro = db.doc(`torneios/${codigo}/privado/historico`)
  const antes = (await registro.get()).data()?.contas ?? []
  const escrita = db.bulkWriter()
  for (const conta of contas) escrita.set(db.doc(`usuarios/${conta}/torneiosEncerrados/${codigo}`), { ...resumo, organizador: uid })
  for (const conta of antes) if (!contas.includes(conta)) escrita.delete(db.doc(`usuarios/${conta}/torneiosEncerrados/${codigo}`))
  escrita.set(registro, { contas })
  await escrita.close()
  return { ok: true, contas: contas.length }
})

/** Pelada apagada do histórico: os números saem da carta (só o organizador apaga o que ele mesmo registrou). */
export const retirarPeladaDaCarta = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com a sua conta.')
  const { data, contas } = req.data ?? {}
  const validas = Array.isArray(contas) && contas.length <= 100 && contas.every((conta) => typeof conta === 'string' && conta && !conta.includes('/'))
  if (!Number.isInteger(data) || !validas) throw new HttpsError('invalid-argument', 'Pedido inválido.')
  const lote = db.batch()
  for (const conta of contas) lote.delete(db.doc(`cartas/${conta}/peladas/${idDaPeladaNaCarta(uid, data)}`))
  await lote.commit()
  return { ok: true }
})

/**
 * Denúncia de foto ou apelido. Cada pessoa conta uma vez por conta; na terceira pessoa diferente, a foto e o apelido
 * saem do perfil (o dono vê o aviso e pode escolher outra) e as denúncias zeram para a foto nova.
 */
export const denunciarFoto = onCall(async (req) => {
  const uid = req.auth?.uid
  if (!uid || req.auth.token.firebase?.sign_in_provider === 'anonymous') throw new HttpsError('unauthenticated', 'Entre com a sua conta.')
  const denuncia = denunciaValida(req.data, uid)
  if (!denuncia) throw new HttpsError('invalid-argument', 'Denúncia inválida.')
  const { conta, motivo } = denuncia
  return db.runTransaction(async (transacao) => {
    const registro = db.doc(`denuncias/${idDaDenuncia(conta, uid)}`)
    const daConta = db.collection('denuncias').where('denunciado', '==', conta)
    const perfil = db.doc(`perfis/${conta}`)
    const [jaDenunciou, anteriores, existe] = await Promise.all([transacao.get(registro), transacao.get(daConta), transacao.get(perfil)])
    if (jaDenunciou.exists) return { ok: true, removida: false }
    if (!deveRemover(anteriores.size + 1)) {
      transacao.set(registro, { denunciado: conta, denunciante: uid, motivo, em: Date.now() })
      return { ok: true, removida: false }
    }
    // conta excluída: não recria o perfil, só limpa as denúncias
    if (existe.exists) transacao.set(perfil, { foto: FieldValue.delete(), apelido: FieldValue.delete(), fotoRemovida: true, atualizadaEm: Date.now() }, { merge: true })
    anteriores.docs.forEach((documento) => transacao.delete(documento.ref))
    logger.info('foto removida por denúncias', { conta, denuncias: anteriores.size + 1 })
    return { ok: true, removida: true }
  })
})

/**
 * Bolão (PLANO.md, seção 23): quando o 1º jogo do torneio começa (ou já chega um resultado), fecham os palpites do
 * torneio (campeão, artilheiro…). A marca fica em torneios/{codigo}/sistema/bolao, que só o servidor grava; as regras
 * olham para ela. Os palpites de cada jogo as próprias regras fecham (o jogo em andamento ou encerrado existe).
 */
async function fecharBolao(codigo) {
  const marca = db.doc(`torneios/${codigo}/sistema/bolao`)
  await marca.create({ fechadoEm: Date.now() }).catch((erro) => {
    if (erro?.code !== 6) throw erro // 6 = já existe: já estava fechado
  })
}
export const fecharBolaoNoInicio = onDocumentCreated('torneios/{codigo}/partidas/{jogo}', (evento) => fecharBolao(evento.params.codigo))
export const fecharBolaoNoResultado = onDocumentCreated('torneios/{codigo}/resultados/{jogo}', (evento) => fecharBolao(evento.params.codigo))

// ---- senha nova (PLANO.md, seção 30) ----
/** Senha de app do Zoho (contato@newkairos.com.br): só para o servidor mandar e-mails. Revogável no Zoho. */
const SENHA_DO_ZOHO = defineSecret('ZOHO_SMTP_SENHA')
const REMETENTE = 'contato@newkairos.com.br'

/**
 * "Esqueci a senha": gera o link de redefinição do Firebase e manda o e-mail com a cara do Dois ou Dez pelo Zoho.
 * Responde sempre { ok: true } (com ou sem conta), para ninguém descobrir quais e-mails têm conta. Limite: 3 pedidos
 * por e-mail e 10 por celular, por hora (o botão não vira máquina de mandar e-mail para os outros).
 */
export const pedirSenhaNova = onCall({ secrets: [SENHA_DO_ZOHO] }, async (req) => {
  const email = emailValido(req.data?.email)
  if (!email) throw new HttpsError('invalid-argument', 'E-mail inválido.')
  const aparelho = req.auth?.uid ?? req.rawRequest?.ip ?? 'sem-identificacao'
  const agora = Date.now()
  const permitido = await db.runTransaction(async (t) => {
    const porEmail = db.doc(`pedidosDeSenha/${chaveDoEmail(email)}`)
    const porAparelho = db.doc(`pedidosDeSenha/aparelho-${chaveDoEmail(aparelho)}`)
    const [doEmail, doAparelho] = await Promise.all([t.get(porEmail), t.get(porAparelho)])
    const pedidoDoEmail = registrarPedido(doEmail.data()?.pedidos, agora, PEDIDOS_POR_HORA.email)
    const pedidoDoAparelho = registrarPedido(doAparelho.data()?.pedidos, agora, PEDIDOS_POR_HORA.aparelho)
    if (!pedidoDoEmail.pode || !pedidoDoAparelho.pode) return false
    t.set(porEmail, { pedidos: pedidoDoEmail.pedidos })
    t.set(porAparelho, { pedidos: pedidoDoAparelho.pedidos })
    return true
  })
  if (!permitido) {
    logger.warn('pedido de senha nova barrado pelo limite')
    return { ok: true }
  }
  let link
  try {
    link = await getAuth().generatePasswordResetLink(email)
  } catch (erro) {
    // sem conta com esse e-mail: a resposta é a mesma (não conta quem tem conta)
    if (erro?.code === 'auth/user-not-found' || erro?.code === 'auth/email-not-found') return { ok: true }
    // conta sem e-mail no cadastro (entrou com o Google a partir do anônimo): não tem senha para trocar; responde igual
    if (String(erro?.message ?? '').includes('Unable to create the email action link')) {
      logger.warn('pedido de senha nova para conta sem e-mail no cadastro (Google)')
      return { ok: true }
    }
    // o próprio Firebase limita os links por e-mail (muitos pedidos seguidos): responde igual, sem mandar outro
    if (String(erro?.message ?? '').includes('RESET_PASSWORD_EXCEED_LIMIT') || JSON.stringify(erro?.cause ?? '').includes('RESET_PASSWORD_EXCEED_LIMIT')) {
      logger.warn('pedido de senha nova barrado pelo limite do Firebase')
      return { ok: true }
    }
    throw erro
  }
  // a página do link em português
  link = /[?&]lang=/.test(link) ? link.replace(/([?&]lang=)[^&]*/, '$1pt-BR') : `${link}&lang=pt-BR`
  const mensagem = montarEmail(email, link)
  // a senha colada no terminal pode vir com os marcadores invisíveis de "colar" (ESC[200~ … ESC[201~) e espaços: tira tudo isso
  const senha = SENHA_DO_ZOHO.value().replace(/\x1b\[20[01]~/g, '').replace(/[^\x21-\x7e]/g, '')
  // smtp.zoho.com: é o que o Firebase usa com a mesma senha e funciona (o smtppro.zoho.com recusou)
  const correio = nodemailer.createTransport({ host: 'smtp.zoho.com', port: 465, secure: true, auth: { user: REMETENTE, pass: senha } })
  await correio.sendMail({
    from: `"Dois ou Dez" <${REMETENTE}>`, to: email, subject: mensagem.assunto, html: mensagem.html, text: mensagem.texto,
    attachments: [{ filename: 'dois-ou-dez.png', path: new URL('./logo-email.png', import.meta.url).pathname, cid: 'logo@doisoudez' }],
  })
  return { ok: true }
})
