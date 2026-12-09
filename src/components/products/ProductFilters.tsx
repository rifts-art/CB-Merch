import { Search, SlidersHorizontal, X } from 'lucide-react';

interface ProductFiltersProps {
  search: string;
  onSearchChange: (val: string) => void;
  categories: string[];
  selectedCategory: string;
  onCategoryChange: (cat: string) => void;
  sort: 'latest' | 'oldest' | 'price_asc' | 'price_desc';
  onSortChange: (val: 'latest' | 'oldest' | 'price_asc' | 'price_desc') => void;
  showPriceSort?: boolean;
  searchPlaceholder?: string;
}

export function ProductFilters({
  search,
  onSearchChange,
  categories,
  selectedCategory,
  onCategoryChange,
  sort,
  onSortChange,
  showPriceSort = false,
  searchPlaceholder = 'Search resources...',
}: ProductFiltersProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#E8DDCE]/50"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-lg border border-[#29231F] bg-[#181513]/95 pl-10 pr-10 py-2.5 text-sm text-white placeholder:text-[#E8DDCE]/45 focus:border-[#795B45] focus:outline-none min-h-[44px]"
          />
          {search.length > 0 && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#E8DDCE]/60 hover:bg-[#29231F] hover:text-white transition-colors"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <SlidersHorizontal className="h-4 w-4 text-[#E8DDCE]/60" aria-hidden="true" />
          <label htmlFor="catalog-sort" className="sr-only">
            Sort resources
          </label>
          <select
            id="catalog-sort"
            value={sort}
            onChange={(e) => onSortChange(e.target.value as typeof sort)}
            className="rounded-lg border border-[#29231F] bg-[#181513]/95 px-3.5 py-2.5 text-sm text-[#E8DDCE] focus:border-[#795B45] focus:outline-none min-h-[44px]"
          >
            <option value="latest">Latest Uploads</option>
            <option value="oldest">Oldest First</option>
            {showPriceSort && <option value="price_asc">Price: Low to High</option>}
            {showPriceSort && <option value="price_desc">Price: High to Low</option>}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Category filter">
        {['All', ...categories].map((cat) => {
          const active = selectedCategory === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => onCategoryChange(cat)}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors min-h-[38px] ${
                active
                  ? 'bg-[#795B45] text-white'
                  : 'bg-[#181513]/95 border border-[#29231F] text-[#E8DDCE]/75 hover:text-white hover:border-[#795B45]/50'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>
    </div>
  );
}
