import React from 'react';
import { useParams, Link } from 'react-router-dom';
import { ShieldCheck, FileText, RotateCcw } from 'lucide-react';

export default function PolicyPages() {
  const { policyType } = useParams();
  const current = policyType || 'privacy';

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Policy Selector Tabs */}
      <div className="flex border-b border-slate-200 gap-4 text-xs sm:text-sm font-semibold">
        <Link
          to="/policies/privacy"
          className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors ${
            current === 'privacy'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Privacy Policy</span>
        </Link>

        <Link
          to="/policies/terms"
          className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors ${
            current === 'terms'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Terms & Conditions</span>
        </Link>

        <Link
          to="/policies/refund"
          className={`pb-3 border-b-2 flex items-center gap-1.5 transition-colors ${
            current === 'refund'
              ? 'border-amber-600 text-amber-700'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <RotateCcw className="w-4 h-4" />
          <span>Refund & Cancellation Policy</span>
        </Link>
      </div>

      {/* Policy Contents */}
      <div className="bg-white p-6 sm:p-10 rounded-3xl border border-slate-200/80 shadow-sm prose prose-slate max-w-none text-xs sm:text-sm leading-relaxed space-y-6">
        
        {current === 'privacy' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-serif font-black text-slate-900">Privacy Policy</h1>
            <p className="text-slate-500">Last updated: November 2026</p>

            <p>
              Welcome to <strong>Chaitanya Stationers, Talegaon</strong>. We value your trust and are committed to protecting your personal information.
            </p>

            <h3 className="font-bold text-slate-800 text-base">1. Information We Collect</h3>
            <p>
              When you purchase books or stationery through our website, we collect your name, mobile number, email address, delivery address, and order history. We do not store your credit/debit card numbers or UPI PINs; all digital payments are securely processed by Razorpay.
            </p>

            <h3 className="font-bold text-slate-800 text-base">2. How We Use Your Data</h3>
            <p>
              Your data is solely used to process and deliver your orders, send order confirmation messages via SMS or WhatsApp, and provide customer support from our Talegaon shop.
            </p>

            <h3 className="font-bold text-slate-800 text-base">3. Data Security</h3>
            <p>
              We implement industry-standard cryptographic practices (bcrypt password hashing, JSON Web Tokens, and HTTPS SSL encryption) to ensure your data is safeguarded against unauthorized access.
            </p>
          </div>
        )}

        {current === 'terms' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-serif font-black text-slate-900">Terms and Conditions</h1>
            <p className="text-slate-500">Last updated: November 2026</p>

            <p>
              By accessing or purchasing from <strong>Chaitanya Stationers, Talegaon</strong>, you agree to comply with the terms and conditions outlined below.
            </p>

            <h3 className="font-bold text-slate-800 text-base">1. Product Pricing & Availability</h3>
            <p>
              All prices listed on our website are in Indian Rupees (INR) and include applicable taxes. We strive to maintain accurate inventory counts; however, in the rare event an item is out of stock in our physical shop, we will notify you immediately.
            </p>

            <h3 className="font-bold text-slate-800 text-base">2. Fulfilment and Store Pickups</h3>
            <p>
              Customers selecting "Store Pickup" can collect their orders from our Station Road, Talegaon shop by presenting the unique Order ID. Home deliveries are fulfilled across Talegaon and nearby Maval areas within 24-48 hours.
            </p>
          </div>
        )}

        {current === 'refund' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-serif font-black text-slate-900">Refund and Cancellation Policy</h1>
            <p className="text-slate-500">Last updated: November 2026</p>

            <h3 className="font-bold text-slate-800 text-base">1. Order Cancellation</h3>
            <p>
              Customers may cancel an order online anytime before it has been dispatched by the shop. Once cancelled, reserved inventory will be instantly restored to the catalogue, and any prepaid payment will be refunded via Razorpay to the original source method.
            </p>

            <h3 className="font-bold text-slate-800 text-base">2. Defective or Misprinted Books</h3>
            <p>
              If a textbook has missing pages, inverted binding, or publisher misprints, Chaitanya Stationers offers a <strong>7-Day Free Replacement</strong> at our Talegaon counter upon presentation of the book and order receipt.
            </p>

            <h3 className="font-bold text-slate-800 text-base">3. Refund Processing Time</h3>
            <p>
              Approved refunds via Razorpay are credited back to your bank account or UPI handle within 5 to 7 business days as per standard banking processing timelines.
            </p>
          </div>
        )}

      </div>

    </div>
  );
}
