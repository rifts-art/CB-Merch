import { Link } from 'react-router-dom';
import { useSite } from '../../contexts/SiteContext';

export function Footer() {
  const { content, settings } = useSite();

  return (
    <footer className="relative border-t border-[#29231F] bg-[#111111]/95 bg-halftone-dense text-[#E8DDCE]/75">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-6">
            <Link to="/" className="font-display text-xl font-bold tracking-tight text-white">
              {settings.site_title || 'CBMerch'}
            </Link>
            <p className="mt-3 text-sm leading-relaxed text-[#E8DDCE]/70 max-w-md">
              {content.footer_description}
            </p>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Resources
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/twixtors" className="hover:text-white transition-colors">
                  {content.nav_twixtors_label || 'Twixtors'}
                </Link>
              </li>
              <li>
                <Link to="/premium" className="hover:text-white transition-colors">
                  {content.nav_premium_label || 'Premium'}
                </Link>
              </li>
              <li>
                <Link to="/search" className="hover:text-white transition-colors">
                  Search Catalog
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-white transition-colors">
                  {content.nav_contact_label || 'Contact'}
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              Administration
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm">
              <li>
                <Link to="/admin" className="hover:text-white transition-colors">
                  Admin Dashboard
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-[#29231F] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#E8DDCE]/55">
          <p>{content.footer_copyright}</p>
          <p>{content.footer_note}</p>
        </div>
      </div>
    </footer>
  );
}
