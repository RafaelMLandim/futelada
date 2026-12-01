import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aplicarEvento, decidirComeco, DIA, DOZE_MESES, PELADAS_GRATIS } from '../plano.js'

const agora = Date.UTC(2026, 9, 9)
const ev = (type, product_id, extra = {}) => ({ id: 'e', type, product_id, ...extra })

test('assinatura: compra liga o Premium que renova; cancelar mantém até o fim, sem renovar', () => {
  const ate = agora + 30 * DIA
  let p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'pelada_premium:mensal', { expiration_at_ms: ate }), agora)
  assert.equal(p.premiumAte, ate)
  assert.equal(p.assinatura, true)
  p = aplicarEvento(p, ev('CANCELLATION', 'pelada_premium:mensal', { expiration_at_ms: ate, cancel_reason: 'UNSUBSCRIBE' }), agora)
  assert.equal(p.premiumAte, ate)
  assert.equal(p.assinatura, false)
  p = aplicarEvento(p, ev('EXPIRATION', 'pelada_premium:mensal', { expiration_at_ms: ate }), ate + 1)
  assert.equal(p.assinatura, false)
  assert.ok(p.premiumAte <= ate)
})

test('renovação estende a data', () => {
  let p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'pelada_premium:anual', { expiration_at_ms: agora + 365 * DIA }), agora)
  p = aplicarEvento(p, ev('RENEWAL', 'pelada_premium:anual', { expiration_at_ms: agora + 730 * DIA }), agora + 365 * DIA)
  assert.equal(p.premiumAte, agora + 730 * DIA)
})

test('12 meses no Pix: soma 12 meses e não renova; comprar de novo soma no fim; reembolso tira', () => {
  let p = aplicarEvento(undefined, ev('NON_RENEWING_PURCHASE', 'premium_12_meses', { purchased_at_ms: agora }), agora)
  assert.equal(p.premiumAte, agora + DOZE_MESES)
  assert.equal(p.assinatura, false)
  p = aplicarEvento(p, ev('NON_RENEWING_PURCHASE', 'premium_12_meses', { purchased_at_ms: agora + DIA }), agora + DIA)
  assert.equal(p.premiumAte, agora + 2 * DOZE_MESES)
  p = aplicarEvento(p, ev('CANCELLATION', 'premium_12_meses', { cancel_reason: 'CUSTOMER_SUPPORT' }), agora + 2 * DIA)
  assert.equal(p.premiumAte, agora + DOZE_MESES)
})

test('12 meses por cima da assinatura: vale a data maior e não mostra "renova sozinho"', () => {
  let p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'pelada_premium:mensal', { expiration_at_ms: agora + 30 * DIA }), agora)
  p = aplicarEvento(p, ev('NON_RENEWING_PURCHASE', 'premium_12_meses', { purchased_at_ms: agora }), agora)
  assert.equal(p.premiumAte, agora + DOZE_MESES)
  assert.equal(p.assinatura, false)
})

test('torneio avulso: cada compra é 1 crédito; reembolso tira 1 (sem ficar negativo)', () => {
  let p = aplicarEvento(undefined, ev('NON_RENEWING_PURCHASE', 'torneio_avulso'), agora)
  p = aplicarEvento(p, ev('NON_RENEWING_PURCHASE', 'torneio_avulso'), agora)
  assert.equal(p.creditosTorneio, 2)
  p = aplicarEvento({ ...p, creditosTorneio: 0 }, ev('CANCELLATION', 'torneio_avulso', { cancel_reason: 'CUSTOMER_SUPPORT' }), agora)
  assert.equal(p.creditosTorneio, 0)
  assert.equal(p.premiumAte, null)
})

test('Ultimate: libera o Premium até a data dele, renova sozinho e guarda até quando vale', () => {
  const ate = agora + 30 * DIA
  let p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'ultimate:mensal', { expiration_at_ms: ate }), agora)
  assert.equal(p.ultimateAte, ate)
  assert.equal(p.premiumAte, ate)
  assert.equal(p.assinatura, true)
  p = aplicarEvento(p, ev('CANCELLATION', 'ultimate:mensal', { expiration_at_ms: ate, cancel_reason: 'UNSUBSCRIBE' }), agora)
  assert.equal(p.ultimateAte, ate)
  assert.equal(p.assinatura, false)
})

test('do Pro para o Ultimate: o Pro deixa de renovar e o Ultimate passa a valer', () => {
  let p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'pelada_premium:mensal', { expiration_at_ms: agora + 30 * DIA }), agora)
  p = aplicarEvento(p, ev('PRODUCT_CHANGE', 'pelada_premium:mensal', { new_product_id: 'ultimate:mensal', expiration_at_ms: agora + 10 * DIA }), agora + 20 * DIA)
  assert.equal(p.renova, false)
  p = aplicarEvento(p, ev('INITIAL_PURCHASE', 'ultimate:mensal', { expiration_at_ms: agora + 50 * DIA }), agora + 20 * DIA)
  assert.equal(p.ultimateAte, agora + 50 * DIA)
  assert.equal(p.premiumAte, agora + 50 * DIA)
  assert.equal(p.assinatura, true)
})

test('App Store: "pelada_premium.mensal" e "ultimate.mensal" valem como os da Play', () => {
  const ate = agora + 30 * DIA
  let p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'pelada_premium.mensal', { expiration_at_ms: ate }), agora)
  assert.equal(p.premiumAte, ate)
  assert.equal(p.assinatura, true)
  p = aplicarEvento(undefined, ev('INITIAL_PURCHASE', 'ultimate.mensal', { expiration_at_ms: ate }), agora)
  assert.equal(p.ultimateAte, ate)
})

test('começar a pelada (contador duplo): cobrança desligada ou Premium de um organizador liberam sem contar', () => {
  const base = { cobrancaAtiva: true, premiumAte: [null], agora, daTurma: 3, daConta: 3 }
  assert.deepEqual(decidirComeco({ ...base, cobrancaAtiva: false, daTurma: 99, daConta: 99 }), { ok: true, contar: false })
  // o irmão (co-organizador) paga: a turma toda está liberada, mesmo com as grátis usadas
  assert.deepEqual(decidirComeco({ ...base, premiumAte: [null, agora + DIA], daTurma: 99, daConta: 99 }), { ok: true, contar: false })
  // Premium vencido não vale
  assert.deepEqual(decidirComeco({ ...base, premiumAte: [agora - 1] }), { ok: true, contar: true })
})

test('começar a pelada (contador duplo): trocar de organizador ou criar turma nova não dão peladas grátis', () => {
  const base = { cobrancaAtiva: true, premiumAte: [null], agora }
  // a turma já usou as 10: outro organizador, com as dele sobrando, não consegue
  assert.deepEqual(decidirComeco({ ...base, daTurma: PELADAS_GRATIS, daConta: 0 }), { ok: false, motivo: 'turma' })
  // turma nova (zerada), mas a conta já usou as 10
  assert.deepEqual(decidirComeco({ ...base, daTurma: 0, daConta: PELADAS_GRATIS }), { ok: false, motivo: 'conta' })
  // pelada sem turma: só a conta
  assert.deepEqual(decidirComeco({ ...base, daTurma: null, daConta: PELADAS_GRATIS - 1 }), { ok: true, contar: true })
  assert.deepEqual(decidirComeco({ ...base, daTurma: PELADAS_GRATIS - 1, daConta: PELADAS_GRATIS - 1 }), { ok: true, contar: true })
})
