const whatsapp = 'https://wa.me/5584999919624?text=Ol%C3%A1!%20Quero%20falar%20com%20a%20equipe%20da%20Natal%20Smartphones.';

export default function ContactUsSection() {
  const brands = ['IPHONE', 'APPLE WATCH', 'AIRPODS', 'MACBOOK', 'IPAD', 'SAMSUNG', 'XIAOMI'];
  return <><section className="brands" id="marcas"><p className="eyebrow"><i /> UM SÓ LUGAR</p><h2>O QUE VOCÊ<br /><em>PROCURA?</em></h2><div className="brand-list">{brands.map((brand) => <span key={brand}>{brand}</span>)}</div></section><section className="contact-cta" id="contato"><div><p className="eyebrow"><i /> ATENDIMENTO DIRETO</p><h2>PRONTO PARA A SUA<br /><em>PRÓXIMA ESCOLHA?</em></h2></div><a className="button button-dark" href={whatsapp} target="_blank" rel="noreferrer">Fale com a nossa equipe <span aria-hidden="true">↗</span></a></section></>;
}
