import { Website, FAQ, Steps, Features, Contact, Demo } from '@/components/marketing';
import { CTA } from '@/components/ui';
import { notFound } from 'next/navigation';
const pages = {
  features: <Features />,
  'how-it-works': <Steps />,
  demo: <Demo />,
  faq: <FAQ />,
  contact: <Contact />,
  about: (
    <p>
      UniSpent is built around the gap between one allowance and the next. From the daily commute to a shared
      hostel dinner, students can track spending without linking a bank or making payments through the app.
    </p>
  ),
  privacy: (
    <>
      <p>Development notice · Final policy and age rules await approval. Use test data only.</p>
      <p>
        We process a verified account, preferences, manually entered financial records, group activity and
        support requests. Neon handles authentication, PostgreSQL and private originals. Google sign-in is
        optional. Brevo is configured for account mail. A session cookie keeps you signed in. Theme and sound
        preferences stay on this device.
      </p>
      <p>
        Group participants see shared items. Reviewed scan text goes to our server. Original storage requires
        consent. External AI is pending. Export data or request deletion from Settings. Access is blocked
        during review. Final deletion and backup retention periods remain undecided.
      </p>
    </>
  ),
  terms: (
    <>
      <p>
        Development terms · Approval and age eligibility are pending. Use only authorized test accounts and
        sample data.
      </p>
      <p>
        UniSpent is a tracking tool. It does not hold funds, execute payments or provide financial advice.
        Review estimates and drafts. Record only authorized shared expenses and protect your account. Contact
        support about errors or deletion requests.
      </p>
    </>
  ),
  maintenance: <p>UniSpent is temporarily unavailable. Please try again later.</p>,
  forbidden: <p>Your account cannot open this page.</p>,
};
export function generateStaticParams() {
  return Object.keys(pages).map((info) => ({ info }));
}
export default async function Page({ params }: { params: Promise<{ info: string }> }) {
  const { info } = await params;
  if (!Object.hasOwn(pages, info)) notFound();
  return (
    <Website>
      <article className={['features', 'how-it-works', 'demo','faq'].includes(info) ? 'wide' : 'narrow'}>
        <h1>{info === 'faq' ? 'FAQ' : info.replaceAll('-', ' ')}</h1>
        {pages[info as keyof typeof pages]}
        <div className="row">
          <CTA to="/signup">Get started</CTA>
          <CTA to={info === 'contact' ? '/' : '/contact'} secondary>
            {info === 'contact' ? 'Home' : 'Contact us'}
          </CTA>
        </div>
      </article>
    </Website>
  );
}
