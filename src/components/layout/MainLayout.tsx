import React from 'react';
import { Navbar } from '../navigation/Navbar';
import { Footer } from './Footer';

export function MainLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-screen flex flex-col bg-[#111111] bg-texture-mesh text-white">
      <div
        className="pointer-events-none fixed inset-0 bg-texture-grid opacity-45 z-0"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 overlay-vignette z-10"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 overlay-film-grain mix-blend-soft-light z-30"
        aria-hidden="true"
      />
      <div className="relative z-20 flex min-h-screen flex-col">
        <Navbar />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    </div>
  );
}
