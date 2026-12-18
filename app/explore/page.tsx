'use client';

import { notifyCartUpdated } from '@/lib/api/cart';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SlidersHorizontal, Loader2 } from 'lucide-react';
import { productsService, cartService } from '@/lib/api';
import type { Product } from '@/lib/api';
import AppHeader from '../components/AppHeader';
import SearchBar from '../components/home/SearchBar';
import CategoryPills from '../components/home/CategoryPills';
import ProductCard from './components/ProductCard';
import FilterDropdown from './components/FilterDropdown';
import BottomNav from '../components/BottomNav';
import ShopTabs from '../components/discover/ShopTabs';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocationFilter } from '@/lib/location/useLocationFilter';
import { ANYWHERE, locationLabel, locationParams } from '@/lib/api/locations';

function ExplorePage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);

  // API State
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const { location, setLocation, ready: locationReady } = useLocationFilter();

  // Deep links: ?q= (search, also from the header search on any page) and ?category= (category slug).
  // Reacts to changes too, so searching again from the header while on this page updates the results.
  const params = useSearchParams();
  const qParam = params.get('q') ?? '';
  const categoryParam = params.get('category') ?? '';
  useEffect(() => {
    setSearchQuery(qParam);
    setPage(1);
  }, [qParam]);
  useEffect(() => {
    if (categoryParam) setSelectedCategories([categoryParam]);
  }, [categoryParam]);

  // Fetch products when filters change (after the saved location filter has been read)
  useEffect(() => {
    if (!locationReady) return;
    loadProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategories, searchQuery, page, location, locationReady]);

  const loadProducts = async () => {
    setLoading(true);
    setError('');

    try {
      let response;

      if (searchQuery) {
        response = await productsService.searchProducts(
          searchQuery,
          { page, page_size: 20 } as any,
          locationParams(location)
        );
      } else {
        const filters: any = {
          page,
          page_size: 20,
        };

        if (selectedCategories.length > 0) {
          filters.category = selectedCategories.join(',');
        }

        filters.ordering = '-created_at';
        Object.assign(filters, locationParams(location));

        response = await productsService.getProducts(filters);
      }

      const results = response.results;

      if (page === 1) {
        setProducts(results);
      } else {
        setProducts((prev) => [...prev, ...results]);
      }

      setHasMore(!!response.next);
    } catch {
      if (page === 1) setProducts([]);
      setHasMore(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    setPage(1);
  };

  const toggleCategory = (categoryName: string) => {
    setSelectedCategories((prev) =>
      prev.includes(categoryName)
        ? prev.filter((c) => c !== categoryName)
        : [...prev, categoryName]
    );
    setPage(1);
  };

  const loadMore = () => {
    if (hasMore && !loading) {
      setPage(page + 1);
    }
  };

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const addToCart = async (product: Product) => {
    try {
      await cartService.addToCart({
        product_id: product.id,
        quantity: 1,
        product,
      });
      notifyCartUpdated();
      showToast('Added to cart!', 'success');
    } catch (err: any) {
      console.error('Failed to add to cart:', err);
      showToast('Failed to add to cart. Please try again.', 'error');
    }
  };

  const activeCount = selectedCategories.length + (location.mode !== 'any' ? 1 : 0);
  const hasActiveFilters = activeCount > 0;

  return (
    <div className="min-h-screen bg-canvas font-sans text-ink antialiased">
      {/* Toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed left-1/2 top-20 z-[200] -translate-x-1/2 rounded-full px-5 py-2.5 text-sm font-semibold text-white shadow-lg ${
              toast.type === 'success' ? 'bg-ink' : 'bg-red-500'
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>

      <AppHeader />

      <main className="mx-auto max-w-7xl px-4 pb-24 pt-6 sm:px-6 sm:pt-10 lg:px-8">
        {/* Compact heading + search */}
        <div className="mb-5 text-center">
          <div className="mb-4"><ShopTabs active="products" /></div>
          <h1 className="font-bricolage text-2xl font-black tracking-tight text-ink sm:text-3xl">
            Discover products
          </h1>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Quality products and services from verified vendors across Nigeria.
          </p>
          {/* Larger screens use the search in the header; phones keep this one (the header only has an icon). */}
          <div className="mx-auto mt-4 max-w-2xl md:hidden">
            <SearchBar
              key={searchQuery}
              initialValue={searchQuery}
              onSubmit={handleSearch}
              placeholder="Search products, brands, or vendors..."
            />
          </div>
          {searchQuery && (
            <p className="mt-3 hidden text-sm text-slate-600 md:block">
              Results for <span className="font-semibold text-ink">&ldquo;{searchQuery}&rdquo;</span>
              <button
                type="button"
                onClick={() => {
                  handleSearch('');
                  if (qParam) window.history.replaceState(null, '', '/explore');
                }}
                className="ml-2 font-semibold text-[#FA3728] hover:underline"
              >
                Clear
              </button>
            </p>
          )}
        </div>

        {/* Category pills — same as the homepage */}
        <div>
          <CategoryPills
            selected={selectedCategories}
            onSelect={toggleCategory}
            spacing="compact"
          />
        </div>

        {/* Toolbar */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowFilters(!showFilters)}
                className={`flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-all ${
                  showFilters || hasActiveFilters
                    ? 'border-ink bg-ink text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                }`}
              >
                <SlidersHorizontal size={16} />
                Filters
                {activeCount > 0 && (
                  <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-white/20 px-1 text-[10px] font-bold">
                    {activeCount}
                  </span>
                )}
              </button>

              <FilterDropdown
                showFilters={showFilters}
                selectedCategories={selectedCategories}
                onToggleCategory={toggleCategory}
                onClearAll={() => {
                  setSelectedCategories([]);
                  setLocation(ANYWHERE);
                  setPage(1);
                }}
                onClose={() => setShowFilters(false)}
                location={location}
                onLocationChange={(f) => {
                  setLocation(f);
                  setPage(1);
                }}
              />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCategories([]);
                  setLocation(ANYWHERE);
                  setPage(1);
                }}
                className="hidden text-xs font-semibold text-slate-400 transition-colors hover:text-[#FA3728] sm:block"
              >
                Clear all
              </button>
            )}
          </div>
        </div>

        {/* Products */}
        <div className="mt-8">
          {loading && products.length === 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 lg:gap-4 xl:grid-cols-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="animate-pulse overflow-hidden rounded-2xl border border-slate-200/70 bg-white">
                  <div className="aspect-square bg-slate-100" />
                  <div className="space-y-2 p-3">
                    <div className="h-3 w-3/4 rounded bg-slate-100" />
                    <div className="h-2.5 w-1/2 rounded bg-slate-100" />
                    <div className="h-2.5 w-full rounded bg-slate-100" />
                    <div className="h-3 w-1/3 rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
          ) : error ? (
            <div className="py-20 text-center">
              <p className="mb-4 text-slate-500">{error}</p>
              <button
                onClick={() => loadProducts()}
                className="rounded-full bg-ink px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-black"
              >
                Try Again
              </button>
            </div>
          ) : products.length === 0 ? (
            <div className="py-24 text-center">
              <p className="text-lg font-semibold text-ink">No products found</p>
              <p className="mt-1 text-sm text-slate-500">
                {location.mode === 'near'
                  ? `No shops with products ${locationLabel(location).toLowerCase()} of you yet. Try a bigger distance.`
                  : location.mode === 'city'
                    ? `Nothing from shops in ${locationLabel(location)} yet. Try another place or Anywhere.`
                    : 'Try a different search or clear your filters.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-3.5 md:grid-cols-4 lg:grid-cols-5 lg:gap-4 xl:grid-cols-6">
              {products.map((product, index) => (
                <ProductCard key={product.id} product={product} index={index} onAddToCart={addToCart} />
              ))}
            </div>
          )}
        </div>

        {/* Load More */}
        {hasMore && !loading && products.length > 0 && (
          <div className="mt-12 text-center">
            <button
              onClick={loadMore}
              className="rounded-full border border-slate-200 bg-white px-8 py-3 text-sm font-semibold text-ink transition-all hover:border-ink"
            >
              Load More Products
            </button>
          </div>
        )}

        {loading && products.length > 0 && (
          <div className="mt-10 text-center">
            <Loader2 className="mx-auto h-6 w-6 animate-spin text-ink" />
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}

export default function ExplorePageWithParams() {
  return (
    <Suspense fallback={null}>
      <ExplorePage />
    </Suspense>
  );
}
