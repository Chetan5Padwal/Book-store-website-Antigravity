import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('cs_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle 401 unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token if invalid
      if (localStorage.getItem('cs_token')) {
        localStorage.removeItem('cs_token');
        localStorage.removeItem('cs_user');
        window.dispatchEvent(new Event('auth-changed'));
      }
    }
    return Promise.reject(error);
  }
);

export const productService = {
  getProducts: (params) => api.get('/products', { params }),
  getProductDetail: (idOrSlug) => api.get(`/products/${idOrSlug}`),
  getFeatured: () => api.get('/products/featured'),
  getBestsellers: () => api.get('/products/bestsellers'),
  getCategories: (type) => api.get('/products/categories', { params: { category_type: type } }),
  getFilterOptions: (params) => api.get('/products/filter-options', { params }),
};

export const authService = {
  login: (credentials) => api.post('/auth/login', credentials),
  register: (userData) => api.post('/auth/register', userData),
  getMe: () => api.get('/auth/me'),
  getAddresses: () => api.get('/auth/addresses'),
  addAddress: (addressData) => api.post('/auth/addresses', addressData),
  deleteAddress: (id) => api.delete(`/auth/addresses/${id}`),
};

export const orderService = {
  createOrder: (orderData) => api.post('/orders', orderData),
  getMyOrders: () => api.get('/orders/my-orders'),
  getOrderById: (orderId) => api.get(`/orders/${orderId}`),
  cancelOrder: (orderId) => api.post(`/orders/${orderId}/cancel`),
  applyCoupon: (data) => api.post('/orders/apply-coupon', data),
};

export const paymentService = {
  getConfig: () => api.get('/payments/config'),
  createRazorpayOrder: (orderId) => api.post('/payments/razorpay-order', { order_id: orderId }),
  verifyPayment: (paymentData) => api.post('/payments/verify', paymentData),
};

export const adminService = {
  getAnalytics: () => api.get('/admin/analytics'),
  getProducts: (params) => api.get('/admin/products', { params }),
  createProduct: (data) => api.post('/admin/products', data),
  updateProduct: (id, data) => api.put(`/admin/products/${id}`, data),
  deleteProduct: (id) => api.delete(`/admin/products/${id}`),
  getLowStock: () => api.get('/admin/inventory/low-stock'),
  updateStock: (formData) => api.post('/admin/inventory/update-stock', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getOrders: (status) => api.get('/admin/orders', { params: { status_filter: status } }),
  updateOrderStatus: (orderId, data) => api.put(`/admin/orders/${orderId}/status`, data),
  deleteOrder: (orderId) => api.delete(`/admin/orders/${orderId}`),
  bulkDeleteOrders: (orderIds) => api.post('/admin/orders/bulk-delete', { order_ids: orderIds }),
  exportDailyOrdersExcel: (date) =>
    api.get('/admin/orders/export-daily-excel', {
      params: date ? { date } : {},
      responseType: 'blob',
    }),
  uploadImage: (formData) => api.post('/admin/upload-image', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  importInventory: (formData) => api.post('/admin/import-inventory', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  }),
  getCoupons: () => api.get('/admin/coupons'),
  createCoupon: (data) => api.post('/admin/coupons', data),
  deleteCoupon: (id) => api.delete(`/admin/coupons/${id}`),
  getDeliveryBoys: () => api.get('/admin/delivery-boys'),
  createDeliveryBoy: (data) => api.post('/admin/delivery-boys', data),
  removeDeliveryBoy: (id) => api.delete(`/admin/delivery-boys/${id}`),
};

export const deliveryService = {
  getOrders: (statusFilter = 'active') => api.get('/delivery/orders', { params: { status_filter: statusFilter } }),
  updateOrder: (orderId, data) => api.post(`/delivery/orders/${orderId}/update`, data),
  getOrderUpiQr: (orderId) => api.get(`/delivery/orders/${orderId}/upi-qr`, { responseType: 'blob' }),
  getOrderUpiQrStatus: (orderId) => api.get(`/delivery/orders/${orderId}/upi-qr-status`),
};

export const reviewService = {
  getReviews: (productId) => api.get(`/reviews/product/${productId}`),
  addReview: (productId, data) => api.post(`/reviews/product/${productId}`, data),
};

export const contactService = {
  getInfo: () => api.get('/contact/info'),
  sendMessage: (data) => api.post('/contact', data),
};

export default api;
