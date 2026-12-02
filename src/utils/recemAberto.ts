import { useEffect, useState } from 'react'

/**
 * A página acabou de abrir (nos primeiros `milissegundos`)? O link da pelada sai para o grupo antes de a pelada
 * chegar ao servidor (com sinal fraco ela leva alguns segundos): nesse tempo a página mostra "Abrindo…", e não
 * "não achamos", e aparece sozinha quando a pelada chega.
 */
export function useRecemAberto(milissegundos = 15000): boolean {
  const [recemAberto, setRecemAberto] = useState(true)
  useEffect(() => {
    const espera = window.setTimeout(() => setRecemAberto(false), milissegundos)
    return () => clearTimeout(espera)
  }, [milissegundos])
  return recemAberto
}
