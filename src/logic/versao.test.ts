import { describe, expect, it } from 'vitest'
import { abaixoDaMinima, compararVersoes } from './versao'

describe('compararVersoes', () => {
  it('compara número a número, não como texto', () => {
    expect(compararVersoes('1.0.9', '1.0.10')).toBeLessThan(0)
    expect(compararVersoes('1.0.28', '1.0.28')).toBe(0)
    expect(compararVersoes('1.1', '1.0.99')).toBeGreaterThan(0)
    expect(compararVersoes('1.0', '1.0.0')).toBe(0)
  })
})

describe('abaixoDaMinima', () => {
  it('só trava quem está abaixo da mínima', () => {
    expect(abaixoDaMinima('1.0.27', '1.0.28')).toBe(true)
    expect(abaixoDaMinima('1.0.28', '1.0.28')).toBe(false)
    expect(abaixoDaMinima('1.0.29', '1.0.28')).toBe(false)
  })
  it('sem mínima, mínima estranha ou versão desconhecida: não trava ninguém', () => {
    expect(abaixoDaMinima('1.0.27', null)).toBe(false)
    expect(abaixoDaMinima('1.0.27', 'agora')).toBe(false)
    expect(abaixoDaMinima(null, '1.0.28')).toBe(false)
  })
})
