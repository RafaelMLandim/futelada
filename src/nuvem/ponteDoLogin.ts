// Ponte do login do iPhone (PLANO.md, seção 36). O banco lá é o SDK nativo do Firestore, que tem o próprio login,
// separado do login do Firebase do navegador (onde o app entra, com Google, Apple, e-mail ou como visitante). A ponte
// pede ao servidor um token da MESMA conta e entra com ele no lado nativo; assim as regras veem o mesmo uid dos dois
// lados. Refaz quando a conta muda (entrou, saiu, o visitante virou conta).

import { FirebaseAuthentication } from '@capacitor-firebase/authentication'
import { onIdTokenChanged, type Auth, type User } from 'firebase/auth'

/** Qual conta o lado nativo tem agora (uid e se é visitante): sem isso, cada abertura do app pediria token. */
const CHAVE = 'banco:contaNoNativo'
/** Esperar o servidor no máximo isto na primeira vez; sem resposta, o app segue com o banco da web. */
const ESPERA_MAXIMA = 12_000

const contaDe = (usuario: User) => `${usuario.uid}:${usuario.isAnonymous ? 'visitante' : 'conta'}`
const lerChave = () => { try { return localStorage.getItem(CHAVE) } catch { return null } }
const gravarChave = (valor: string) => { try { localStorage.setItem(CHAVE, valor) } catch { /* sem armazenamento: pede de novo na próxima */ } }

export type Ponte = {
  /** Se o banco nativo pode ser usado nesta abertura do app (false: a ponte não deu certo, fica a web). */
  ligada: Promise<boolean>
  /** Espera a ponte terminar de acompanhar a última troca de conta (antes de cada uso do banco). */
  emDia: () => Promise<void>
}

export function criarPonteDoLogin(auth: Auth, logado: Promise<unknown>, pedirToken: () => Promise<string>): Ponte {
  let fila: Promise<void> = Promise.resolve()
  /** Deixa o lado nativo com a mesma conta do navegador. */
  const alinhar = (usuario: User) => {
    fila = fila.catch(() => undefined).then(async () => {
      const desejada = contaDe(usuario)
      const { user: noNativo } = await FirebaseAuthentication.getCurrentUser()
      if (noNativo?.uid === usuario.uid && lerChave() === desejada) return
      const token = await pedirToken()
      await FirebaseAuthentication.signInWithCustomToken({ token, skipNativeAuth: false })
      gravarChave(desejada)
    })
    return fila
  }
  const ligada = (async () => {
    await logado
    const usuario = auth.currentUser
    if (!usuario) return false
    const deuCerto = await Promise.race([
      alinhar(usuario).then(() => true, (erro) => { console.error('Ponte do login: fica o banco da web', erro); return false }),
      new Promise<boolean>((resolver) => setTimeout(() => resolver(false), ESPERA_MAXIMA)),
    ])
    if (deuCerto) {
      // daqui em diante, acompanha as trocas de conta (o onIdTokenChanged também avisa a renovação do token a cada
      // hora: aí a conta é a mesma e não pede nada)
      onIdTokenChanged(auth, (atual) => { if (atual) void alinhar(atual).catch((erro) => console.error('Ponte do login', erro)) })
    }
    return deuCerto
  })()
  return { ligada, emDia: () => fila.catch(() => undefined) }
}
