import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, MapPin, Award, Users, CheckCircle2, ArrowRight } from 'lucide-react';

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      
      {/* Hero Section */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold uppercase tracking-wider">
          <BookOpen className="w-3.5 h-3.5" />
          <span>Talegaon Dabhade's Trusted Bookstore</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-serif font-black text-slate-900 tracking-tight">
          Empowering Learners, Students & Readers Since 2010
        </h1>
        <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-light">
          Chaitanya Stationers has been the cornerstone of educational materials, school supplies, and genuine textbooks in Talegaon Dabhade, Pune.
        </p>
      </div>

      {/* Story & Location */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
        <div className="space-y-5 text-sm text-slate-600 leading-relaxed">
          <h2 className="text-2xl font-serif font-bold text-slate-900">
            From a Neighborhood Shop to a Modern E-Commerce Destination
          </h2>
          <p>
            Located conveniently on Station Road near Talegaon Railway Station, <strong>Chaitanya Stationers</strong> was established with a singular mission: ensuring every student, teacher, and reader in Talegaon, Maval, and nearby towns has prompt access to genuine educational books at affordable prices.
          </p>
          <p>
            Over the last decade, we have built strong relationships with premier publishers including Maharashtra State Bureau of Textbook Production (Balbharati), NCERT, Navneet, Target Publications, Classmate, Kokuyo Camlin, and Doms.
          </p>
          <p>
            With this modern e-commerce platform, we are bringing our entire shop inventory online. Parents can now search for specific class textbooks, order digests, and restock notebooks from home with secure Razorpay UPI payments and guaranteed fast delivery or zero-wait store pickup.
          </p>

          <div className="pt-2">
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 text-stationer-amber font-bold text-xs uppercase tracking-wider hover:underline"
            >
              <span>View Shop Location & Directions</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>

        <div className="bg-gradient-to-tr from-slate-900 to-stationer-navy p-8 rounded-3xl text-white shadow-xl space-y-6">
          <h3 className="font-serif font-bold text-xl text-amber-400">Our Core Commitments</h3>
          
          <div className="space-y-4 text-xs sm:text-sm">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-white">100% Genuine Publications</strong>
                <span className="text-slate-300">We never deal with unauthorized photocopies or pirated books. Only authorized latest syllabus prints.</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-white">Fair Pricing & Student Discounts</strong>
                <span className="text-slate-300">Consistent discounts on MRP for digests, notebooks, and writing materials to support families.</span>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <strong className="block text-white">Local Community First</strong>
                <span className="text-slate-300">Fast customer service, WhatsApp helpline for urgent curriculum enquiries, and friendly in-store assistance.</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm">
          <p className="text-3xl font-serif font-black text-stationer-navy">15+</p>
          <p className="text-xs text-slate-500 mt-1 font-medium">Years Serving Talegaon</p>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm">
          <p className="text-3xl font-serif font-black text-stationer-amber">10,000+</p>
          <p className="text-xs text-slate-500 mt-1 font-medium">Books & Supplies Sold</p>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm">
          <p className="text-3xl font-serif font-black text-emerald-600">50+</p>
          <p className="text-xs text-slate-500 mt-1 font-medium">Schools & Colleges Partnered</p>
        </div>
        <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-sm">
          <p className="text-3xl font-serif font-black text-stationer-navy">7 Days</p>
          <p className="text-xs text-slate-500 mt-1 font-medium">Weekly Open Shop</p>
        </div>
      </div>

    </div>
  );
}
