import { AuthScreen } from '@/components/auth';

export default function Signup() {
  return <AuthScreen preview={process.env.VERCEL_ENV === 'preview'} />;
}
