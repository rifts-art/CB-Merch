import { Link } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';

export default function NotFound() {
  return (
    <MainLayout>
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <p className="font-mono text-xs uppercase tracking-widest text-[#795B45]">404</p>
        <h1 className="mt-3 font-display text-3xl sm:text-5xl font-bold text-white">
          Page Not Found
        </h1>
        <p className="mt-4 text-sm sm:text-base text-[#E8DDCE]/75 leading-relaxed">
          The requested page does not exist on CBMerch. Return to the marketplace to browse free
          Twixtors and premium editing resources.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-lg bg-[#795B45] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors min-h-[42px]"
          >
            Return Home
          </Link>
          <Link
            to="/twixtors"
            className="inline-flex items-center justify-center rounded-lg border border-[#29231F] bg-[#181513] px-5 py-2.5 text-sm font-medium text-[#E8DDCE] hover:bg-[#29231F] transition-colors min-h-[42px]"
          >
            Explore Twixtors
          </Link>
        </div>
      </div>
    </MainLayout>
  );
}
