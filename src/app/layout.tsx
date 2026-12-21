import type { Metadata, Viewport } from 'next';
import { Schibsted_Grotesk, Atkinson_Hyperlegible_Next } from 'next/font/google';
import './globals.css';
import { TRPCProvider } from '@/lib/trpc/provider';
import { Toaster } from '@/components/ui/Toaster';

const heading = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-heading', display: 'swap' });
const body = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--font-body', display: 'swap' });

export const viewport: Viewport = {
  themeColor: '#0f6f6c',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: { default: 'WorkNest: your team’s week in one place', template: '%s | WorkNest' },
  description: 'See who is away and what is due. Tasks, leave, chat and documents for your team, in one workspace.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'WorkNest' },
  icons: { icon: '/worknest-icon.svg', apple: '/icon-192.png' },
  openGraph: {
    title: 'WorkNest',
    description: 'See who is away and what is due. Tasks, leave, chat and documents in one workspace.',
    type: 'website',
  },
};

// Runs before first paint so a saved dark theme never flashes light.
const themeScript = `try{if(localStorage.getItem('worknest-theme')==='dark')document.documentElement.dataset.theme='dark'}catch(e){}`;

const serviceWorkerScript = `if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${heading.variable} ${body.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="antialiased">
        <TRPCProvider>
          {children}
          <Toaster />
        </TRPCProvider>
        <script dangerouslySetInnerHTML={{ __html: serviceWorkerScript }} />
      </body>
    </html>
  );
}
