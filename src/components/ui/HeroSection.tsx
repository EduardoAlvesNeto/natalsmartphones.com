const whatsapp = 'https://wa.me/5584999919624?text=Ol%C3%A1!%20Quero%20conhecer%20a%20vitrine%20da%20Natal%20Smartphones.';

export default function HeroSection() {
  return (
    <section className="hero" id="inicio">
      <div className="hero-copy">
        <p className="eyebrow"><i /> UMA NOVA FASE</p>
        <h1>TECNOLOGIA QUE <em>CONHECE</em> O SEU FUTURO.</h1>
        <p className="hero-description">Há 14 anos conectando você às melhores escolhas em tecnologia, com confiança e atendimento de verdade.</p>
        <div className="hero-actions">
          <a className="button button-primary" href="#vitrine">Ver vitrine <span aria-hidden="true">↓</span></a>
          <a className="button button-secondary" href={whatsapp} target="_blank" rel="noreferrer">Consultar agora <span aria-hidden="true">↗</span></a>
        </div>
      </div>
      <div className="hero-visual">
        <div className="hero-orbit orbit-one" /><div className="hero-orbit orbit-two" />
        <div className="hero-badge"><strong>14</strong><span>ANOS<br />COM VOCÊ</span></div>
        <img src="/hero.webp" alt="Smartphone premium em destaque" />
        <p className="vertical-copy">CONECTANDO VOCÊ AO FUTURO</p>
      </div>
    </section>
  );
}
