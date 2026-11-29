import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chaveDoEmail, emailValido, montarEmail, PEDIDOS_POR_HORA, registrarPedido } from '../senha.js'

test('e-mail: limpa e barra o que não é e-mail', () => {
  assert.equal(emailValido('  Fulano@Exemplo.COM '), 'fulano@exemplo.com')
  assert.equal(emailValido('sem-arroba'), null)
  assert.equal(emailValido('a@b'), null)
  assert.equal(emailValido(42), null)
  assert.equal(emailValido(`${'a'.repeat(250)}@b.com`), null)
})

test('limite: até 3 por hora por e-mail; os de mais de uma hora não contam', () => {
  const agora = 10 * 60 * 60 * 1000
  let pedidos = []
  for (let vez = 0; vez < PEDIDOS_POR_HORA.email; vez++) {
    const resultado = registrarPedido(pedidos, agora + vez, PEDIDOS_POR_HORA.email)
    assert.equal(resultado.pode, true)
    pedidos = resultado.pedidos
  }
  assert.equal(registrarPedido(pedidos, agora + 10, PEDIDOS_POR_HORA.email).pode, false)
  // uma hora depois, os antigos saem e pode de novo
  assert.equal(registrarPedido(pedidos, agora + 60 * 60 * 1000 + 5, PEDIDOS_POR_HORA.email).pode, true)
  assert.equal(registrarPedido('lixo', agora, 3).pode, true)
})

test('o e-mail não vai para o banco: o documento do limite é o e-mail embaralhado', () => {
  const chave = chaveDoEmail('fulano@exemplo.com')
  assert.match(chave, /^[0-9a-f]{64}$/)
  assert.ok(!chave.includes('fulano'))
})

test('mensagem: com o link e o e-mail, e sem deixar HTML entrar pelo e-mail', () => {
  const email = montarEmail('fulano@exemplo.com', 'https://dois-ou-dez.firebaseapp.com/__/auth/action?mode=resetPassword&oobCode=X')
  assert.equal(email.assunto, 'Sua senha nova no Dois ou Dez')
  assert.ok(email.html.includes('mode=resetPassword&amp;oobCode=X'))
  assert.ok(email.html.includes('fulano@exemplo.com'))
  assert.ok(email.texto.includes('oobCode=X'))
  assert.ok(!email.html.includes('%LINK%') && !email.html.includes('%EMAIL%'))
  assert.ok(email.html.includes('src="cid:logo@doisoudez"')) // a logo vai embutida, não da internet
  assert.ok(montarEmail('<b>x</b>@y.com', 'https://l').html.includes('&lt;b&gt;x&lt;/b&gt;@y.com'))
})
