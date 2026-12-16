import { CTA } from '@/components/ui';
export default function Page() {
  return (
    <main className="narrow" id="main">
      <h1>Deletion requests</h1>
      <p>
        Accepted requests block access pending review. Final erasure requires an approved retention policy.
      </p>
      <CTA to="/contact">Contact support</CTA>
    </main>
  );
}
