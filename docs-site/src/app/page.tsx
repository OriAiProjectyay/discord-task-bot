import { Hero } from '@/components/Hero';
import { Features } from '@/components/Features';
import { Commands } from '@/components/Commands';
import { Setup } from '@/components/Setup';
import { Footer } from '@/components/Footer';

export default function Home() {
  return (
    <main className="min-h-screen">
      <Hero />
      <Features />
      <Commands />
      <Setup />
      <Footer />
    </main>
  );
}
