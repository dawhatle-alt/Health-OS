import { Suspense } from 'react';
import { SignInCard } from './SignInCard';

export const metadata = {
  title: 'Sign in · Health OS'
};

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInCard />
    </Suspense>
  );
}
