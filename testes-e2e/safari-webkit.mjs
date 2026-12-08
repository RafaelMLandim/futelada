// Safari (motor WebKit do Playwright), no tamanho de um iPhone.
// SIMULAR=1 segura o corpo das respostas do Firestore que passam por fetch(),
// como o WebKit faz desde o Safari/iOS 26.4 (firebase-js-sdk #9789, bug 322545):
// o long polling sozinho continua no fetch, e criar o link passa de 8 s.
// Sem fetch streams o SDK usa XHR, e o atraso não pega a gravação.

import { webkit, devices } from 'playwright'

const base = process.env.BASE_URL ?? 'http://127.0.0.1:5173'
const email = process.env.EMAIL
const senha = process.env.SENHA
const simular = process.env.SIMULAR === '1'
if (!email || !senha) {
  console.error('Defina EMAIL e SENHA')
  process.exit(1)
}

const iphone = devices['iPhone 13']
const browser = await webkit.launch()
const page = await browser.newPage({ ...iphone })
const falhas = []
page.on('pageerror', (erro) => falhas.push(String(erro)))
page.on('console', (msg) => { if (msg.type() === 'error') falhas.push(msg.text()) })

await page.addInitScript(() => {
  // O WebKit tem navigator.share; a folha do sistema não fecha sozinha no teste.
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
})
if (simular) {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window)
    window.fetch = async (entrada, init) => {
      const url = typeof entrada === 'string' ? entrada : entrada instanceof Request ? entrada.url : String(entrada)
      const resposta = await original(entrada, init)
      if (!url.includes('firestore.googleapis.com')) return resposta
      const corpo = await resposta.arrayBuffer()
      await new Promise((resolver) => setTimeout(resolver, 20000))
      return new Response(corpo, { status: resposta.status, statusText: resposta.statusText, headers: resposta.headers })
    }
  })
}

const t0 = Date.now()
const marca = (nome) => console.log(`${nome} +${((Date.now() - t0) / 1000).toFixed(1)}s`)

await page.goto(base)
await page.getByRole('button', { name: 'Entrar com e-mail' }).click()
await page.getByRole('textbox', { name: 'E-mail' }).fill(email)
await page.getByRole('textbox', { name: 'Senha' }).fill(senha)
await page.getByRole('button', { name: 'Entrar', exact: true }).click()
await page.getByRole('button', { name: /Pelada do dia/ }).waitFor({ timeout: 20000 })
marca('login')

await page.getByRole('button', { name: /Pelada do dia/ }).click()
const turmaPronta = page.getByText(/Organizar uma pelada|Peladas que organizo|Nova pelada/)
try {
  await turmaPronta.first().waitFor({ timeout: 10000 })
} catch {
  const texto = await page.locator('body').innerText()
  console.log('PAROU EM:\n', texto.slice(0, 500))
  await browser.close()
  process.exit(2)
}
marca('turma na tela')

if (await page.getByRole('button', { name: 'Organizar uma pelada' }).count()) {
  await page.getByRole('button', { name: 'Organizar uma pelada' }).click()
  await page.getByRole('textbox', { name: 'Hora da pelada' }).fill('20:00')
  await page.getByRole('button', { name: 'Criar e começar' }).click()
} else {
  await page.getByRole('button', { name: /Opções de / }).first().click()
  const comecar = page.getByRole('button', { name: 'Começar', exact: true })
  const jogarHoje = page.getByRole('button', { name: 'Jogar hoje', exact: true })
  if (await comecar.count()) await comecar.click()
  else await jogarHoje.click()
}
await page.getByRole('button', { name: 'Montar lista' }).click({ timeout: 15000 })
marca('lista')

const tLink = Date.now()
await page.getByRole('button', { name: 'Link de presença' }).click()
const aviso = page.getByText(/Link copiado|Não deu para criar o link/)
try {
  await aviso.waitFor({ timeout: 15000 })
} catch (erro) {
  console.log('TELA:\n', (await page.locator('body').innerText()).slice(0, 800))
  throw erro
}
const mensagem = (await aviso.innerText()).trim()
const segundos = ((Date.now() - tLink) / 1000).toFixed(1)
marca(`link da pelada (${segundos}s): ${mensagem}`)

await page.getByRole('button', { name: 'Voltar ao início' }).click()
const torneioExistente = page.getByRole('button', { name: /COPA TESTE APPLE|Novo torneio/ })
await torneioExistente.first().waitFor()
if (await page.getByRole('button', { name: /Novo torneio/ }).count()) {
  await page.getByRole('button', { name: /Novo torneio/ }).click()
  await page.getByRole('textbox', { name: 'Nome do torneio' }).fill('COPA WEBKIT')
  await page.getByRole('button', { name: 'Cadastrar times' }).click()
} else {
  await page.getByRole('button', { name: /COPA TESTE APPLE/ }).click()
}
const tTorneio = Date.now()
await page.getByRole('button', { name: /Link para os capitães|Mandar o link de novo/ }).click()
const avisoTorneio = page.getByText(/Link copiado|Não deu para criar o link/)
await avisoTorneio.waitFor({ timeout: 15000 })
const mensagemTorneio = (await avisoTorneio.innerText()).trim()
const segundosTorneio = ((Date.now() - tTorneio) / 1000).toFixed(1)
marca(`link do torneio (${segundosTorneio}s): ${mensagemTorneio}`)

const rede = await page.evaluate(() => {
  const itens = performance.getEntriesByType('resource').filter((item) => item.name.includes('firestore.googleapis.com'))
  const porTipo = {}
  for (const item of itens) porTipo[item.initiatorType] = (porTipo[item.initiatorType] ?? 0) + 1
  return { total: itens.length, porTipo }
})
console.log('firestore', JSON.stringify(rede))
if (falhas.length) console.log('erros', falhas.slice(0, 5))

await browser.close()
if (!mensagem.includes('Link copiado') || !mensagemTorneio.includes('Link copiado')) process.exit(3)
if (Number(segundos) > 8 || Number(segundosTorneio) > 8) process.exit(4)
