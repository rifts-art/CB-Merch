import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download } from 'lucide-react';
import { MainLayout } from '../components/layout/MainLayout';
import { ProductCard } from '../components/products/ProductCard';
import { ProductFilters } from '../components/products/ProductFilters';
import { ProductGridSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { useSite } from '../contexts/SiteContext';
import { useToast } from '../contexts/ToastContext';
import { fetchPublishedProducts } from '../services/catalogService';
import { isValidHttpsUrl } from '../utils/formatters';
import {
  PREMIUM_CATEGORIES,
  TWIXTOR_CATEGORIES,
  type Product,
  type ProductType,
} from '../types';

const PAGE_SIZE = 12;

export default function SearchPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings } = useSite();
  const { showToast } = useToast();

  const initialQuery = searchParams.get('q') || '';
  const initialTypeParam = searchParams.get('type');
  const initialType: 'ALL' | ProductType =
    initialTypeParam === 'FREE' || initialTypeParam === 'PREMIUM' ? initialTypeParam : 'ALL';
  const initialCategory = searchParams.get('category') || 'All';

  const [search, setSearch] = useState(initialQuery);
  const [typeFilter, setTypeFilter] = useState<'ALL' | ProductType>(initialType);
  const [category, setCategory] = useState(initialCategory);
  const [sort, setSort] = useState<'latest' | 'oldest' | 'price_asc' | 'price_desc'>('latest');
  const [page, setPage] = useState(1);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const t = searchParams.get('type');
    const nextType: 'ALL' | ProductType = t === 'FREE' || t === 'PREMIUM' ? t : 'ALL';
    setSearch(q);
    setTypeFilter(nextType);
  }, [searchParams]);

  const syncUrlParams = (nextQ: string, nextType: 'ALL' | ProductType, nextCategory: string) => {
    const next = new URLSearchParams();
    if (nextQ.trim()) next.set('q', nextQ.trim());
    if (nextType !== 'ALL') next.set('type', nextType);
    if (nextCategory !== 'All') next.set('category', nextCategory);
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const res = await fetchPublishedProducts({
          productType: typeFilter === 'ALL' ? undefined : typeFilter,
          category,
          search,
          sort,
          page,
          pageSize: PAGE_SIZE,
        });
        if (!active) return;
        setProducts(res.items);
        setTotal(res.total);
        setConfigured(res.configured);
      } catch (err) {
        if (active) {
          setErrorMsg(err instanceof Error ? err.message : 'Unable to search resources.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [typeFilter, category, search, sort, page]);

  const categoriesForType =
    typeFilter === 'FREE'
      ? TWIXTOR_CATEGORIES
      : typeFilter === 'PREMIUM'
        ? PREMIUM_CATEGORIES
        : [...TWIXTOR_CATEGORIES, ...PREMIUM_CATEGORIES];

  const handleOpenExternalDownload = (product: Product) => {
    const url = product.external_download_url?.trim() || '';
    if (!url || !isValidHttpsUrl(url)) {
      showToast('Download link is not available for this Twixtor yet.', 'error');
      return;
    }
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <MainLayout>
      <section className="relative overflow-hidden border-b border-[#29231F] bg-halftone">
        <div
          className="pointer-events-none absolute inset-0 bg-texture-mesh opacity-90"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs uppercase tracking-widest text-[#E8DDCE]/65">
            Catalog Search
          </p>
          <h1
            className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white"
            style={{ textWrap: 'balance' }}
          >
            Search All Resources
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#E8DDCE]/75 max-w-2xl leading-relaxed">
            Search across published Free Twixtors, Color Corrections, Shake Presets, Effects, and
            Editing Packs in one place.
          </p>

          {/* Resource Type Switcher */}
          <div className="mt-6 inline-flex flex-wrap items-center gap-1 rounded-xl border border-[#29231F] bg-[#161311]/95 p-1">
            {(
              [
                { key: 'ALL', label: 'All Resources' },
                { key: 'FREE', label: 'Free Twixtors' },
                { key: 'PREMIUM', label: 'Premium Packs' },
              ] as const
            ).map((tab) => {
              const active = typeFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setTypeFilter(tab.key);
                    setCategory('All');
                    setPage(1);
                    syncUrlParams(search, tab.key, 'All');
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                    active
                      ? 'bg-[#795B45] text-white'
                      : 'text-[#E8DDCE]/75 hover:text-white hover:bg-[#29231F]/60'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="mt-5">
            <ProductFilters
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
                syncUrlParams(val, typeFilter, category);
              }}
              categories={categoriesForType}
              selectedCategory={category}
              onCategoryChange={(cat) => {
                setCategory(cat);
                setPage(1);
                syncUrlParams(search, typeFilter, cat);
              }}
              sort={sort}
              onSortChange={(s) => {
                setSort(s);
                setPage(1);
              }}
              showPriceSort={typeFilter !== 'FREE'}
              searchPlaceholder="Search Twixtors, CCs, shakes, effects, packs..."
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        {loading ? (
          <ProductGridSkeleton count={6} />
        ) : errorMsg || !configured ? (
          <EmptyState
            title="Catalog Unavailable"
            description={
              errorMsg ||
              settings.maintenance_message ||
              'Resources are currently being updated. Please check back shortly.'
            }
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="No matching resources found"
            description={
              search
                ? `No published resources matched "${search}". Try fewer keywords or reset filters.`
                : 'No published resources match your selected category.'
            }
            actionLabel={search || category !== 'All' || typeFilter !== 'ALL' ? 'Reset Search' : undefined}
            onAction={
              search || category !== 'All' || typeFilter !== 'ALL'
                ? () => {
                    setSearch('');
                    setTypeFilter('ALL');
                    setCategory('All');
                    setPage(1);
                    syncUrlParams('', 'ALL', 'All');
                  }
                : undefined
            }
          />
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[#E8DDCE]/65 tabular-nums">
              <span>
                Showing {products.length} of {total} matching resources
                {search.trim() ? ` for "${search.trim()}"` : ''}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => {
                const hasLink =
                  product.product_type === 'FREE' &&
                  Boolean(product.external_download_url && isValidHttpsUrl(product.external_download_url));
                return (
                  <div key={product.id} className="flex flex-col">
                    <ProductCard product={product} />
                    {product.product_type === 'FREE' && (
                      <button
                        type="button"
                        disabled={!hasLink}
                        onClick={() => handleOpenExternalDownload(product)}
                        className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#795B45]/50 bg-[#29231F]/60 px-4 py-2.5 text-xs font-semibold text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed min-h-[42px]"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        {hasLink ? 'Download' : 'Link Unavailable'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#29231F] bg-[#181513] px-4 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F] disabled:opacity-40 min-h-[40px]"
                >
                  Previous
                </button>
                <span className="px-3 text-xs text-[#E8DDCE]/75 tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="rounded-lg border border-[#29231F] bg-[#181513] px-4 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F] disabled:opacity-40 min-h-[40px]"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </MainLayout>
  );
}
