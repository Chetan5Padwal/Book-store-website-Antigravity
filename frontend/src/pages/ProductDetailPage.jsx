import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ShoppingCart, Star, ShieldCheck, Truck, Store, 
  Check, AlertCircle, ArrowLeft, BookOpen, Share2 
} from 'lucide-react';
import { productService, reviewService } from '../services/api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';

export default function ProductDetailPage() {
  const { identifier } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [quantity, setQuantity] = useState(1);
  const [reviews, setReviews] = useState([]);
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState('');
  const [reviewerName, setReviewerName] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const { addToCart, cartItems } = useCart();
  const { user } = useAuth();

  useEffect(() => {
    const fetchDetail = async () => {
      setLoading(true);
      try {
        const res = await productService.getProductDetail(identifier);
        setProduct(res.data);
        setReviews(res.data.reviews || []);
        if (user) {
          setReviewerName(user.full_name);
        }
      } catch (err) {
        console.error('Failed to load product detail:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchDetail();
  }, [identifier, user]);

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    setSubmittingReview(true);
    try {
      const res = await reviewService.addReview(product.id, {
        rating: newRating,
        comment: newComment.trim(),
        customer_name: reviewerName || (user?.full_name || 'Talegaon Customer'),
      });
      setReviews([res.data, ...reviews]);
      setNewComment('');
      setReviewSuccess(true);
      setTimeout(() => setReviewSuccess(false), 4000);
    } catch (err) {
      console.error('Failed to post review:', err);
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-16 text-center">
        <div className="w-12 h-12 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-sm text-slate-500 font-medium">Loading product details from Chaitanya Stationers...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-rose-500 mx-auto" />
        <h2 className="text-xl font-bold font-serif text-slate-800">Product Not Found</h2>
        <p className="text-sm text-slate-500">
          The requested book or item is currently not available in our shop catalogue.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-stationer-navy text-white text-xs font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Catalogue</span>
        </Link>
      </div>
    );
  }

  const effectivePrice = product.discounted_price && product.discounted_price > 0
    ? product.discounted_price
    : product.price;

  const hasDiscount = product.discounted_price && product.discounted_price < product.price;
  const savings = hasDiscount ? (product.price - product.discounted_price) : 0;
  const isOutOfStock = product.stock_quantity <= 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
      
      {/* Back button */}
      <Link
        to="/products"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-amber-600 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Catalogue</span>
      </Link>

      {/* Main Product Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 bg-white p-6 sm:p-10 rounded-3xl border border-slate-200/80 shadow-sm">
        
        {/* Left: Product Image */}
        <div className="lg:col-span-5">
          <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 shadow-inner">
            <img
              src={product.image_url || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80'}
              alt={product.title}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600&auto=format&fit=crop&q=80';
              }}
            />
            {hasDiscount && (
              <span className="absolute top-4 left-4 bg-rose-600 text-white font-bold text-xs px-3 py-1.5 rounded-full shadow-md">
                SAVE ₹{savings.toFixed(0)}
              </span>
            )}
          </div>
        </div>

        {/* Right: Details & Buying Box */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            
            {/* Category and Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-md text-xs font-bold bg-stationer-navy text-white capitalize">
                {product.product_type}
              </span>
              {product.educational_class && (
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-100 text-amber-900">
                  {product.educational_class}
                </span>
              )}
              {product.subject && (
                <span className="px-2.5 py-1 rounded-md text-xs font-semibold bg-slate-100 text-slate-700">
                  {product.subject}
                </span>
              )}
              {product.language && (
                <span className="px-2.5 py-1 rounded-md text-xs font-medium text-slate-500 border border-slate-200">
                  {product.language} Medium
                </span>
              )}
            </div>

            {/* Title */}
            <h1 className="text-2xl sm:text-3xl font-serif font-black text-slate-900 leading-snug">
              {product.title}
            </h1>

            {/* Author / Publisher */}
            {(product.author || product.publisher) && (
              <p className="text-sm text-slate-600">
                {product.author && <span>By <strong className="text-slate-800">{product.author}</strong></span>}
                {product.author && product.publisher && <span className="mx-2">•</span>}
                {product.publisher && <span>Published by <strong className="text-slate-800">{product.publisher}</strong></span>}
              </p>
            )}

            {/* Pricing Section */}
            <div className="flex items-baseline gap-3 pt-2">
              <span className="text-3xl font-serif font-black text-slate-900">
                ₹{effectivePrice.toFixed(0)}
              </span>
              {hasDiscount && (
                <span className="text-base text-slate-400 line-through">
                  MRP ₹{product.price.toFixed(0)}
                </span>
              )}
              {hasDiscount && (
                <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-md">
                  Save {Math.round((savings / product.price) * 100)}%
                </span>
              )}
            </div>

            {/* Inventory Stock Indicator */}
            <div className="pt-1">
              {isOutOfStock ? (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold">
                  <AlertCircle className="w-4 h-4" />
                  <span>Currently Out of Stock at Talegaon Shop</span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-semibold">
                  <Check className="w-4 h-4" />
                  <span>Available in Stock ({product.stock_quantity} units ready for immediate order)</span>
                </div>
              )}
            </div>

            {/* Quantity Selector & Add to Cart */}
            <div className="pt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <div className="flex items-center border border-slate-300 rounded-xl overflow-hidden bg-slate-50 w-fit">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={isOutOfStock}
                  className="px-4 py-3 text-slate-600 hover:bg-slate-200 disabled:opacity-50 text-sm font-bold"
                >
                  -
                </button>
                <span className="px-4 py-3 text-sm font-bold text-slate-800 min-w-[40px] text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock_quantity || 10, q + 1))}
                  disabled={isOutOfStock || quantity >= product.stock_quantity}
                  className="px-4 py-3 text-slate-600 hover:bg-slate-200 disabled:opacity-50 text-sm font-bold"
                >
                  +
                </button>
              </div>

              <button
                onClick={() => addToCart(product, quantity)}
                disabled={isOutOfStock}
                className={`flex-1 py-3.5 px-6 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all ${
                  isOutOfStock
                    ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                    : 'bg-stationer-amber hover:bg-stationer-gold text-white hover:shadow-lg'
                }`}
              >
                <ShoppingCart className="w-4 h-4" />
                <span>{isOutOfStock ? 'Out of Stock' : `Add ${quantity} to Cart`}</span>
              </button>
            </div>

            {/* Shop Fulfilment Badges */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-6 border-t border-slate-100 text-xs">
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50">
                <Store className="w-4 h-4 text-stationer-navy shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-800 block">Talegaon Store Pickup</strong>
                  <span className="text-slate-500">Pick up ready order in 1 hour with ₹0 delivery charge.</span>
                </div>
              </div>
              <div className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50">
                <Truck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-slate-800 block">Home Delivery</strong>
                  <span className="text-slate-500">Free delivery over ₹499 in Talegaon & Maval region.</span>
                </div>
              </div>
            </div>

          </div>

          {/* Book Metadata Specification Table */}
          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              Product Specifications
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-y-2 text-xs">
              {product.isbn && (
                <div>
                  <span className="text-slate-400 block">ISBN:</span>
                  <span className="font-mono text-slate-700">{product.isbn}</span>
                </div>
              )}
              {product.sku && (
                <div>
                  <span className="text-slate-400 block">SKU:</span>
                  <span className="font-mono text-slate-700">{product.sku}</span>
                </div>
              )}
              {product.educational_class && (
                <div>
                  <span className="text-slate-400 block">Board / Standard:</span>
                  <span className="text-slate-700">{product.educational_class}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Description Section */}
      {product.description && (
        <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-3">
          <h2 className="text-lg font-serif font-bold text-slate-900">Book & Product Description</h2>
          <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
            {product.description}
          </p>
        </div>
      )}

      {/* Reviews & Ratings Section */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-sm space-y-8">
        <div>
          <h2 className="text-xl font-serif font-bold text-slate-900">
            Customer Reviews & Ratings ({reviews.length})
          </h2>
          <p className="text-xs text-slate-500 mt-1">Verified feedback from Talegaon readers and parents.</p>
        </div>

        {/* Write review form */}
        <form onSubmit={handleReviewSubmit} className="bg-slate-50 p-5 rounded-2xl border border-slate-200 space-y-3">
          <h3 className="text-sm font-bold text-slate-800">Leave a Review</h3>
          
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-600 font-medium">Your Rating:</span>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setNewRating(star)}
                  className="p-1 text-amber-500 hover:scale-110 transition-transform"
                >
                  <Star className={`w-5 h-5 ${star <= newRating ? 'fill-amber-400' : 'stroke-slate-300'}`} />
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Your Name (e.g., Rajesh Patil)"
              value={reviewerName}
              onChange={(e) => setReviewerName(e.target.value)}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <textarea
            placeholder="Share your experience with this book or stationery product..."
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            rows={3}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500"
            required
          />

          {reviewSuccess && (
            <p className="text-xs text-emerald-600 font-semibold">
              Thank you! Your review has been added.
            </p>
          )}

          <button
            type="submit"
            disabled={submittingReview}
            className="px-5 py-2 rounded-xl bg-stationer-navy text-white font-semibold text-xs hover:bg-slate-800 transition-colors shadow-sm"
          >
            {submittingReview ? 'Submitting...' : 'Post Review'}
          </button>
        </form>

        {/* Existing Reviews list */}
        <div className="space-y-4">
          {reviews.length === 0 ? (
            <p className="text-xs text-slate-500 italic">No reviews yet. Be the first to review this product!</p>
          ) : (
            reviews.map((rev) => (
              <div key={rev.id} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50 space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-800">{rev.customer_name}</span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-800 font-semibold px-2 py-0.5 rounded-full">
                      Verified Purchase
                    </span>
                  </div>
                  <div className="flex items-center text-amber-500">
                    {[...Array(rev.rating)].map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                    ))}
                  </div>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{rev.comment}</p>
                <p className="text-[10px] text-slate-400">
                  {new Date(rev.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                </p>
              </div>
            ))
          )}
        </div>
      </div>

    </div>
  );
}
