import './globals.css';

export const metadata = {
  title: 'Feirinha',
  description: 'Controle de gastos da família',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
