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
import { TWIXTOR_CATEGORIES, type Product } from '../types';

const PAGE_SIZE = 9;

export default function Twixtors() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { content, settings } = useSite();
  const { showToast } = useToast();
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
          productType: 'FREE',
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
          setErrorMsg(err instanceof Error ? err.message : 'Unable to load Twixtors.');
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
          className="pointer-events-none absolute inset-0 bg-texture-mesh opacity-85"
          aria-hidden="true"
        />
        <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
          <p className="text-xs uppercase tracking-widest text-[#E8DDCE]/65">Free Resource Library</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl font-bold text-white">
            {content.twixtors_page_heading || 'Twixtors'}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#E8DDCE]/75 max-w-2xl leading-relaxed">
            {content.twixtors_page_description}
          </p>

          <div className="mt-8">
            <ProductFilters
              search={search}
              onSearchChange={(val) => {
                setSearch(val);
                setPage(1);
                syncUrlParams(val, category);
              }}
              categories={TWIXTOR_CATEGORIES}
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
              searchPlaceholder="Search free Twixtor clips..."
            />
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        {loading ? (
          <ProductGridSkeleton count={6} />
        ) : errorMsg || !configured ? (
          <EmptyState
            title="Twixtors Unavailable"
            description={
              errorMsg ||
              settings.maintenance_message ||
              'Resources are currently being updated. Please check back shortly.'
            }
          />
        ) : products.length === 0 ? (
          <EmptyState
            title="No Twixtors found"
            description="No published Twixtor clips match your current filters."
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
              Showing {products.length} of {total} free Twixtors
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {products.map((product) => {
                const hasLink = Boolean(
                  product.external_download_url && isValidHttpsUrl(product.external_download_url)
                );
                return (
                  <div key={product.id} className="flex flex-col">
                    <ProductCard product={product} />
                    <button
                      type="button"
                      disabled={!hasLink}
                      onClick={() => handleOpenExternalDownload(product)}
                      className="mt-2.5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#795B45]/50 bg-texture-surface px-4 py-2.5 text-xs font-semibold text-[#E8DDCE] hover:bg-[#795B45] hover:text-white transition-colors disabled:opacity-45 disabled:cursor-not-allowed min-h-[42px]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      {hasLink ? 'Download' : 'Link Unavailable'}
                    </button>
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
