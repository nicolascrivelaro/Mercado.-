export const metadata = {
  title: 'Mercado',
  description: 'Controle de gastos da família',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body style={{ margin: 0, background: '#080810', color: 'white' }}>
        {children}
      </body>
    </html>
  );
}
