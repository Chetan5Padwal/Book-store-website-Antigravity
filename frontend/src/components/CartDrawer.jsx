import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { X, Trash2, Plus, Minus, ShoppingBag, ArrowRight, Truck } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function CartDrawer() {
  const { cartItems, isCartOpen, setIsCartOpen, updateQuantity, removeFromCart, subtotal, totalItemCount } = useCart();
  const navigate = useNavigate();

  if (!isCartOpen) return null;

  const freeDeliveryThreshold = 499;
  const amountNeededForFreeDelivery = Math.max(0, freeDeliveryThreshold - subtotal);
  const progressPercent = Math.min(100, Math.round((subtotal / freeDeliveryThreshold) * 100));

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-white shadow-2xl flex flex-col">
          
          {/* Header */}
          <div className="px-6 py-5 bg-stationer-navy text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-amber-400" />
              <h2 className="text-lg font-bold font-serif">Your Shopping Cart</h2>
              <span className="text-xs bg-amber-500 text-slate-900 font-bold px-2 py-0.5 rounded-full">
                {totalItemCount}
              </span>
            </div>
            <button 
              onClick={() => setIsCartOpen(false)}
              className="p-1 rounded-lg text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free delivery progress bar */}
          <div className="bg-amber-50 px-6 py-3 border-b border-amber-200/60">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
              <Truck className="w-4 h-4 text-amber-600" />
              {amountNeededForFreeDelivery > 0 ? (
                <span>Add ₹{amountNeededForFreeDelivery.toFixed(0)} more for FREE Home Delivery!</span>
              ) : (
                <span className="text-emerald-700 font-bold">🎉 Congratulations! You have unlocked FREE Delivery!</span>
              )}
            </div>
            <div className="w-full bg-amber-200/80 rounded-full h-1.5 mt-2 overflow-hidden">
              <div 
                className={`h-full transition-all duration-300 ${amountNeededForFreeDelivery === 0 ? 'bg-emerald-600' : 'bg-amber-600'}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* Cart Item List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {cartItems.length === 0 ? (
              <div className="text-center py-16 space-y-4">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto text-slate-400">
                  <ShoppingBag className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-800">Your cart is empty</h3>
                  <p className="text-sm text-slate-500 mt-1">Discover textbooks, digests, and stationery from our Talegaon shop.</p>
                </div>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate('/products');
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stationer-navy text-white text-sm font-medium hover:bg-slate-800 transition-colors shadow-sm"
                >
                  Browse Catalogue
                </button>
              </div>
            ) : (
              cartItems.map((item) => {
                const price = item.discounted_price && item.discounted_price > 0 ? item.discounted_price : item.price;
                return (
                  <div key={item.id} className="flex gap-4 p-3 bg-slate-50 rounded-xl border border-slate-200/60 items-center">
                    {/* Thumbnail */}
                    <div className="w-16 h-16 rounded-lg bg-white overflow-hidden border border-slate-200 shrink-0">
                      <img 
                        src={item.image_url || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80'}
                        alt={item.title}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-xs font-bold text-slate-800 truncate" title={item.title}>
                        {item.title}
                      </h4>
                      <p className="text-xs text-amber-700 font-bold mt-0.5">
                        ₹{price.toFixed(0)}
                      </p>

                      {/* Quantity Controls */}
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex items-center border border-slate-300 rounded-lg bg-white">
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity - 1)}
                            className="p-1 text-slate-500 hover:text-slate-800"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2 text-xs font-bold text-slate-800">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.id, item.quantity + 1)}
                            className="p-1 text-slate-500 hover:text-slate-800"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <button
                          onClick={() => removeFromCart(item.id)}
                          className="p-1 text-slate-400 hover:text-rose-600 transition-colors ml-auto"
                          title="Remove item"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer & Checkout button */}
          {cartItems.length > 0 && (
            <div className="p-6 bg-slate-50 border-t border-slate-200 space-y-4">
              <div className="space-y-1.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-900">₹{subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Delivery Charges</span>
                  <span>
                    {subtotal >= freeDeliveryThreshold ? (
                      <span className="text-emerald-600 font-bold">FREE</span>
                    ) : (
                      'Calculated at checkout'
                    )}
                  </span>
                </div>
              </div>

              <div className="flex gap-2">
                <Link
                  to="/cart"
                  onClick={() => setIsCartOpen(false)}
                  className="flex-1 py-3 px-4 rounded-xl border border-slate-300 bg-white text-slate-800 font-semibold text-xs text-center hover:bg-slate-100 transition-colors"
                >
                  View Full Cart
                </Link>
                <button
                  onClick={() => {
                    setIsCartOpen(false);
                    navigate('/checkout');
                  }}
                  className="flex-1 py-3 px-4 rounded-xl bg-stationer-amber hover:bg-stationer-gold text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md hover:shadow-lg transition-all"
                >
                  <span>Checkout</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <p className="text-[11px] text-center text-slate-500">
                🏪 Or choose <strong className="text-stationer-navy">Free Store Pickup</strong> from our Talegaon shop!
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
