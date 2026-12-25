let csrfToken = null;
export const setCsrf = (t) => {
  csrfToken = t;
};

async function request(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(path, {
      method,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(method !== 'GET' && csrfToken ? { 'x-csrf-token': csrfToken } : {})
      },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('We couldn’t connect to the service. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = res.status >= 500
      ? 'We couldn’t complete your request. Please try again shortly.'
      : data.error || 'Your request could not be completed.';
    const err = new Error(message);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  content: () => request('/api/content'),
  paymentInfo: () => request('/api/payment-info'),
  contact: (payload) => request('/api/contact', { method: 'POST', body: payload }),
  newsletter: (payload) => request('/api/newsletter', { method: 'POST', body: payload }),
  products: () => request('/api/products'),
  yachts: (filters = {}) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== '' && value !== null && value !== undefined));
    const query = params.toString();
    return request(`/api/yachts${query ? `?${query}` : ''}`);
  },
  yacht: (slug) => request(`/api/yachts/${encodeURIComponent(slug)}`),
  yachtAvailability: (slug, params) => {
    const query = new URLSearchParams(params).toString();
    return request(`/api/yachts/${encodeURIComponent(slug)}/availability?${query}`);
  },
  yachtPolicies: () => request('/api/yachts/policies'),
  yachtDeals: () => request('/api/yacht-deals'),
  createYachtDeal: (payload) => request('/api/yacht-deals', { method: 'POST', body: payload }),
  reportYachtPayment: (id) => request(`/api/yacht-deals/${id}/report-payment`, { method: 'POST', body: {} }),
  yachtOffers: () => request('/api/yacht-offers'),
  createYachtOffer: (payload) => request('/api/yacht-offers', { method: 'POST', body: payload }),
  plans: () => request('/api/plans'),
  session: () => request('/api/auth/session'),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email) => request('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (payload) => request('/api/auth/reset-password', { method: 'POST', body: payload }),
  changePassword: (payload) => request('/api/auth/change-password', { method: 'POST', body: payload }),
  updateProfile: (payload) => request('/api/auth/profile', { method: 'PATCH', body: payload }),

  summary: () => request('/api/account/summary'),
  orders: () => request('/api/orders'),
  createOrder: (payload) => request('/api/orders', { method: 'POST', body: payload }),
  reportOrderPayment: (id) => request(`/api/orders/${id}/report-payment`, { method: 'POST', body: {} }),
  transactions: (params = '') => request(`/api/account/transactions${params}`),
  deposit: (payload) => request('/api/account/deposit', { method: 'POST', body: payload }),
  withdraw: (payload) => request('/api/account/withdraw', { method: 'POST', body: payload }),
  invest: (payload) => request('/api/account/invest', { method: 'POST', body: payload }),
  referral: () => request('/api/account/referral'),

  admin: {
    saveSection: (key, body) => request(`/api/admin/content/${key}`, { method: 'PUT', body }),
    submissions: (kind) => request(`/api/admin/submissions${kind ? `?kind=${kind}` : ''}`),
    products: () => request('/api/admin/products'),
    createProduct: (payload) => request('/api/admin/products', { method: 'POST', body: payload }),
    updateProduct: (id, payload) => request(`/api/admin/products/${id}`, { method: 'PUT', body: payload }),
    deleteProduct: (id) => request(`/api/admin/products/${id}`, { method: 'DELETE' }),
    uploadProductImage: (dataUrl) => request('/api/admin/product-images', { method: 'POST', body: { dataUrl } }),
    yachts: () => request('/api/admin/yachts'),
    createYacht: (payload) => request('/api/admin/yachts', { method: 'POST', body: payload }),
    updateYacht: (id, payload) => request(`/api/admin/yachts/${id}`, { method: 'PUT', body: payload }),
    deleteYacht: (id) => request(`/api/admin/yachts/${id}`, { method: 'DELETE' }),
    uploadYachtImage: (dataUrl) => request('/api/admin/yacht-images', { method: 'POST', body: { dataUrl } }),
    yachtDeals: () => request('/api/admin/yacht-deals'),
    confirmYachtPayment: (id) => request(`/api/admin/yacht-deals/${id}/confirm-payment`, { method: 'POST', body: {} }),
    updateYachtDeal: (id, payload) => request(`/api/admin/yacht-deals/${id}`, { method: 'PATCH', body: payload }),
    yachtOffers: () => request('/api/admin/yacht-offers'),
    updateYachtOffer: (id, payload) => request(`/api/admin/yacht-offers/${id}`, { method: 'PATCH', body: payload }),
    yachtSettings: () => request('/api/admin/yacht-settings'),
    updateYachtSettings: (payload) => request('/api/admin/yacht-settings', { method: 'PUT', body: payload }),
    updateBitcoinAddress: (address) => request('/api/admin/payment-info', { method: 'PUT', body: { address } }),
    orders: () => request('/api/admin/orders'),
    updateOrder: (id, payload) => request(`/api/admin/orders/${id}`, { method: 'PATCH', body: payload }),
    confirmOrderPayment: (id) => request(`/api/admin/orders/${id}/confirm-payment`, { method: 'POST', body: {} }),
    transactions: (status) => request(`/api/admin/transactions${status ? `?status=${status}` : ''}`),
    review: (id, payload) => request(`/api/admin/transactions/${id}/review`, { method: 'POST', body: payload }),
    users: () => request('/api/admin/users'),
    updateUser: (id, payload) => request(`/api/admin/users/${id}`, { method: 'PATCH', body: payload }),
    adjustBalance: (id, payload) => request(`/api/admin/users/${id}/adjust`, { method: 'POST', body: payload }),
    plans: () => request('/api/admin/plans'),
    createPlan: (payload) => request('/api/admin/plans', { method: 'POST', body: payload }),
    updatePlan: (id, payload) => request(`/api/admin/plans/${id}`, { method: 'PUT', body: payload }),
    deletePlan: (id) => request(`/api/admin/plans/${id}`, { method: 'DELETE' })
  }
};

export const money = (cents, currency = 'USD') => {
  const value = Number(cents || 0) / 100;
  const locale = currency === 'GBP' ? 'en-GB' : 'en-US';
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(value);
};
