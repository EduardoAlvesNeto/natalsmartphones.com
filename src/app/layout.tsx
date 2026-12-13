import type { Metadata } from 'next';
import './globals.css';

import { ModalProvider } from './contexts/ModalContext';

export const metadata: Metadata = {
  title: 'Natal Smartphones | Tecnologia, confiança e qualidade',
  description: 'Vitrine de smartphones, Apple, Samsung, Xiaomi e seminovos em Natal.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body>
        <ModalProvider>
          {children}
        </ModalProvider>
      </body>
    </html>
  );
}
