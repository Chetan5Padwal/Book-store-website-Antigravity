import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Search, ShoppingCart, User, Menu, X, BookOpen, 
  MapPin, Phone, ShieldCheck, ChevronDown, LogOut, Truck 
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function Navbar() {
  const [searchTerm, setSearchTerm] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const { user, isAuthenticated, isAdmin, isDelivery, logout } = useAuth();
  const { totalItemCount, setIsCartOpen } = useCart();
  const navigate = useNavigate();

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/products?q=${encodeURIComponent(searchTerm.trim())}`);
      setMobileMenuOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white shadow-sm border-b border-slate-200">
      {/* Top Banner / Store Notice */}
      <div className="bg-stationer-navy text-slate-100 px-4 py-1.5 text-xs sm:text-sm font-medium">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-1">
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>F-1, Shrirang Vihar, Talegaon Dabhade, Pune (Open 7 Days: 9 AM - 9:30 PM)</span>
          </div>
          <div className="flex items-center gap-4 text-slate-300">
            <span className="hidden md:inline">🚚 Free Delivery above ₹499 in Talegaon & PCMC</span>
            <a href="tel:+917840973494" className="flex items-center gap-1 hover:text-amber-400">
              <Phone className="w-3 h-3 text-amber-400" />
              <span>+91 78409 73494</span>
            </a>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20 gap-4">
          
          {/* Brand Logo & Name */}
          <Link to="/" className="flex items-center gap-3 shrink-0 group">
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-stationer-navy to-slate-800 flex items-center justify-center text-amber-400 shadow-md group-hover:scale-105 transition-transform">
              <BookOpen className="w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xl sm:text-2xl font-serif font-black tracking-tight text-stationer-navy">
                  CHETAN
                </span>
                <span className="text-xl sm:text-2xl font-sans font-bold text-stationer-amber">
                  STATIONERS
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium tracking-wide">
                Talegaon Dabhade • Books & Stationery
              </p>
            </div>
          </Link>

          {/* Search Bar - Desktop */}
          <div className="hidden md:flex flex-1 max-w-xl mx-4">
            <form onSubmit={handleSearchSubmit} className="relative w-full">
              <input
                type="text"
                placeholder="Search Class 10 Math, NCERT Science, Notebooks, Pens..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-11 pr-24 py-2.5 rounded-full border border-slate-300 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 focus:bg-white transition-all shadow-inner"
              />
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
              <button
                type="submit"
                className="absolute right-1.5 top-1.5 px-4 py-1.5 bg-stationer-amber hover:bg-stationer-gold text-white font-medium text-xs rounded-full transition-colors shadow-sm"
              >
                Search
              </button>
            </form>
          </div>

          {/* Action Icons */}
          <div className="flex items-center gap-2 sm:gap-4">
            {/* Cart Trigger */}
            <button
              onClick={() => setIsCartOpen(true)}
              className="relative p-2.5 rounded-full text-slate-700 hover:text-stationer-navy hover:bg-slate-100 transition-colors"
              title="View Shopping Cart"
            >
              <ShoppingCart className="w-6 h-6" />
              {totalItemCount > 0 && (
                <span className="absolute top-1 right-1 w-5 h-5 bg-amber-600 text-white text-xs font-bold rounded-full flex items-center justify-center animate-pulse shadow-sm">
                  {totalItemCount}
                </span>
              )}
            </button>

            {/* Auth Dropdown / Button */}
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 py-1.5 px-3 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-medium transition-colors"
                >
                  <div className="w-7 h-7 rounded-full bg-stationer-navy text-white text-xs flex items-center justify-center font-bold">
                    {user?.full_name?.charAt(0).toUpperCase() || 'U'}
                  </div>
                  <span className="hidden lg:inline max-w-[120px] truncate">{user?.full_name}</span>
                  <ChevronDown className="w-4 h-4 text-slate-500" />
                </button>

                {userDropdownOpen && (
                  <div 
                    className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-100 py-2 z-50 animate-in fade-in slide-in-from-top-2"
                    onMouseLeave={() => setUserDropdownOpen(false)}
                  >
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-400">Signed in as</p>
                      <p className="text-sm font-bold text-slate-800 truncate">{user?.email}</p>
                      {isAdmin && (
                        <span className="inline-block mt-1 px-2 py-0.5 bg-amber-100 text-amber-800 text-[10px] font-bold rounded-full uppercase">
                          Shop Admin
                        </span>
                      )}
                      {isDelivery && (
                        <span className="inline-block mt-1 px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full uppercase">
                          Delivery Partner
                        </span>
                      )}
                    </div>

                    {isAdmin && (
                      <Link
                        to="/admin"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-stationer-navy font-semibold hover:bg-amber-50"
                      >
                        <ShieldCheck className="w-4 h-4 text-amber-600" />
                        Admin Dashboard
                      </Link>
                    )}

                    {(isDelivery || isAdmin) && (
                      <Link
                        to="/delivery"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-sm text-emerald-700 font-semibold hover:bg-emerald-50"
                      >
                        <Truck className="w-4 h-4 text-emerald-600" />
                        Delivery Portal
                      </Link>
                    )}

                    <Link
                      to="/profile"
                      onClick={() => setUserDropdownOpen(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      My Profile & Addresses
                    </Link>

                    <Link
                      to="/orders"
                      onClick={() => setUserDropdownOpen(false)}
                      className="block px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      My Orders & Tracking
                    </Link>

                    <button
                      onClick={() => {
                        setUserDropdownOpen(false);
                        logout();
                        navigate('/');
                      }}
                      className="w-full text-left flex items-center gap-2 px-4 py-2 text-sm text-red-600 hover:bg-red-50 border-t border-slate-100 mt-1"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden sm:flex items-center gap-1.5 px-4 py-2 rounded-full border border-stationer-navy text-stationer-navy hover:bg-stationer-navy hover:text-white font-medium text-sm transition-all shadow-sm"
              >
                <User className="w-4 h-4" />
                <span>Login</span>
              </Link>
            )}

            {/* Mobile menu toggle */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>

        {/* Search Bar - Mobile View */}
        <div className="md:hidden pb-3">
          <form onSubmit={handleSearchSubmit} className="relative w-full">
            <input
              type="text"
              placeholder="Search books, NCERT, stationery..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-20 py-2 rounded-full border border-slate-300 bg-slate-50 text-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-2.5" />
            <button
              type="submit"
              className="absolute right-1 top-1 px-3 py-1 bg-stationer-amber text-white font-medium text-xs rounded-full"
            >
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Navigation Sub-bar */}
      <nav className="hidden md:block bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <ul className="flex items-center space-x-8 text-sm font-medium text-slate-700 py-2.5">
            <li>
              <Link to="/" className="hover:text-stationer-amber transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/products?type=book" className="hover:text-stationer-amber transition-colors">
                Books & Textbooks
              </Link>
            </li>
            <li>
              <Link to="/products?type=stationery" className="hover:text-stationer-amber transition-colors">
                Stationery & School Supplies
              </Link>
            </li>
            <li>
              <Link to="/products?class=Class+10" className="text-amber-700 font-semibold hover:text-amber-800 transition-colors">
                SSC Class 10 Corner
              </Link>
            </li>
            <li>
              <Link to="/products?featured=true" className="hover:text-stationer-amber transition-colors">
                Featured Products
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-stationer-amber transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-stationer-amber transition-colors">
                Contact & Shop Location
              </Link>
            </li>
          </ul>
        </div>
      </nav>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-t border-slate-200 px-4 pt-3 pb-6 space-y-3">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-slate-800 border-b border-slate-100"
          >
            Home
          </Link>
          <Link
            to="/products?type=book"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-slate-800 border-b border-slate-100"
          >
            Books & Textbooks
          </Link>
          <Link
            to="/products?type=stationery"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-slate-800 border-b border-slate-100"
          >
            Stationery & Office Supplies
          </Link>
          <Link
            to="/products?class=Class+10"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-semibold text-amber-700 border-b border-slate-100"
          >
            SSC Class 10 Books & Guides
          </Link>
          <Link
            to="/about"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-slate-800 border-b border-slate-100"
          >
            About Chetan Stationers
          </Link>
          <Link
            to="/contact"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-base font-medium text-slate-800 border-b border-slate-100"
          >
            Contact & Location (Talegaon)
          </Link>
          {(isDelivery || isAdmin) && (
            <Link
              to="/delivery"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 py-2 text-base font-bold text-emerald-700 border-b border-slate-100"
            >
              <Truck className="w-4 h-4" />
              Delivery Boy Portal
            </Link>
          )}
          {isAdmin && (
            <Link
              to="/admin"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-2 py-2 text-base font-bold text-amber-700 border-b border-slate-100"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Dashboard
            </Link>
          )}
          {!isAuthenticated && (
            <div className="pt-2 flex gap-2">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-lg bg-stationer-navy text-white font-medium text-sm"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-lg border border-slate-300 text-slate-800 font-medium text-sm"
              >
                Register
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
