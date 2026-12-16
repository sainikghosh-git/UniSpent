import { CTA, Brand } from '@/components/ui';
export default function Missing() {
  return (
    <main id="main" className="narrow">
      <Brand />
      <h1>Page not found</h1>
      <CTA to="/">Go home</CTA>
    </main>
  );
}
