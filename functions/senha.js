// E-mail de senha nova (PLANO.md, seção 30): o Firebase não deixa mudar o modelo do e-mail dele, então o servidor gera
// o link de redefinição e manda o e-mail com a cara do Dois ou Dez, pelo Zoho (contato@newkairos.com.br).
// Aqui fica só o que dá para testar sem rede: validar o e-mail, limitar os pedidos e montar a mensagem.

import { createHash } from 'node:crypto'

/** Até quantos pedidos de senha nova por e-mail (e por celular) numa hora: barra quem usa o botão para mandar spam. */
export const PEDIDOS_POR_HORA = { email: 3, aparelho: 10 }
const HORA = 60 * 60 * 1000

/** O e-mail limpo (minúsculo, sem espaços), ou null se não parece um e-mail. */
export function emailValido(email) {
  if (typeof email !== 'string') return null
  const limpo = email.trim().toLowerCase()
  return limpo.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(limpo) ? limpo : null
}

/** Nome do documento do limite: o e-mail embaralhado (o e-mail não fica guardado no banco). */
export const chaveDoEmail = (email) => createHash('sha256').update(email).digest('hex')

/** Os pedidos da última hora (mais o de agora) e se ainda pode pedir. */
export function registrarPedido(anteriores, agora, limite) {
  const recentes = (Array.isArray(anteriores) ? anteriores : []).filter((em) => typeof em === 'number' && agora - em < HORA)
  if (recentes.length >= limite) return { pode: false, pedidos: recentes }
  return { pode: true, pedidos: [...recentes, agora] }
}

const escapar = (texto) => String(texto).replace(/[&<>"']/g, (letra) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[letra])

/**
 * O e-mail pronto: assunto, HTML (o modelo de loja/email-redefinir-senha.html) e o texto simples. A logo vai embutida no
 * e-mail (anexo cid:logo@doisoudez): imagem da internet o Gmail esconde no spam e em quem bloqueia imagens.
 */
export function montarEmail(email, link) {
  const emailSeguro = escapar(email)
  const linkSeguro = escapar(link)
  return {
    assunto: 'Sua senha nova no Dois ou Dez',
    html: `<div style="margin:0;padding:24px 12px;background:#e9eef3;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #d5dde6;">
    <tr>
      <td style="background:#10223a;padding:20px 24px;border-bottom:4px solid #ffd23f;">
        <table role="presentation" cellpadding="0" cellspacing="0"><tr>
          <td style="padding-right:12px;"><img src="cid:logo@doisoudez" width="48" height="48" alt="Dois ou Dez" style="display:block;border-radius:10px;"></td>
          <td style="color:#ffd23f;font-size:22px;font-weight:bold;letter-spacing:1px;text-transform:uppercase;">Dois ou Dez</td>
        </tr></table>
      </td>
    </tr>
    <tr>
      <td style="padding:28px 24px 8px;color:#10223a;">
        <p style="margin:0 0 12px;font-size:20px;font-weight:bold;">Crie sua senha nova</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.5;">Recebemos um pedido para criar uma senha nova para a conta <b>${emailSeguro}</b> no Dois ou Dez.</p>
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr>
          <td style="background:#ffd23f;border-radius:8px;border:2px solid #10223a;">
            <a href="${linkSeguro}" style="display:inline-block;padding:14px 24px;color:#10223a;font-size:16px;font-weight:bold;text-decoration:none;text-transform:uppercase;">Criar senha nova</a>
          </td>
        </tr></table>
        <p style="margin:0 0 12px;font-size:14px;line-height:1.5;">Depois, é só voltar ao app e entrar com o seu e-mail e a senha nova. Seu histórico, sua carta e suas turmas continuam iguais.</p>
        <p style="margin:0 0 20px;font-size:14px;line-height:1.5;color:#5a6672;">Não pediu isso? Pode ignorar este e-mail: sua senha continua a mesma.</p>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;background:#f4f6f8;color:#5a6672;font-size:12px;line-height:1.5;">
        Dúvidas? É só responder este e-mail.<br>Dois ou Dez · a pelada do começo ao fim
      </td>
    </tr>
  </table>
</div>`,
    texto: `Crie sua senha nova no Dois ou Dez\n\nRecebemos um pedido para criar uma senha nova para a conta ${email} no Dois ou Dez.\n\nCrie a senha nova neste link: ${link}\n\nDepois, é só voltar ao app e entrar com o seu e-mail e a senha nova. Seu histórico, sua carta e suas turmas continuam iguais.\n\nNão pediu isso? Pode ignorar este e-mail: sua senha continua a mesma.\n\nDois ou Dez`,
  }
}
