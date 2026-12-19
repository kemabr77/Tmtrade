import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'TMTrade - Canlı Al-Sat Platformu',
  description: 'Kripto Opsiyon ve Dijital Varlık İşlem Platformu',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="tr">
      <body className="bg-[#0b0e14] text-white antialiased">{children}</body>
    </html>
  );
}
