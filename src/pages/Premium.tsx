import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MainLayout } from '../components/layout/MainLayout';
import { ProductCard } from '../components/products/ProductCard';
import { ProductFilters } from '../components/products/ProductFilters';
import { ProductGridSkeleton } from '../components/ui/Skeleton';
import { EmptyState } from '../components/ui/EmptyState';
import { useSite } from '../contexts/SiteContext';
import { fetchPublishedProducts } from '../services/catalogService';
import { PREMIUM_CATEGORIES, type Product } from '../types';

const PAGE_SIZE = 9;

export default function Premium() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { content, settings } = useSite();
  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState(() => searchParams.get('q') || '');
  const [category, setCategory] = useState(() => searchParams.get('category') || 'All');
  const [sort, setSort] = useState<'latest' | 'oldest' | 'price_asc' | 'price_desc'>('latest');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const q = searchParams.get('q') || '';
    const cat = searchParams.get('category') || 'All';
    setSearch(q);
    setCategory(cat);
  }, [searchParams]);

  const syncUrlParams = (nextQ: string, nextCategory: string) => {
    const next = new URLSearchParams();
    if (nextQ.trim()) next.set('q', nextQ.trim());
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
          productType: 'PREMIUM',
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
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load premium resources.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [category, search, sort, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <MainLayout>
      <section className="relative overflow-hidden border-b border-[#29231F] bg-halftone">
        <div
          className="pointer-events-none absolute inset-0 bg-texture-mesh opacity-85"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs uppercase tracking-widest text-[#E8DDCE]/65">
            Paid Editing Resources
          </p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
            {content.premium_page_heading || 'Premium Editing Resources'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#E8DDCE]/75 max-w-2xl leading-relaxed">
            {content.premium_page_description}
          </p>

          <div className="mt-8">
            <ProductFilters
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
                syncUrlParams(val, category);
              }}
              categories={PREMIUM_CATEGORIES}
              selectedCategory={category}
              onCategoryChange={(cat) => {
                setCategory(cat);
                setPage(1);
                syncUrlParams(search, cat);
              }}
              sort={sort}
              onSortChange={(s) => {
                setSort(s);
                setPage(1);
              }}
              showPriceSort
              searchPlaceholder="Search CCs, shakes, effects, packs..."
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        {loading ? (
          <ProductGridSkeleton count={6} />
        ) : errorMsg || !configured ? (
          <EmptyState
            title="Premium Resources Unavailable"
            description={
              errorMsg ||
              settings.maintenance_message ||
              'Resources are currently being updated. Please check back shortly.'
            }
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="No premium resources found"
            description="No published premium resources match your current filters."
            actionLabel={search || category !== 'All' ? 'Reset Filters' : undefined}
            onAction={
              search || category !== 'All'
                ? () => {
                    setSearch('');
                    setCategory('All');
                    setPage(1);
                    syncUrlParams('', 'All');
                  }
                : undefined
            }
          />
        ) : (
          <>
            <div className="mb-6 text-xs text-[#E8DDCE]/65 tabular-nums">
              Showing {products.length} of {total} premium resources
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-10 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#29231F] bg-texture-surface px-4 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F] disabled:opacity-40 min-h-[40px]"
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
                  className="rounded-lg border border-[#29231F] bg-texture-surface px-4 py-2 text-xs font-medium text-[#E8DDCE] hover:bg-[#29231F] disabled:opacity-40 min-h-[40px]"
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
