(function () {
  const TOKEN_KEY = 'rentloop_token';
  const USER_KEY = 'rentloop_user';

  function getToken() {
    return localStorage.getItem(TOKEN_KEY);
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY) || 'null');
    } catch (error) {
      return null;
    }
  }

  function saveSession(data) {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(USER_KEY, JSON.stringify(data.user));
  }

  function clearSession() {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  async function request(path, options) {
    const config = options || {};
    const headers = Object.assign({ Accept: 'application/json' }, config.headers || {});
    if (config.body && !(config.body instanceof FormData)) headers['Content-Type'] = 'application/json';
    const token = getToken();
    if (token) headers.Authorization = `Bearer ${token}`;

    let response;
    try {
      response = await fetch(`/api${path}`, Object.assign({}, config, { headers }));
    } catch (error) {
      throw new Error('Unable to reach RentLoop. Check that the server is running and try again.');
    }

    let payload = {};
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) payload = await response.json();
    if (!response.ok) {
      if (response.status === 401 && getToken()) clearSession();
      throw new Error(payload.message || `Request failed (${response.status}).`);
    }
    return payload;
  }

  function escapeHTML(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (char) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
    });
  }

  function safeImage(value) {
    const fallback = 'https://images.unsplash.com/photo-1494438639946-1ebd1d20bf85?auto=format&fit=crop&w=800&q=80';
    if (!value) return fallback;
    try {
      const url = new URL(value, window.location.origin);
      return ['https:', 'http:'].includes(url.protocol) ? url.href : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function formatMoney(value) {
    const amount = Number(value);
    return Number.isFinite(amount) ? new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(amount) : '$0.00';
  }

  window.RentLoop = { request, getToken, getUser, saveSession, clearSession, escapeHTML, safeImage, formatMoney };
})();
