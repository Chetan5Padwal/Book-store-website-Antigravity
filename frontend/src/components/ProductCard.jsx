import React from 'react';
import { Link } from 'react-router-dom';
import { ShoppingCart, Check, BookOpen, AlertCircle } from 'lucide-react';
import { useCart } from '../context/CartContext';

export default function ProductCard({ product }) {
  const { addToCart, cartItems } = useCart();

  const currentPrice = product.discounted_price && product.discounted_price > 0 
    ? product.discounted_price 
    : product.price;

  const hasDiscount = product.discounted_price && product.discounted_price < product.price;
  const discountPercent = hasDiscount 
    ? Math.round(((product.price - product.discounted_price) / product.price) * 100) 
    : 0;

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = product.stock_quantity > 0 && product.stock_quantity <= (product.low_stock_threshold || 5);

  const cartItem = cartItems.find((item) => item.id === product.id);
  const inCartQty = cartItem ? cartItem.quantity : 0;

  return (
    <div className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden flex flex-col h-full book-card-shadow group relative">
      
      {/* Badges Overlay */}
      <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5 items-start">
        {hasDiscount && (
          <span className="bg-rose-600 text-white font-bold text-[11px] px-2.5 py-1 rounded-full shadow-sm tracking-wide">
            {discountPercent}% OFF
          </span>
        )}
        {product.is_bestseller && (
          <span className="bg-amber-500 text-slate-900 font-bold text-[10px] px-2 py-0.5 rounded-full shadow-sm tracking-wide uppercase">
            Bestseller
          </span>
        )}
      </div>

      {/* Product Image container */}
      <Link 
        to={`/products/${product.slug || product.id}`}
        className="block relative pt-[75%] bg-slate-100 overflow-hidden"
      >
        {product.image_url ? (
          <img
            src={product.image_url}
            alt={product.title}
            className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80';
            }}
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-slate-100 to-amber-50 text-slate-400">
            <BookOpen className="w-12 h-12 stroke-[1.5]" />
          </div>
        )}
      </Link>

      {/* Card Details */}
      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          {/* Metadata Chips: Class & Subject */}
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            {product.educational_class && (
              <span className="text-[11px] font-semibold text-stationer-navy bg-slate-100 px-2 py-0.5 rounded-md">
                {product.educational_class}
              </span>
            )}
            {product.subject && (
              <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md">
                {product.subject}
              </span>
            )}
            <span className="text-[11px] font-medium text-slate-500 ml-auto capitalize">
              {product.product_type}
            </span>
          </div>

          {/* Title */}
          <Link
            to={`/products/${product.slug || product.id}`}
            className="block text-sm font-bold text-slate-800 hover:text-amber-600 transition-colors line-clamp-2 leading-snug"
            title={product.title}
          >
            {product.title}
          </Link>

          {/* Author / Publisher */}
          {(product.author || product.publisher) && (
            <p className="text-xs text-slate-500 mt-1 truncate">
              {product.author ? `By ${product.author}` : product.publisher}
            </p>
          )}
        </div>

        {/* Pricing & Stock status */}
        <div className="pt-2 border-t border-slate-100 space-y-2.5">
          <div className="flex items-baseline justify-between">
            <div className="flex items-baseline gap-2">
              <span className="text-lg font-bold text-slate-900 font-serif">
                ₹{currentPrice.toFixed(0)}
              </span>
              {hasDiscount && (
                <span className="text-xs text-slate-400 line-through">
                  ₹{product.price.toFixed(0)}
                </span>
              )}
            </div>

            {/* Stock indicator */}
            {isOutOfStock ? (
              <span className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Out of stock
              </span>
            ) : isLowStock ? (
              <span className="text-[11px] font-semibold text-amber-600">
                Only {product.stock_quantity} left
              </span>
            ) : (
              <span className="text-[11px] font-medium text-emerald-600 flex items-center gap-0.5">
                <Check className="w-3 h-3" /> In stock
              </span>
            )}
          </div>

          {/* Add to Cart button */}
          <button
            onClick={() => addToCart(product, 1)}
            disabled={isOutOfStock}
            className={`w-full py-2 px-3 rounded-xl font-medium text-xs flex items-center justify-center gap-2 transition-all shadow-sm ${
              isOutOfStock
                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                : inCartQty > 0
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-stationer-navy hover:bg-slate-800 text-white hover:shadow-md'
            }`}
          >
            <ShoppingCart className="w-3.5 h-3.5" />
            <span>
              {isOutOfStock 
                ? 'Unavailable' 
                : inCartQty > 0 
                ? `In Cart (${inCartQty}) + Add` 
                : 'Add to Cart'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
