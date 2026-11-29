// Um link só por pelada (PLANO.md, seção 28.2): a lista, o jogo ao vivo e o pagamento usam o mesmo código,
// e o link ?pelada=CÓDIGO abre a tela com as abas de cada parte que existir.

import type { AppState } from '../types/app'
import { enderecoDoSite } from '../utils/nativo'

/** Endereço do link da pelada (lista, ao vivo e pagar). */
export const linkDaPelada = (codigo: string) => `${enderecoDoSite()}/?pelada=${codigo}`

/** O código que esta pelada já usa na nuvem (o do ao vivo, da lista ou da cobrança); null = nenhum ainda. */
export const codigoDaPelada = (app: Pick<AppState, 'compartilhada' | 'estado'>): string | null =>
  app.compartilhada ?? app.estado.listaDaPelada ?? app.estado.cobranca ?? null
