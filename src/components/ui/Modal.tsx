interface ModalProps { children: React.ReactNode; isOpen: boolean; }

export default function Modal({ children, isOpen }: ModalProps) {
  if (!isOpen) return null;
  return <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Buscar produtos"><div className="modal-panel">{children}</div></div>;
}
