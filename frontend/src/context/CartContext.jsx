import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext(null);

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(() => {
    try {
      const saved = localStorage.getItem('cs_cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    localStorage.setItem('cs_cart', JSON.stringify(cartItems));
  }, [cartItems]);

  const showNotification = (msg) => {
    setNotification(msg);
    setTimeout(() => {
      setNotification(null);
    }, 3000);
  };

  const addToCart = (product, quantity = 1) => {
    const qty = Math.max(1, parseInt(quantity, 10));
    setCartItems((prevItems) => {
      const existing = prevItems.find((item) => item.id === product.id);
      if (existing) {
        const newQty = existing.quantity + qty;
        if (product.stock_quantity && newQty > product.stock_quantity) {
          showNotification(`Maximum available stock is ${product.stock_quantity} units.`);
          return prevItems.map((item) =>
            item.id === product.id ? { ...item, quantity: product.stock_quantity } : item
          );
        }
        showNotification(`Updated quantity of "${product.title}" in cart.`);
        return prevItems.map((item) =>
          item.id === product.id ? { ...item, quantity: newQty } : item
        );
      } else {
        showNotification(`Added "${product.title}" to cart!`);
        return [
          ...prevItems,
          {
            id: product.id,
            title: product.title,
            slug: product.slug,
            product_type: product.product_type,
            price: product.price,
            discounted_price: product.discounted_price,
            image_url: product.image_url,
            stock_quantity: product.stock_quantity,
            quantity: qty,
          },
        ];
      }
    });
  };

  const updateQuantity = (productId, newQuantity) => {
    const qty = parseInt(newQuantity, 10);
    if (qty <= 0) {
      removeFromCart(productId);
      return;
    }

    setCartItems((prev) =>
      prev.map((item) => {
        if (item.id === productId) {
          if (item.stock_quantity && qty > item.stock_quantity) {
            showNotification(`Cannot exceed stock limit of ${item.stock_quantity}.`);
            return { ...item, quantity: item.stock_quantity };
          }
          return { ...item, quantity: qty };
        }
        return item;
      })
    );
  };

  const removeFromCart = (productId) => {
    setCartItems((prev) => prev.filter((item) => item.id !== productId));
    showNotification('Item removed from cart.');
  };

  const clearCart = () => {
    setCartItems([]);
    localStorage.removeItem('cs_cart');
  };

  const totalItemCount = cartItems.reduce((acc, item) => acc + item.quantity, 0);

  const subtotal = cartItems.reduce((acc, item) => {
    const priceToUse = item.discounted_price && item.discounted_price > 0 ? item.discounted_price : item.price;
    return acc + priceToUse * item.quantity;
  }, 0);

  const value = {
    cartItems,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalItemCount,
    subtotal: Math.round(subtotal * 100) / 100,
    notification,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
