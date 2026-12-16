import './globals.css';
import { Providers } from '@/components/providers';
export const metadata = {
  title: { default: 'UniSpent — Make your pocket money last.', template: '%s · UniSpent' },
  description: 'A daily spending plan, shared bills and savings goals for college life in India.',
  icons: { icon: '/48.png', apple: '/180.png' },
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
