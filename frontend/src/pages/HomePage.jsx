import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Search, BookOpen, Sparkles, TrendingUp, ShieldCheck, 
  Truck, Store, ArrowRight, Star, Clock, MapPin, Tag 
} from 'lucide-react';
import { productService } from '../services/api';
import ProductCard from '../components/ProductCard';

export default function HomePage() {
  const [featuredProducts, setFeaturedProducts] = useState([]);
  const [bestsellerProducts, setBestsellerProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [featRes, bestRes, catRes] = await Promise.all([
          productService.getFeatured(),
          productService.getBestsellers(),
          productService.getCategories(),
        ]);
        setFeaturedProducts(featRes.data || []);
        setBestsellerProducts(bestRes.data || []);
        setCategories(catRes.data || []);
      } catch (err) {
        console.error('Failed to load homepage data:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const quickSearchTags = [
    { label: "Class 10 Mathematics", query: "Class 10 Mathematics" },
    { label: "NCERT Science", query: "NCERT Science" },
    { label: "Navneet Digest", query: "Navneet Digest" },
    { label: "Classmate Notebook", query: "Classmate Notebook" },
    { label: "Water Colors", query: "Water Color" },
    { label: "Class 12 Physics", query: "Class 12 Physics" }
  ];

  return (
    <div className="space-y-16 pb-16">
      
      {/* Hero Banner Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-stationer-navy via-slate-900 to-slate-950 text-white py-16 sm:py-24 px-4 sm:px-6 lg:px-8">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          
          <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-semibold tracking-wide">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>Talegaon's Most Trusted Bookstore & Stationery Hub</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-black tracking-tight leading-tight text-white">
              Books for Minds, <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-amber-200 to-yellow-400">
                Supplies for Dreams.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-2xl font-light leading-relaxed">
              Explore Maharashtra State Board (Balbharati), NCERT, CBSE textbooks, Navneet digests, competitive guides, and premium stationery—delivered right to your doorstep or ready for 1-hour shop pickup in Talegaon Dabhade.
            </p>

            {/* Prominent Search Bar */}
            <div className="pt-2">
              <form onSubmit={handleSearch} className="relative max-w-xl mx-auto lg:mx-0">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="What book or stationery do you need today?"
                  className="w-full pl-12 pr-32 py-4 rounded-2xl bg-white/95 text-slate-900 placeholder:text-slate-400 font-medium text-sm sm:text-base focus:outline-none focus:ring-4 focus:ring-amber-500/50 shadow-xl transition-all"
                />
                <Search className="w-5 h-5 text-slate-400 absolute left-4 top-4 sm:top-4.5" />
                <button
                  type="submit"
                  className="absolute right-2 top-2 bottom-2 px-6 bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-sm rounded-xl transition-all shadow-md flex items-center gap-1.5"
                >
                  <span>Search</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              {/* Quick Keywords Chips */}
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2 pt-3 text-xs">
                <span className="text-slate-400 flex items-center gap-1 font-medium">
                  <Tag className="w-3.5 h-3.5 text-amber-400" />
                  Popular:
                </span>
                {quickSearchTags.map((tag) => (
                  <button
                    key={tag.label}
                    onClick={() => navigate(`/products?q=${encodeURIComponent(tag.query)}`)}
                    className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-slate-200 hover:text-amber-300 transition-colors border border-white/5"
                  >
                    {tag.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Trust Highlights */}
            <div className="grid grid-cols-3 gap-4 pt-6 border-t border-slate-800/80 max-w-lg mx-auto lg:mx-0">
              <div className="text-center lg:text-left">
                <p className="text-xl sm:text-2xl font-bold font-serif text-amber-400">100%</p>
                <p className="text-xs text-slate-400">Genuine Books</p>
              </div>
              <div className="text-center lg:text-left">
                <p className="text-xl sm:text-2xl font-bold font-serif text-amber-400">₹499+</p>
                <p className="text-xs text-slate-400">Free Talegaon Delivery</p>
              </div>
              <div className="text-center lg:text-left">
                <p className="text-xl sm:text-2xl font-bold font-serif text-amber-400">7 Days</p>
                <p className="text-xs text-slate-400">Shop Open 9am-9:30pm</p>
              </div>
            </div>
          </div>

          {/* Hero Visual Card */}
          <div className="lg:col-span-5 relative">
            <div className="bg-gradient-to-tr from-slate-800 to-slate-700/80 p-6 sm:p-8 rounded-3xl border border-slate-700 shadow-2xl relative overflow-hidden">
              <div className="flex items-center justify-between pb-6 border-b border-slate-600/60">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                    <Store className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="font-serif font-bold text-white text-base">Visit Our Physical Shop</h3>
                    <p className="text-xs text-slate-300">Talegaon Dabhade, Pune</p>
                  </div>
                </div>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-400 bg-emerald-950/60 border border-emerald-800 px-2 py-0.5 rounded-full">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                  Open Today
                </span>
              </div>

              <div className="py-6 space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Station Road, Opposite Market, Talegaon Dabhade (5 mins walk from Talegaon Railway Station).
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-300">
                    Open All 7 Days: 9:00 AM – 9:30 PM
                  </p>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-slate-300">
                    Instant 1-Hour Store Pickup or Same-Day Home Delivery across Talegaon, Urse, Somatne & Vadgaon.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <Link
                  to="/products"
                  className="block w-full py-3 text-center bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-bold rounded-xl text-sm transition-all shadow-md"
                >
                  Browse Full Shop Inventory
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Categories Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-3">
          <div>
            <h2 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
              Browse by Category
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Find exactly what you or your child needs for school, college, or office.
            </p>
          </div>
          <Link
            to="/products"
            className="text-stationer-amber font-semibold text-sm hover:underline inline-flex items-center gap-1"
          >
            <span>View All Categories</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {categories.slice(0, 8).map((cat) => (
            <Link
              key={cat.id}
              to={`/products?category_slug=${cat.slug}`}
              className="group p-5 rounded-2xl bg-white border border-slate-200/80 hover:border-amber-400 hover:shadow-md transition-all flex flex-col justify-between h-40 relative overflow-hidden"
            >
              <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center group-hover:scale-110 transition-transform">
                <BookOpen className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-800 group-hover:text-amber-700 text-sm sm:text-base leading-snug">
                  {cat.name}
                </h3>
                <p className="text-xs text-slate-400 capitalize mt-0.5">
                  {cat.category_type}
                </p>
              </div>
              <div className="absolute -bottom-6 -right-6 w-20 h-20 bg-amber-50 rounded-full opacity-50 group-hover:scale-150 transition-transform -z-0" />
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Books Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 uppercase tracking-wider mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Handpicked Selections</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
              Featured Books & Textbooks
            </h2>
          </div>
          <Link
            to="/products?featured=true"
            className="text-stationer-amber font-semibold text-sm hover:underline flex items-center gap-1"
          >
            <span>See More</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-80 bg-slate-200 animate-pulse rounded-2xl" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
            {featuredProducts.slice(0, 8).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Special Offer Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl bg-gradient-to-r from-amber-600 via-amber-700 to-stationer-navy text-white p-8 sm:p-12 shadow-xl relative overflow-hidden">
          <div className="max-w-xl space-y-4 relative z-10">
            <span className="px-3 py-1 bg-white/20 rounded-full text-xs font-bold tracking-wider uppercase backdrop-blur-sm">
              Limited Period Offer
            </span>
            <h2 className="text-2xl sm:text-4xl font-serif font-black text-white">
              Get 10% Extra Off on Your Online Order
            </h2>
            <p className="text-sm sm:text-base text-amber-100 font-light">
              Use promo coupon code <strong className="text-white underline font-mono">WELCOME10</strong> during checkout on orders above ₹200.
            </p>
            <div className="pt-2">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-slate-900 font-bold text-sm hover:bg-slate-100 transition-colors shadow-lg"
              >
                <span>Shop School & Stationery</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
          <div className="absolute right-6 -bottom-10 opacity-15 pointer-events-none text-white">
            <BookOpen className="w-72 h-72" />
          </div>
        </div>
      </section>

      {/* Bestselling Products Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between mb-8">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 uppercase tracking-wider mb-1">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Student & Parent Favorites</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
              Bestselling Products
            </h2>
          </div>
          <Link
            to="/products?sort_by=bestseller"
            className="text-stationer-amber font-semibold text-sm hover:underline flex items-center gap-1"
          >
            <span>View All</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {bestsellerProducts.slice(0, 8).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </section>

      {/* Why Choose Chaitanya Stationers */}
      <section className="bg-slate-100/70 py-16 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-serif font-black text-slate-900">
              Why Talegaon Prefers Chaitanya Stationers
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Combining 15+ years of trusted local service with the ease of modern online ordering.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center font-bold">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-base text-slate-900">Authentic School Editions</h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Direct stock from Balbharati, NCERT, Navneet, and Target Publications. Guaranteed latest syllabus editions with no outdated material.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold">
                <Store className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-base text-slate-900">Flexible Delivery & Pickup</h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Choose doorstep delivery across Talegaon and nearby areas, or reserve online and pick up ready-packed packets from our shop without standing in line.
              </p>
            </div>

            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold">
                <Truck className="w-6 h-6" />
              </div>
              <h3 className="font-serif font-bold text-base text-slate-900">Secure Digital Payments</h3>
              <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                Instant UPI QR, Google Pay, PhonePe, and Card checkout backed by Razorpay. Zero hidden fees and instant order confirmations.
              </p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}
