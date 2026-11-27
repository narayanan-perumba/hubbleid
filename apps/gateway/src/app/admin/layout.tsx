import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'hubbleID Admin Console',
  description: 'Internal B2B client onboarding and billing administration.',
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
