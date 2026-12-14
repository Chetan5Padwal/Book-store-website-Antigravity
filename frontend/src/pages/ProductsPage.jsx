import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  Filter, X, Search, SlidersHorizontal, BookOpen, 
  ChevronLeft, ChevronRight, Check 
} from 'lucide-react';
import { productService } from '../services/api';
import ProductCard from '../components/ProductCard';

const PRICE_RANGES = [
  { id: 'under50', label: 'Under ₹50', min: 0, max: 50 },
  { id: '50to150', label: '₹50 – ₹150', min: 50, max: 150 },
  { id: '150to300', label: '₹150 – ₹300', min: 150, max: 300 },
  { id: 'above300', label: '₹300+', min: 300, max: undefined },
];

export default function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  // URL State Params
  const queryParam = searchParams.get('q') || '';
  const typeParam = searchParams.get('type') || '';
  const classParam = searchParams.get('class') || '';
  const categorySlugParam = searchParams.get('category_slug') || '';
  const featuredParam = searchParams.get('featured') || '';
  const bestsellerParam = searchParams.get('sort_by') === 'bestseller' || false;

  // Local State
  const [products, setProducts] = useState([]);
  const [totalProducts, setTotalProducts] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [searchQuery, setSearchQuery] = useState(queryParam);
  const [selectedType, setSelectedType] = useState(typeParam);
  const [selectedCategory, setSelectedCategory] = useState(categorySlugParam);
  const [selectedClass, setSelectedClass] = useState(classParam);
  const [selectedSubject, setSelectedSubject] = useState('');
  const [selectedPublisher, setSelectedPublisher] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [priceRange, setPriceRange] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState(bestsellerParam ? 'bestseller' : 'relevance');
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);

  // Dynamic filter options from DB
  const [categories, setCategories] = useState([]);
  const [filterOptions, setFilterOptions] = useState({
    classes: [],
    subjects: [],
    publishers: [],
    languages: [],
  });

  // Sync state if URL changes
  useEffect(() => {
    setSearchQuery(queryParam);
    setSelectedType(typeParam);
    setSelectedCategory(categorySlugParam);
    setSelectedClass(classParam);
    setCurrentPage(1);
  }, [queryParam, typeParam, categorySlugParam, classParam]);

  // Load context-aware filter options & categories whenever item type or category changes
  useEffect(() => {
    const loadOptions = async () => {
      try {
        const optRes = await productService.getFilterOptions({
          product_type: selectedType || undefined,
          category_slug: selectedCategory || undefined,
        });
        const data = optRes.data || {};
        setFilterOptions({
          classes: data.classes || [],
          subjects: data.subjects || [],
          publishers: data.publishers || [],
          languages: data.languages || [],
        });
        if (Array.isArray(data.categories) && data.categories.length > 0) {
          setCategories(data.categories);
        } else {
          const catRes = await productService.getCategories();
          setCategories(catRes.data || []);
        }
      } catch (err) {
        console.error('Failed to load filter options:', err);
      }
    };
    loadOptions();
  }, [selectedType, selectedCategory]);

  // Fetch products whenever filters or page changes
  useEffect(() => {
    const fetchProducts = async () => {
      setLoading(true);
      try {
        const activePrice = PRICE_RANGES.find((r) => r.id === priceRange);
        const params = {
          q: searchQuery || undefined,
          product_type: selectedType || undefined,
          category_slug: selectedCategory || undefined,
          educational_class: selectedClass || undefined,
          subject: selectedSubject || undefined,
          publisher: selectedPublisher || undefined,
          language: selectedLanguage || undefined,
          min_price: activePrice?.min,
          max_price: activePrice?.max,
          in_stock_only: inStockOnly || undefined,
          is_featured: featuredParam ? true : undefined,
          sort_by: sortBy,
          page: currentPage,
          limit: 12,
        };

        const res = await productService.getProducts(params);
        setProducts(res.data.items || []);
        setTotalProducts(res.data.total || 0);
        setTotalPages(res.data.total_pages || 1);
      } catch (err) {
        console.error('Failed to fetch catalogue:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProducts();
  }, [
    searchQuery,
    selectedType,
    selectedCategory,
    selectedClass,
    selectedSubject,
    selectedPublisher,
    selectedLanguage,
    priceRange,
    inStockOnly,
    sortBy,
    currentPage,
    featuredParam,
  ]);

  const handleToggleType = (nextType) => {
    const toggled = selectedType === nextType ? '' : nextType;
    setSelectedType(toggled);
    setSelectedCategory('');
    setSelectedClass('');
    setSelectedSubject('');
    setSelectedPublisher('');
    setSelectedLanguage('');
    setCurrentPage(1);
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setCurrentPage(1);
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (searchQuery.trim()) next.set('q', searchQuery.trim());
      else next.delete('q');
      return next;
    });
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedType('');
    setSelectedCategory('');
    setSelectedClass('');
    setSelectedSubject('');
    setSelectedPublisher('');
    setSelectedLanguage('');
    setPriceRange('');
    setInStockOnly(false);
    setSortBy('relevance');
    setCurrentPage(1);
    setSearchParams({});
  };

  const activeFilterChips = [
    selectedType && {
      key: 'type',
      label: selectedType === 'book' ? 'Books' : 'Stationery',
      onRemove: () => handleToggleType(selectedType),
    },
    selectedCategory && {
      key: 'category',
      label: categories.find((c) => c.slug === selectedCategory)?.name || selectedCategory,
      onRemove: () => {
        setSelectedCategory('');
        setCurrentPage(1);
      },
    },
    selectedClass && {
      key: 'class',
      label: selectedClass,
      onRemove: () => {
        setSelectedClass('');
        setCurrentPage(1);
      },
    },
    selectedSubject && {
      key: 'subject',
      label: selectedSubject,
      onRemove: () => {
        setSelectedSubject('');
        setCurrentPage(1);
      },
    },
    selectedPublisher && {
      key: 'publisher',
      label: selectedPublisher,
      onRemove: () => {
        setSelectedPublisher('');
        setCurrentPage(1);
      },
    },
    selectedLanguage && {
      key: 'language',
      label: selectedLanguage,
      onRemove: () => {
        setSelectedLanguage('');
        setCurrentPage(1);
      },
    },
    priceRange && {
      key: 'price',
      label: PRICE_RANGES.find((r) => r.id === priceRange)?.label || priceRange,
      onRemove: () => {
        setPriceRange('');
        setCurrentPage(1);
      },
    },
    inStockOnly && {
      key: 'stock',
      label: 'In Stock Only',
      onRemove: () => {
        setInStockOnly(false);
        setCurrentPage(1);
      },
    },
  ].filter(Boolean);

  const hasActiveFilters = Boolean(searchQuery || activeFilterChips.length > 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      
      {/* Header & Search */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
              Chetan Shop Catalogue
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Showing {totalProducts} verified products in stock at our Talegaon shop
            </p>
          </div>

          {/* Search box inside header */}
          <form onSubmit={handleSearchSubmit} className="relative w-full md:w-96">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by book name, author, class, ISBN..."
              className="w-full pl-10 pr-24 py-2.5 rounded-full border border-slate-300 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <button
              type="submit"
              className="absolute right-1.5 top-1.5 px-3.5 py-1 bg-stationer-amber hover:bg-stationer-gold text-white font-medium text-xs rounded-full"
            >
              Search
            </button>
          </form>
        </div>

        {/* Sorting & Filter toggle bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setMobileFilterOpen(!mobileFilterOpen)}
              className={`lg:hidden flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-semibold transition-colors ${
                mobileFilterOpen
                  ? 'border-amber-500 bg-amber-50 text-amber-900'
                  : 'border-slate-300 text-slate-700 bg-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{mobileFilterOpen ? 'Hide Filters' : 'Filters'}</span>
              {activeFilterChips.length > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-stationer-navy text-white text-[10px] font-bold">
                  {activeFilterChips.length}
                </span>
              )}
            </button>

            {hasActiveFilters && (
              <button
                onClick={clearAllFilters}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 font-semibold hover:bg-rose-100 transition-colors"
              >
                <X className="w-3.5 h-3.5" />
                <span>Clear All</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <span className="text-slate-500 font-medium hidden sm:inline">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setCurrentPage(1);
              }}
              className="py-1.5 px-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="relevance">Relevance / Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="bestseller">Bestselling First</option>
              <option value="newest">Newly Added</option>
            </select>
          </div>
        </div>

        {/* Active Filter Chips */}
        {activeFilterChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Active:</span>
            {activeFilterChips.map((chip) => (
              <button
                key={chip.key}
                onClick={chip.onRemove}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-200 text-xs font-semibold hover:bg-amber-100 transition-colors"
              >
                <span>{chip.label}</span>
                <X className="w-3 h-3" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Grid: Filters Sidebar + Products */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        
        {/* Responsive Sidebar Filters (Visible on Desktop + Toggleable on Mobile) */}
        <aside className={`${mobileFilterOpen ? 'block' : 'hidden'} lg:block space-y-6 bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm h-fit`}>
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="font-serif font-bold text-slate-900 text-base flex items-center gap-2">
              <Filter className="w-4 h-4 text-amber-600" />
              <span>Filters</span>
            </h3>
            <div className="flex items-center gap-3">
              {hasActiveFilters && (
                <button onClick={clearAllFilters} className="text-xs text-rose-600 font-semibold hover:underline">
                  Reset
                </button>
              )}
              <button
                onClick={() => setMobileFilterOpen(false)}
                className="lg:hidden p-1 rounded-lg text-slate-500 hover:bg-slate-100"
                aria-label="Close filters"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Product Type Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Item Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handleToggleType('book')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold text-center border transition-all ${
                  selectedType === 'book'
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                Books
              </button>
              <button
                onClick={() => handleToggleType('stationery')}
                className={`py-2 px-3 rounded-xl text-xs font-semibold text-center border transition-all ${
                  selectedType === 'stationery'
                    ? 'border-amber-500 bg-amber-50 text-amber-900'
                    : 'border-slate-200 hover:border-slate-300 text-slate-700'
                }`}
              >
                Stationery
              </button>
            </div>
          </div>

          {/* Category Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Category
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full py-2 px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}{typeof c.product_count === 'number' ? ` (${c.product_count})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Brand / Publisher Filter */}
          {filterOptions.publishers.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                {selectedType === 'stationery' ? 'Brand' : 'Publisher / Brand'}
              </label>
              <select
                value={selectedPublisher}
                onChange={(e) => {
                  setSelectedPublisher(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full py-2 px-3 rounded-xl border border-slate-300 bg-white text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                <option value="">All Brands & Publishers</option>
                {filterOptions.publishers.map((pub) => (
                  <option key={pub} value={pub}>
                    {pub}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Educational Class / Standard Filter */}
          {filterOptions.classes.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Class / Standard
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-48 overflow-y-auto pr-1">
                {filterOptions.classes.map((cls) => (
                  <button
                    key={cls}
                    onClick={() => {
                      setSelectedClass(selectedClass === cls ? '' : cls);
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                      selectedClass === cls
                        ? 'bg-stationer-navy text-white border-stationer-navy font-bold'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    {cls}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Subject Filter */}
          {filterOptions.subjects.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                {selectedType === 'stationery' ? 'Item Sub-Type' : 'Subject / Type'}
              </label>
              <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pr-1">
                {filterOptions.subjects.map((subj) => (
                  <button
                    key={subj}
                    onClick={() => {
                      setSelectedSubject(selectedSubject === subj ? '' : subj);
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                      selectedSubject === subj
                        ? 'bg-amber-600 text-white border-amber-600 font-bold'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Price Range Filter */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
              Price Range
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {PRICE_RANGES.map((range) => (
                <button
                  key={range.id}
                  onClick={() => {
                    setPriceRange(priceRange === range.id ? '' : range.id);
                    setCurrentPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                    priceRange === range.id
                      ? 'bg-emerald-600 text-white border-emerald-600 font-bold'
                      : 'border-slate-200 hover:border-slate-300 text-slate-700'
                  }`}
                >
                  {range.label}
                </button>
              ))}
            </div>
          </div>

          {/* Language / Medium */}
          {filterOptions.languages.length > 0 && (
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider block">
                Language / Medium
              </label>
              <div className="flex flex-wrap gap-1.5">
                {filterOptions.languages.map((lang) => (
                  <button
                    key={lang}
                    onClick={() => {
                      setSelectedLanguage(selectedLanguage === lang ? '' : lang);
                      setCurrentPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-all ${
                      selectedLanguage === lang
                        ? 'bg-slate-800 text-white border-slate-800 font-bold'
                        : 'border-slate-200 hover:border-slate-300 text-slate-700'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* In Stock Only Checkbox */}
          <div className="pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 select-none">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setCurrentPage(1);
                }}
                className="w-4 h-4 rounded text-amber-600 focus:ring-amber-500 border-slate-300"
              />
              <span>In Stock Only</span>
            </label>
          </div>
        </aside>

        {/* Products Grid Content */}
        <main className="lg:col-span-3 space-y-6">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="h-80 bg-slate-200 animate-pulse rounded-2xl" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center space-y-4">
              <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto text-amber-600">
                <BookOpen className="w-8 h-8" />
              </div>
              <h3 className="font-serif font-bold text-lg text-slate-800">
                No matching items found
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                We couldn't find any products matching your specific search filters. Try searching with fewer keywords, or contact our Talegaon shop directly on WhatsApp for special requests!
              </p>
              <button
                onClick={clearAllFilters}
                className="px-5 py-2.5 rounded-xl bg-stationer-navy text-white text-xs font-semibold hover:bg-slate-800 transition-colors shadow-sm"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {/* Pagination Controls */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-6">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="p-2 rounded-xl border border-slate-300 text-slate-600 disabled:opacity-40 hover:bg-slate-100"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-xs font-semibold text-slate-700 px-3">
                    Page {currentPage} of {totalPages}
                  </span>
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="p-2 rounded-xl border border-slate-300 text-slate-600 disabled:opacity-40 hover:bg-slate-100"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </main>
      </div>

    </div>
  );
}
