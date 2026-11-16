import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Trash2, Plus, Minus, ArrowRight, ShoppingBag, 
  Tag, ShieldCheck, ArrowLeft, Truck 
} from 'lucide-react';
import { useCart } from '../context/CartContext';
import { orderService } from '../services/api';

export default function CartPage() {
  const { cartItems, updateQuantity, removeFromCart, clearCart, subtotal } = useCart();
  const [couponCode, setCouponCode] = useState('');
  const [couponMsg, setCouponMsg] = useState(null);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [applying, setApplying] = useState(false);
  const navigate = useNavigate();

  const handleApplyCoupon = async (e) => {
    e.preventDefault();
    if (!couponCode.trim()) return;

    setApplying(true);
    setCouponMsg(null);
    try {
      const res = await orderService.applyCoupon({
        code: couponCode.trim(),
        subtotal: subtotal,
      });

      if (res.data.valid) {
        setDiscountAmount(res.data.discount_amount);
        setAppliedCoupon(res.data.code);
        setCouponMsg({ type: 'success', text: res.data.message });
      } else {
        setDiscountAmount(0);
        setAppliedCoupon('');
        setCouponMsg({ type: 'error', text: res.data.message });
      }
    } catch (err) {
      setCouponMsg({ type: 'error', text: 'Failed to apply coupon.' });
    } finally {
      setApplying(false);
    }
  };

  const freeDeliveryThreshold = 499;
  const isFreeDelivery = (subtotal - discountAmount) >= freeDeliveryThreshold;
  const deliveryCharge = isFreeDelivery ? 0 : 40;
  const finalPayable = Math.max(0, subtotal - discountAmount + deliveryCharge);

  if (cartItems.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-20 text-center space-y-4">
        <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
          <ShoppingBag className="w-10 h-10" />
        </div>
        <h2 className="text-2xl font-serif font-bold text-slate-800">Your Cart is Empty</h2>
        <p className="text-sm text-slate-500 max-w-md mx-auto">
          Explore school and college textbooks, digests, question banks, and stationery products from Chaitanya Stationers, Talegaon.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-stationer-navy text-white text-xs font-bold hover:bg-slate-800 transition-colors shadow-md"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Explore Shop Catalogue</span>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      
      <div>
        <h1 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 tracking-tight">
          Shopping Cart ({cartItems.length} items)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Review your selected books and stationery before proceeding to checkout.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Cart items list */}
        <div className="lg:col-span-8 space-y-4">
          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden">
            <div className="p-4 sm:p-6 divide-y divide-slate-100">
              {cartItems.map((item) => {
                const itemPrice = item.discounted_price && item.discounted_price > 0 ? item.discounted_price : item.price;
                const totalLinePrice = itemPrice * item.quantity;

                return (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                        <img
                          src={item.image_url || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80'}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <Link
                          to={`/products/${item.slug || item.id}`}
                          className="text-sm font-bold text-slate-800 hover:text-amber-600 truncate block"
                          title={item.title}
                        >
                          {item.title}
                        </Link>
                        <p className="text-xs text-slate-500 capitalize mt-0.5">{item.product_type}</p>
                        <p className="text-xs font-semibold text-amber-700 mt-1">₹{itemPrice.toFixed(0)} each</p>
                      </div>
                    </div>

                    {/* Quantity controls and Line total */}
                    <div className="flex items-center justify-between sm:justify-end gap-6 w-full sm:w-auto">
                      <div className="flex items-center border border-slate-300 rounded-xl bg-slate-50">
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity - 1)}
                          className="p-1.5 text-slate-600 hover:text-slate-900"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-3 text-xs font-bold text-slate-800 min-w-[28px] text-center">
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.id, item.quantity + 1)}
                          className="p-1.5 text-slate-600 hover:text-slate-900"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="text-right min-w-[70px]">
                        <p className="text-sm font-serif font-black text-slate-900">
                          ₹{totalLinePrice.toFixed(0)}
                        </p>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.id)}
                        className="text-slate-400 hover:text-rose-600 transition-colors p-1"
                        title="Remove"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <Link
                to="/products"
                className="text-xs font-semibold text-slate-600 hover:text-amber-600 flex items-center gap-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Continue Shopping</span>
              </Link>
              <button
                onClick={clearCart}
                className="text-xs text-rose-600 hover:underline font-medium"
              >
                Clear Cart
              </button>
            </div>
          </div>
        </div>

        {/* Order Summary & Coupon box */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
            <h2 className="font-serif font-bold text-slate-900 text-lg">Order Summary</h2>

            {/* Coupon Code input */}
            <form onSubmit={handleApplyCoupon} className="space-y-2">
              <div className="relative">
                <input
                  type="text"
                  placeholder="Promo Code (e.g. WELCOME10)"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  className="w-full pl-9 pr-20 py-2.5 rounded-xl border border-slate-300 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <Tag className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <button
                  type="submit"
                  disabled={applying}
                  className="absolute right-1.5 top-1.5 px-3 py-1 bg-stationer-navy hover:bg-slate-800 text-white font-medium text-xs rounded-lg transition-colors"
                >
                  {applying ? '...' : 'Apply'}
                </button>
              </div>

              {couponMsg && (
                <p className={`text-xs ${couponMsg.type === 'success' ? 'text-emerald-600 font-semibold' : 'text-rose-600'}`}>
                  {couponMsg.text}
                </p>
              )}
            </form>

            {/* Price Breakdown */}
            <div className="space-y-2.5 pt-3 border-t border-slate-100 text-xs sm:text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Items Subtotal</span>
                <span className="font-semibold text-slate-800">₹{subtotal.toFixed(2)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-600 font-semibold">
                  <span>Coupon Discount ({appliedCoupon})</span>
                  <span>- ₹{discountAmount.toFixed(2)}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-600">
                <span>Delivery Charge (Home Delivery)</span>
                <span>
                  {isFreeDelivery ? (
                    <span className="text-emerald-600 font-bold">FREE</span>
                  ) : (
                    <span>₹{deliveryCharge.toFixed(2)}</span>
                  )}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-between items-baseline">
                <span className="font-serif font-bold text-slate-900 text-base">Estimated Total</span>
                <span className="font-serif font-black text-2xl text-stationer-navy">
                  ₹{finalPayable.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Free Delivery Meter */}
            {!isFreeDelivery && (
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
                <Truck className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  Add <strong>₹{(freeDeliveryThreshold - (subtotal - discountAmount)).toFixed(0)}</strong> more to get Free Home Delivery!
                </span>
              </div>
            )}

            {/* Checkout CTA */}
            <button
              onClick={() => navigate('/checkout', { state: { couponCode: appliedCoupon } })}
              className="w-full py-3.5 px-4 rounded-xl bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <div className="flex items-center justify-center gap-2 text-xs text-slate-400 pt-1">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Razorpay 100% Secure Checkout</span>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
