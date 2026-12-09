import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Film, Layers, Megaphone, Search, X } from 'lucide-react';
import { motion } from 'motion/react';
import { MainLayout } from '../components/layout/MainLayout';
import { ProductCard } from '../components/products/ProductCard';
import { ProductGridSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { FallbackImage } from '../components/ui/FallbackImage';
import { useSite } from '../contexts/SiteContext';
import { fetchPublishedAnnouncements, fetchPublishedProducts } from '../services/catalogService';
import { getPublicStorageUrl } from '../services/media';
import { formatDate } from '../utils/formatters';
import type { Announcement, Product, ProductType } from '../types';

function DynamicActionLink({
  to,
  className,
  children,
}: {
  to: string;
  className: string;
  children: React.ReactNode;
}) {
  if (to.startsWith('https://') || to.startsWith('mailto:')) {
    return (
      <a href={to} target="_blank" rel="noopener noreferrer" className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to || '/'} className={className}>
      {children}
    </Link>
  );
}

export default function Home() {
  const { content, settings } = useSite();
  const [twixtors, setTwixtors] = useState<Product[]>([]);
  const [premium, setPremium] = useState<Product[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [homeSearch, setHomeSearch] = useState('');
  const [homeSearchType, setHomeSearchType] = useState<'ALL' | ProductType>('ALL');
  const [searchResults, setSearchResults] = useState<Product[]>([]);
  const [searchTotal, setSearchTotal] = useState(0);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [twixRes, premRes, annRes] = await Promise.all([
          fetchPublishedProducts({ productType: 'FREE', sort: 'latest', pageSize: 3 }),
          fetchPublishedProducts({ productType: 'PREMIUM', sort: 'latest', pageSize: 3 }),
          fetchPublishedAnnouncements(),
        ]);
        if (!active) return;
        setConfigured(twixRes.configured);
        setTwixtors(twixRes.items);
        setPremium(premRes.items);
        setAnnouncements(annRes.items);
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Resources are temporarily unavailable.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = homeSearch.trim();
    if (!trimmed) {
      setSearchResults([]);
      setSearchTotal(0);
      setSearchError(null);
      setSearchLoading(false);
      return;
    }

    let active = true;
    setSearchLoading(true);
    setSearchError(null);
    const timer = window.setTimeout(async () => {
      try {
        const res = await fetchPublishedProducts({
          productType: homeSearchType === 'ALL' ? undefined : homeSearchType,
          search: trimmed,
          sort: 'latest',
          page: 1,
          pageSize: 6,
        });
        if (!active) return;
        setSearchResults(res.items);
        setSearchTotal(res.total);
      } catch (err) {
        if (active) {
          setSearchError(err instanceof Error ? err.message : 'Unable to search resources.');
        }
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [homeSearch, homeSearchType]);

  const heroBannerUrl = getPublicStorageUrl('site-media', content.hero_banner_path);
  const heroBgUrl = getPublicStorageUrl('site-media', content.hero_bg_path);
  const twixtorBannerUrl = getPublicStorageUrl('site-media', content.twixtors_section_banner_path);
  const premiumBannerUrl = getPublicStorageUrl('site-media', content.premium_section_banner_path);
  const aboutBannerUrl = getPublicStorageUrl('site-media', content.about_banner_path);

  const showAnnouncements = content.show_announcements_section !== 'false';
  const showTwixtors = content.show_featured_twixtors !== 'false';
  const showPremium = content.show_featured_premium !== 'false';
  const hasSearchQuery = homeSearch.trim().length > 0;
  const fullSearchUrl = `/search${
    hasSearchQuery
      ? `?q=${encodeURIComponent(homeSearch.trim())}${
          homeSearchType !== 'ALL' ? `&type=${homeSearchType}` : ''
        }`
      : ''
  }`;

  return (
    <MainLayout>
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden border-b border-[#29231F] bg-halftone">
        {heroBgUrl && (
          <img
            src={heroBgUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0 bg-texture-mesh opacity-90"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#29231F]/35 via-[#111111]/70 to-[#111111]"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6 flex flex-col justify-center"
            >
              <p className="text-xs font-medium tracking-widest uppercase text-[#E8DDCE]/75">
                {content.hero_kicker}
              </p>

              <h1
                className="mt-4 font-display font-bold tracking-tight text-white leading-[1.04]"
                style={{ fontSize: 'clamp(2.5rem, 4.6vw, 4.25rem)', textWrap: 'balance' }}
              >
                {content.hero_heading}
              </h1>

              {content.hero_subtitle && (
                <p className="mt-3 font-display text-lg sm:text-xl font-medium text-[#E8DDCE]">
                  {content.hero_subtitle}
                </p>
              )}

              <p className="mt-4 text-sm sm:text-base text-[#E8DDCE]/80 leading-relaxed max-w-xl">
                {content.hero_description}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <DynamicActionLink
                  to={content.hero_primary_btn_dest || '/twixtors'}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#795B45] px-6 py-3 text-sm font-semibold text-white hover:bg-[#8C6B52] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  {content.hero_primary_btn_label || 'Explore Twixtors'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </DynamicActionLink>
                <DynamicActionLink
                  to={content.hero_secondary_btn_dest || '/premium'}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#795B45]/60 bg-[#29231F]/65 px-6 py-3 text-sm font-semibold text-[#E8DDCE] hover:bg-[#29231F] hover:text-white transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
                >
                  {content.hero_secondary_btn_label || 'Explore Premium'}
                </DynamicActionLink>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.99 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="lg:col-span-6"
            >
              <div className="relative h-full min-h-[280px] lg:min-h-[420px] rounded-2xl border border-[#29231F] bg-texture-surface overflow-hidden shadow-2xl">
                <FallbackImage
                  src={heroBannerUrl}
                  alt={settings.site_title || 'CBMerch'}
                  placeholderLabel="CBMerch Resource Library"
                  loading="eager"
                  className="h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 overlay-media-scrim"
                  aria-hidden="true"
                />
                <div
                  className="pointer-events-none absolute inset-0 bg-halftone-dense opacity-35"
                  aria-hidden="true"
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 1B. INSTANT UNIFIED CATALOG SEARCH */}
      <section className="relative border-b border-[#29231F] bg-texture-surface">
        <div className="pointer-events-none absolute inset-0 bg-halftone-dense opacity-55" aria-hidden="true" />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8">
          <div className="flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-[#E8DDCE]/55"
                aria-hidden="true"
              />
              <input
                type="search"
                value={homeSearch}
                onChange={(e) => setHomeSearch(e.target.value)}
                placeholder="Search free Twixtors, CCs, shakes, effects, and editing packs..."
                aria-label="Search marketplace products"
                className="w-full rounded-xl border border-[#29231F] bg-[#111111]/90 pl-11 pr-10 py-3 text-sm text-white placeholder-[#E8DDCE]/45 focus:border-[#795B45] focus:outline-none min-h-[46px]"
              />
              {homeSearch && (
                <button
                  type="button"
                  onClick={() => setHomeSearch('')}
                  aria-label="Clear search query"
                  className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-7 w-7 items-center justify-center rounded-md text-[#E8DDCE]/65 hover:bg-[#29231F] hover:text-white transition-colors"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#29231F] bg-[#111111]/85 p-1">
                {(
                  [
                    { key: 'ALL', label: 'All' },
                    { key: 'FREE', label: 'Twixtors' },
                    { key: 'PREMIUM', label: 'Premium' },
                  ] as const
                ).map((tab) => {
                  const active = homeSearchType === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      onClick={() => setHomeSearchType(tab.key)}
                      className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors min-h-[36px] ${
                        active
                          ? 'bg-[#795B45] text-white'
                          : 'text-[#E8DDCE]/75 hover:text-white hover:bg-[#29231F]/65'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              <Link
                to={fullSearchUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#795B45]/50 bg-[#29231F]/70 px-4 py-2.5 text-xs font-semibold text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors whitespace-nowrap min-h-[44px]"
              >
                Full Search
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>

          {hasSearchQuery && (
            <div className="mt-8">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#E8DDCE]/75 tabular-nums">
                  {searchLoading
                    ? `Searching for "${homeSearch.trim()}"...`
                    : `${searchTotal} matching resource${searchTotal === 1 ? '' : 's'} for "${homeSearch.trim()}"`}
                </p>
                {searchTotal > 6 && (
                  <Link
                    to={fullSearchUrl}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#E8DDCE] hover:text-white transition-colors"
                  >
                    View all {searchTotal} results <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              {searchLoading ? (
                <ProductGridSkeleton count={3} />
              ) : searchError || !configured ? (
                <EmptyState
                  title="Search Unavailable"
                  description={
                    searchError ||
                    settings.maintenance_message ||
                    'Resources are currently being updated. Please check back shortly.'
                  }
                />
              ) : searchResults.length === 0 ? (
                <EmptyState
                  title="No matching resources found"
                  description={`No published Twixtors or premium resources matched "${homeSearch.trim()}".`}
                  actionLabel="Clear Search"
                  onAction={() => setHomeSearch('')}
                />
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {searchResults.map((item) => (
                    <ProductCard key={item.id} product={item} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. PUBLISHED ANNOUNCEMENTS */}
      {showAnnouncements && configured && announcements.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 border-b border-[#29231F]">
          <div className="mb-8">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#E8DDCE]/65">
              <Megaphone className="h-3.5 w-3.5 text-[#795B45]" aria-hidden="true" />
              <span>Updates</span>
            </div>
            <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
              {content.announcements_heading || 'Community Announcements'}
            </h2>
            {content.announcements_description && (
              <p className="mt-2 text-sm text-[#E8DDCE]/75 max-w-2xl">
                {content.announcements_description}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {announcements.map((item) => {
              const annImg = getPublicStorageUrl('site-media', item.image_path);
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-[#29231F] bg-texture-surface overflow-hidden flex flex-col"
                >
                  {annImg && (
                    <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#14110F]">
                      <FallbackImage
                        src={annImg}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                      <div
                        className="pointer-events-none absolute inset-0 overlay-media-scrim"
                        aria-hidden="true"
                      />
                    </div>
                  )}
                  <div className="p-5 flex-1 flex flex-col">
                    <div className="text-xs font-mono text-[#E8DDCE]/55 tabular-nums">
                      {formatDate(item.created_at)}
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-semibold text-white">
                      {item.title}
                    </h3>
                    {item.description && (
                      <p className="mt-2 text-sm text-[#E8DDCE]/75 leading-relaxed whitespace-pre-line">
                        {item.description}
                      </p>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 3. TWO CORE RESOURCE SECTIONS GATEWAY */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 border-b border-[#29231F]">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Link
            to="/twixtors"
            className="group relative overflow-hidden rounded-2xl border border-[#29231F] bg-texture-surface transition-colors hover:border-[#795B45]/70"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="relative sm:col-span-5 aspect-[4/3] sm:aspect-auto overflow-hidden">
                <FallbackImage
                  src={twixtorBannerUrl}
                  alt="Free Twixtor Clips"
                  placeholderLabel="Twixtors"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div
                  className="pointer-events-none absolute inset-0 overlay-media-scrim opacity-75"
                  aria-hidden="true"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#E8DDCE]/70">
                    <Film className="h-3.5 w-3.5 text-[#795B45]" aria-hidden="true" />
                    <span>Free Section</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold text-white">
                    {content.featured_twixtors_heading || 'Twixtor Clips'}
                  </h2>
                  <p className="mt-2 text-sm text-[#E8DDCE]/75 leading-relaxed">
                    {content.featured_twixtors_description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-[#E8DDCE]">
                  Browse Free Twixtors <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </Link>

          <Link
            to="/premium"
            className="group relative overflow-hidden rounded-2xl border border-[#29231F] bg-texture-surface transition-colors hover:border-[#795B45]/70"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 items-stretch">
              <div className="relative sm:col-span-5 aspect-[4/3] sm:aspect-auto overflow-hidden">
                <FallbackImage
                  src={premiumBannerUrl}
                  alt="Premium Editing Resources"
                  placeholderLabel="Premium Packs"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div
                  className="pointer-events-none absolute inset-0 overlay-media-scrim opacity-75"
                  aria-hidden="true"
                />
              </div>
              <div className="sm:col-span-7 p-6 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-2 text-xs text-[#E8DDCE]/70">
                    <Layers className="h-3.5 w-3.5 text-[#795B45]" aria-hidden="true" />
                    <span>Paid Section</span>
                  </div>
                  <h2 className="mt-2 font-display text-xl font-semibold text-white">
                    {content.featured_premium_heading || 'Premium Editing Resources'}
                  </h2>
                  <p className="mt-2 text-sm text-[#E8DDCE]/75 leading-relaxed">
                    {content.featured_premium_description}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-white group-hover:text-[#E8DDCE]">
                  Browse Premium Resources <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </div>
          </Link>
        </div>
      </section>

      {/* 4. FEATURED TWIXTORS */}
      {showTwixtors && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 border-b border-[#29231F]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#E8DDCE]/60">Free Library</p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                {content.featured_twixtors_heading || 'Twixtor Clips'}
              </h2>
            </div>
            <Link
              to="/twixtors"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E8DDCE] hover:text-white transition-colors"
            >
              View All Twixtors <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <ProductGridSkeleton count={3} />
          ) : errorMsg || !configured ? (
            <EmptyState
              title="Twixtors Unavailable"
              description={
                settings.maintenance_message ||
                'Resources are currently being updated. Please check back shortly.'
              }
            />
          ) : twixtors.length === 0 ? (
            <EmptyState
              title="No Twixtors published yet"
              description="Free Twixtor clips added by administrators will appear here automatically."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {twixtors.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. FEATURED PREMIUM RESOURCES */}
      {showPremium && (
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 border-b border-[#29231F]">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#E8DDCE]/60">
                Contact Admin to Purchase
              </p>
              <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white">
                {content.featured_premium_heading || 'Premium Editing Resources'}
              </h2>
            </div>
            <Link
              to="/premium"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#E8DDCE] hover:text-white transition-colors"
            >
              View All Premium <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          {loading ? (
            <ProductGridSkeleton count={3} />
          ) : errorMsg || !configured ? (
            <EmptyState
              title="Premium Resources Unavailable"
              description={
                settings.maintenance_message ||
                'Resources are currently being updated. Please check back shortly.'
              }
            />
          ) : premium.length === 0 ? (
            <EmptyState
              title="No premium resources published yet"
              description="Color corrections, shake presets, effects, and editing packs will appear here once published."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {premium.map((item) => (
                <ProductCard key={item.id} product={item} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* 6. ABOUT CBMERCH (CMS CONTROLLED) */}
      <section id="about" className="relative bg-halftone/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5">
              <div className="relative h-full min-h-[260px] overflow-hidden rounded-2xl border border-[#29231F] bg-texture-surface">
                <FallbackImage
                  src={aboutBannerUrl}
                  alt={content.about_heading || 'About CBMerch'}
                  placeholderLabel="Chor Bazzar Community"
                  className="h-full w-full object-cover"
                />
                <div
                  className="pointer-events-none absolute inset-0 overlay-media-scrim opacity-70"
                  aria-hidden="true"
                />
              </div>
            </div>

            <div className="lg:col-span-7 flex flex-col justify-center">
              <p className="text-xs uppercase tracking-wider text-[#E8DDCE]/65">
                Chor Bazzar Collective
              </p>
              <h2
                className="mt-2 font-display text-2xl sm:text-3xl font-bold text-white"
                style={{ textWrap: 'balance' }}
              >
                {content.about_heading}
              </h2>
              <p className="mt-4 text-sm sm:text-base text-[#E8DDCE]/80 leading-relaxed max-w-2xl">
                {content.about_paragraph_1}
              </p>
              {content.about_paragraph_2 && (
                <p className="mt-3 text-sm sm:text-base text-[#E8DDCE]/75 leading-relaxed max-w-2xl">
                  {content.about_paragraph_2}
                </p>
              )}
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/contact"
                  className="inline-flex items-center justify-center rounded-lg border border-[#795B45]/50 bg-texture-surface px-5 py-2.5 text-sm font-medium text-[#E8DDCE] hover:bg-[#29231F] hover:text-white transition-colors min-h-[42px]"
                >
                  {settings.contact_button_label || 'Contact Admin'}
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
