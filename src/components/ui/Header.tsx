'use client';

import { useModal } from '@/app/contexts/ModalContext';

const whatsapp = 'https://wa.me/5584999919624?text=Ol%C3%A1!%20Quero%20falar%20com%20a%20Natal%20Smartphones.';

export default function Header() {
  const { setOpenModal } = useModal();

  return (
    <header className="site-header">
      <a className="wordmark" href="#inicio" aria-label="Natal Smartphones, início">
        <span>NATAL</span><small>SMARTPHONES</small>
      </a>
      <nav className="desktop-nav" aria-label="Navegação principal">
        <a href="#vitrine">Vitrine</a><a href="#marcas">Marcas</a><a href="#contato">Atendimento</a>
      </nav>
      <div className="header-actions">
        <button className="search-trigger" onClick={() => setOpenModal(true)}>Buscar</button>
        <a className="header-contact" href={whatsapp} target="_blank" rel="noreferrer">WhatsApp <span aria-hidden="true">↗</span></a>
      </div>
    </header>
  );
}
