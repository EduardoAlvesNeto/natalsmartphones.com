import Header from '@/components/ui/Header';
import HeroSection from '@/components/ui/HeroSection';
import ContactUsSection from '@/components/ui/ContactUsSection';
import Footer from '@/components/ui/footer';
import CatalogExperience from '@/components/CatalogExperience';

export default function Home() {
  return (
    <div className="page-shell">
      <Header />
      <HeroSection />
      <section className="trust-bar" aria-label="Diferenciais Natal Smartphones">
        <div><strong>14+</strong><span>ANOS DE HISTÓRIA</span></div>
        <div><strong>100%</strong><span>ATENDIMENTO HUMANO</span></div>
        <div><strong>RN</strong><span>TECNOLOGIA EM NATAL</span></div>
        <p>TECNOLOGIA, <b>CONFIANÇA</b> E QUALIDADE<br />EM UM SÓ LUGAR.</p>
      </section>
      <CatalogExperience />
      <ContactUsSection />
      <Footer />
    </div>
  );
}
