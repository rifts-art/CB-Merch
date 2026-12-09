import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useSite } from '../../contexts/SiteContext';

export function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { content, settings } = useSite();

  const navLinks = [
    { label: content.nav_home_label || 'Home', to: '/' },
    { label: content.nav_twixtors_label || 'Twixtors', to: '/twixtors' },
    { label: content.nav_premium_label || 'Premium', to: '/premium' },
    { label: 'Search', to: '/search' },
    { label: content.nav_contact_label || 'Contact', to: '/contact' },
  ];

  const brandTitle = settings.site_title || 'CBMerch';

  return (
    <header className="sticky top-0 z-40 border-b border-[#29231F] bg-[#111111]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link
          to="/"
          className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#795B45] rounded-sm"
        >
          {brandTitle}
        </Link>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main navigation">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 py-1 border-b-2 ${
                  isActive
                    ? 'text-white border-[#795B45]'
                    : 'text-[#E8DDCE]/75 border-transparent hover:text-white hover:border-[#795B45]/50'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        {/* Zone 3: 1 primary action + mobile drawer toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/contact"
            className="hidden sm:inline-flex items-center justify-center rounded-lg bg-[#795B45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#8C6B52] transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            {settings.contact_button_label || 'Contact Admin'}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center rounded-lg border border-[#29231F] bg-[#1A1614] p-2.5 text-[#E8DDCE] hover:text-white min-h-[44px] min-w-[44px]"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#29231F] bg-[#14110F] px-4 py-4">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center rounded-lg px-3.5 py-3 text-sm font-medium transition-colors min-h-[44px] ${
                    isActive
                      ? 'bg-[#29231F] text-white'
                      : 'text-[#E8DDCE]/80 hover:bg-[#29231F]/60 hover:text-white'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="mt-3 pt-3 border-t border-[#29231F]">
              <Link
                to="/contact"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center rounded-lg bg-[#795B45] px-4 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors min-h-[44px]"
              >
                {settings.contact_button_label || 'Contact Admin'}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
