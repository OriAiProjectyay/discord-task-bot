import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { ClientLayout } from '@/components/ClientLayout';

const inter = Inter({ 
  subsets: ['latin'],
  variable: '--font-inter'
});

export const metadata: Metadata = {
  title: 'Ori Task Bot — Discord Task Management, Meetings & Gamification',
  description: 'A powerful Discord bot for task management, meeting scheduling, time tracking, WhatsApp integration, and gamification. Boost your team productivity!',
  openGraph: {
    title: 'Ori Task Bot',
    description: 'Task management, meetings, time tracking & gamification for Discord teams.',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} antialiased`}>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
