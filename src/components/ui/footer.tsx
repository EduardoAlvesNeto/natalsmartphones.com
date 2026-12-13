const whatsapp = 'https://wa.me/5584999919624?text=Ol%C3%A1!%20Quero%20falar%20com%20a%20Natal%20Smartphones.';

export default function Footer() {
  return <footer className="footer"><a className="wordmark" href="#inicio"><span>NATAL</span><small>SMARTPHONES</small></a><p>TECNOLOGIA, CONFIANÇA E QUALIDADE.</p><div><a href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a><a href="https://www.instagram.com/natal_smartphones/" target="_blank" rel="noreferrer">Instagram</a></div></footer>;
}
