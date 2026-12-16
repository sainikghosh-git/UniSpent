'use client';
import { Button } from '@/components/ui';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main id="main" className="narrow">
      <h1>Something went wrong</h1>
      <p>Check your activity before repeating a payment record.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}
