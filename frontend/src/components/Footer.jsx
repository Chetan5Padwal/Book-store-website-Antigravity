import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, MapPin, Phone, Mail, Clock, MessageSquare, ShieldCheck, CreditCard } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-slate-900 text-slate-300 pt-14 pb-8 border-t-4 border-amber-500">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-slate-800">
          
          {/* Column 1: Store Overview */}
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-stationer-amber text-white flex items-center justify-center font-bold">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-serif font-bold text-white tracking-wide">
                  CHAITANYA STATIONERS
                </h3>
                <p className="text-xs text-amber-400 font-medium">Talegaon Dabhade, Pune</p>
              </div>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed">
              Your trusted neighborhood bookstore and educational stationery partner in Talegaon. 
              Stocking State Board, NCERT, CBSE, digests, art supplies, and school essentials.
            </p>
            <div className="flex items-center gap-2 pt-1 text-xs text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span>100% Genuine Books & Authorized Publications</span>
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-l-2 border-amber-500 pl-2">
              Quick Links
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/products?type=book" className="hover:text-amber-400 transition-colors">
                  School & College Textbooks
                </Link>
              </li>
              <li>
                <Link to="/products?type=stationery" className="hover:text-amber-400 transition-colors">
                  Notebooks & Office Stationery
                </Link>
              </li>
              <li>
                <Link to="/products?class=Class+10" className="hover:text-amber-400 transition-colors">
                  Class 10 SSC Question Banks
                </Link>
              </li>
              <li>
                <Link to="/products?featured=true" className="hover:text-amber-400 transition-colors">
                  Featured & Bestsellers
                </Link>
              </li>
              <li>
                <Link to="/orders" className="hover:text-amber-400 transition-colors">
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link to="/about" className="hover:text-amber-400 transition-colors">
                  About Our Shop
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Customer Care & Policies */}
          <div>
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-l-2 border-amber-500 pl-2">
              Customer Care & Policies
            </h4>
            <ul className="space-y-2.5 text-sm">
              <li>
                <Link to="/policies/privacy" className="hover:text-amber-400 transition-colors">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/policies/terms" className="hover:text-amber-400 transition-colors">
                  Terms & Conditions
                </Link>
              </li>
              <li>
                <Link to="/policies/refund" className="hover:text-amber-400 transition-colors">
                  Refund & Cancellation Policy
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-amber-400 transition-colors">
                  Store Pickup Directions
                </Link>
              </li>
              <li>
                <a 
                  href="https://wa.me/919822012345?text=Hello%20Chaitanya%20Stationers,%20I%20need%20assistance"
                  target="_blank" 
                  rel="noreferrer"
                  className="hover:text-emerald-400 flex items-center gap-1.5 transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-emerald-400" />
                  <span>WhatsApp Helpdesk</span>
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Contact & Shop Location */}
          <div className="space-y-3">
            <h4 className="text-white font-semibold text-sm uppercase tracking-wider mb-4 border-l-2 border-amber-500 pl-2">
              Visit Our Shop
            </h4>
            <div className="flex items-start gap-2.5 text-sm">
              <MapPin className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <p className="text-slate-300">
                Station Road, Near Railway Station, Talegaon Dabhade, Taluka Maval, Pune, Maharashtra 410506
              </p>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Phone className="w-4 h-4 text-amber-400 shrink-0" />
              <a href="tel:+919822012345" className="hover:text-white transition-colors">
                +91 98220 12345
              </a>
            </div>
            <div className="flex items-center gap-2.5 text-sm">
              <Mail className="w-4 h-4 text-amber-400 shrink-0" />
              <a href="mailto:chaitanyastationers.talegaon@gmail.com" className="hover:text-white transition-colors">
                chaitanyastationers.talegaon@gmail.com
              </a>
            </div>
            <div className="flex items-start gap-2.5 text-sm text-slate-400 pt-1">
              <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>Monday – Sunday: 9:00 AM – 9:30 PM (All 7 Days Open)</span>
            </div>
          </div>
        </div>

        {/* Bottom Bar: Payments & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <p>© {new Date().getFullYear()} Chaitanya Stationers, Talegaon. All rights reserved.</p>
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-slate-300">
              <CreditCard className="w-4 h-4 text-amber-400" />
              <span>Secure Digital Payments Powered by Razorpay:</span>
            </span>
            <span className="px-2 py-0.5 bg-slate-800 rounded text-slate-200 font-mono">UPI</span>
            <span className="px-2 py-0.5 bg-slate-800 rounded text-slate-200 font-mono">RuPay</span>
            <span className="px-2 py-0.5 bg-slate-800 rounded text-slate-200 font-mono">Cards</span>
            <span className="px-2 py-0.5 bg-slate-800 rounded text-slate-200 font-mono">NetBanking</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
