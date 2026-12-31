import { desbloquearConta, useBloqueadas } from '../store/bloqueios'

/** Quem esta conta bloqueou, com o botão para desbloquear (menu da foto; PLANO.md, seção 37). */
export function JogadoresBloqueados({ onFechar }: { onFechar: () => void }) {
  const bloqueadas = useBloqueadas()
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Jogadores bloqueados" onClick={onFechar}>
      <section className="panel" onClick={(ev) => ev.stopPropagation()} style={{ width: '100%', maxWidth: 360, maxHeight: 'calc(var(--altura-tela) * .92)', overflowY: 'auto', color: 'var(--navy)' }}>
        <div className="ph">Jogadores bloqueados</div>
        {bloqueadas.length === 0 && <div className="pb mut">Você não bloqueou ninguém.</div>}
        {bloqueadas.map((item) => (
          <div key={item.id} className="tr">
            <span className="nome" style={{ flex: 1 }}>{item.nome}</span>
            <button className="btn w sm" style={{ width: 'auto', flex: 'none' }} aria-label={`Desbloquear ${item.nome}`} onClick={() => desbloquearConta(item.id)}>Desbloquear</button>
          </div>
        ))}
        <div className="pb"><button className="btn sm" style={{ width: '100%' }} onClick={onFechar}>Fechar</button></div>
      </section>
    </div>
  )
}
