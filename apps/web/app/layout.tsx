import './globals.css';
import { Providers } from '@/components/providers';
export const metadata = {
  title: { default: 'UniSpent — Make your pocket money last.', template: '%s · UniSpent' },
  description: 'A daily spending plan, shared bills and savings goals for college life in India.',
  icons: {
    icon: [
      { url: '/favicon.ico?v=2', sizes: '16x16 32x32 48x48' },
      ...[16, 32, 48].map((n) => ({ url: '/' + n + '.png?v=2', sizes: n + 'x' + n, type: 'image/png' })),
      { url: '/favicon.svg?v=2', type: 'image/svg+xml', sizes: 'any' },
    ],
    apple: '/180.png?v=2',
  },
};
export const viewport = { themeColor: '#0B1B2B', viewportFit: 'cover' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" suppressHydrationWarning>
      <body>
        <a href="#main" className="skip">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
