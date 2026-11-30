// Versões do app ("1.0.28"): para o aviso de atualização e a versão mínima (PLANO.md, seção 31).

/** Compara duas versões número a número: negativo = a mais velha, 0 = iguais, positivo = a mais nova. */
export function compararVersoes(uma: string, outra: string): number {
  const partes = (versao: string) => versao.trim().split('.').map((parte) => Number.parseInt(parte, 10) || 0)
  const [primeira, segunda] = [partes(uma), partes(outra)]
  for (let posicao = 0; posicao < Math.max(primeira.length, segunda.length); posicao++) {
    const diferenca = (primeira[posicao] ?? 0) - (segunda[posicao] ?? 0)
    if (diferenca !== 0) return diferenca
  }
  return 0
}

/** A versão instalada é mais velha que a mínima (sem mínima, ou versão que não deu para ler: não trava ninguém). */
export const abaixoDaMinima = (instalada: string | null, minima: string | null) =>
  !!instalada && !!minima && /^\d+(\.\d+)*$/.test(minima.trim()) && compararVersoes(instalada, minima) < 0
