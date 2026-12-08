(function () {
  const api = window.RentLoop;
  const categories = [
    { name: 'Furniture', icon: 'bi-lamp', sub: 'Sofas · Tables · Lighting · Decor' },
    { name: 'Electronics', icon: 'bi-camera', sub: 'Cameras · Audio · Computers · Gaming' },
    { name: 'Fashion', icon: 'bi-handbag', sub: 'Occasion wear · Accessories · Bags' },
    { name: 'Books', icon: 'bi-book', sub: 'Fiction · Textbooks · Art · Travel' },
    { name: 'Sports Equipment', icon: 'bi-bicycle', sub: 'Cycling · Camping · Fitness · Games' },
    { name: 'Musical Instruments', icon: 'bi-music-note-beamed', sub: 'Guitars · Keys · Drums · Audio' },
    { name: 'Rooms and Properties', icon: 'bi-house-heart', sub: 'Short stays · Workspaces · Studios' },
    { name: 'Event Supplies', icon: 'bi-balloon', sub: 'Tables · Decor · Lighting · Party gear' }
  ];
  let currentUser = api.getUser();
  let activeCategory = '';
  let products = [];
  let adminProducts = [];
  let rentalCache = [];
  let paymentConfig = { mode: 'test', securityDeposit: 0 };

  const categoryOptions = categories.map((item) => `<option value="${api.escapeHTML(item.name)}">${api.escapeHTML(item.name)}</option>`).join('');
  document.getElementById('item-category').innerHTML = `<option value="">Choose a category</option>${categoryOptions}`;

  function showAlert(message, success) {
    const alertBox = document.getElementById('dashboard-alert');
    alertBox.textContent = message;
    alertBox.classList.toggle('success', Boolean(success));
    alertBox.hidden = false;
    window.clearTimeout(showAlert.timeout);
    showAlert.timeout = window.setTimeout(() => { alertBox.hidden = true; }, 5000);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function setUser(user) {
    currentUser = user;
    localStorage.setItem('rentloop_user', JSON.stringify(user));
    document.getElementById('user-name').textContent = user.fullName.split(' ')[0];
    document.getElementById('user-avatar').textContent = user.fullName.charAt(0).toUpperCase();
    document.getElementById('profile-avatar').textContent = user.fullName.charAt(0).toUpperCase();
    document.getElementById('profile-display-name').textContent = user.fullName;
    document.getElementById('profile-role').textContent = user.role === 'admin' ? 'Administrator' : 'Member';
    document.getElementById('profile-fullname').value = user.fullName;
    document.getElementById('profile-email').value = user.email;
    document.getElementById('profile-phone').value = user.phone;
    document.querySelectorAll('.admin-only, .sidebar-admin-label').forEach((el) => { el.hidden = user.role !== 'admin'; });
    document.getElementById('welcome-title').innerHTML = `Find your next <em>good thing.</em>`;
    document.getElementById('welcome-eyebrow').textContent = `Good to see you, ${user.fullName.split(' ')[0]}`;
  }

  function setActiveView(name) {
    if (name === 'admin' && currentUser.role !== 'admin') {
      showAlert('Admin permissions are required to open platform management.');
      return;
    }
    document.querySelectorAll('.dashboard-view').forEach((view) => view.classList.toggle('active', view.id === `view-${name}`));
    document.querySelectorAll('.sidebar-link[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === name));
    if (name === 'browse') loadProducts();
    if (name === 'listings') loadMyListings();
    if (name === 'rentals') loadRentals();
    if (name === 'payments') loadPaymentsAndReturns();
    if (name === 'activity') loadActivity();
    if (name === 'admin') loadAdmin('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function productCard(product, editable) {
    const ownerName = product.isSample && product.owner && product.owner.role === 'admin'
      ? 'RentLoop Admin'
      : product.owner && product.owner.fullName || (editable ? 'You' : 'RentLoop member');
    const image = api.escapeHTML(api.safeImage(product.imageUrl));
    const unavailable = product.isAvailable === false || product.isApproved === false;
    return `<article class="product-card" data-product-id="${api.escapeHTML(product._id || product.id)}">
      <div class="product-image-wrap"><img class="product-image" src="${image}" alt="${api.escapeHTML(product.name)}" loading="lazy"><span class="product-category">${api.escapeHTML(product.category)}</span><span class="product-category product-availability ${unavailable ? 'product-unavailable' : ''}">${unavailable ? 'Unavailable' : 'Available'}</span></div>
      <div class="product-body">
        <div class="product-title-row"><h3 class="product-title">${api.escapeHTML(product.name)}</h3><span class="product-rating">${Number(product.rating || 0) > 0 ? `<i class="bi bi-star-fill"></i> ${Number(product.rating).toFixed(1)}` : 'New'}</span></div>
        <div class="product-location"><i class="bi bi-geo-alt"></i>${api.escapeHTML(product.location)}</div>
        <div class="product-owner">Shared by ${api.escapeHTML(ownerName)}</div>
        <div class="product-card-footer"><span class="product-price">${api.formatMoney(product.pricePerDay)} <small>/ day</small></span>
          ${editable ? `<button class="btn-card edit-product" data-id="${api.escapeHTML(product._id || product.id)}">Edit</button><button class="btn-card delete-product" data-id="${api.escapeHTML(product._id || product.id)}">Remove</button>` : `<button class="btn-card detail-product" data-id="${api.escapeHTML(product._id || product.id)}">View details</button><button class="btn-card rent-product" data-id="${api.escapeHTML(product._id || product.id)}">Rent now</button>`}
        </div>
      </div>
    </article>`;
  }

  function attachImageFallbacks(root) {
    root.querySelectorAll('.product-image, .rental-thumb').forEach((img) => {
      img.addEventListener('error', () => {
        img.src = api.safeImage('');
        img.onerror = null;
      }, { once: true });
    });
  }

  function renderCategoryPills() {
    document.getElementById('category-pills').innerHTML =
      `<button class="category-pill ${!activeCategory ? 'active' : ''}" data-category="">Everything</button>` +
      categories.map((item) => `<button class="category-pill ${activeCategory === item.name ? 'active' : ''}" data-category="${api.escapeHTML(item.name)}">${api.escapeHTML(item.name)}</button>`).join('');
  }

  async function loadProducts() {
    const container = document.getElementById('product-results');
    renderCategoryPills();
    container.innerHTML = '<div class="loading-note">Finding lovely things...</div>';
    const params = new URLSearchParams();
    const query = document.getElementById('product-search').value.trim();
    const sort = document.getElementById('sort-products').value;
    if (query) params.set('q', query);
    if (activeCategory) params.set('category', activeCategory);
    if (sort !== 'newest') params.set('sort', sort);
    try {
      const data = await api.request(`/products?${params.toString()}`);
      products = data.products;
      document.getElementById('results-count').textContent = `${products.length} ${products.length === 1 ? 'rental' : 'rentals'}`;
      document.getElementById('results-title').textContent = activeCategory || (query ? `Results for “${query}”` : 'Lovely finds near you');
      container.innerHTML = products.length ? products.map((product) => productCard(product, false)).join('') :
        '<div class="empty-state"><strong>Nothing in the loop just yet.</strong><span>Try another search or category — or be the first to add a listing.</span></div>';
      attachImageFallbacks(container);
    } catch (error) {
      container.innerHTML = `<div class="empty-state"><strong>Rentals didn’t load.</strong><span>${api.escapeHTML(error.message)}</span></div>`;
    }
  }

  async function loadMyListings() {
    const container = document.getElementById('my-listings');
    container.innerHTML = '<div class="loading-note">Loading your listings...</div>';
    try {
      const data = await api.request('/products/mine');
      container.innerHTML = data.products.length ? data.products.map((product) => productCard(product, true)).join('') :
        '<div class="empty-state"><strong>Your first listing starts here.</strong><span>Share something you own and let a neighbor enjoy it.</span></div>';
      attachImageFallbacks(container);
    } catch (error) {
      container.innerHTML = `<div class="empty-state"><strong>Couldn’t load your listings.</strong><span>${api.escapeHTML(error.message)}</span></div>`;
    }
  }

  function dateLabel(date) {
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
  }

  function isPastDueDate(date) {
    if (!date) return false;
    const due = new Date(date);
    const today = new Date();
    return Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate()) <
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  }

  function rentalCard(rental) {
    const product = rental.product || {};
    const owner = rental.owner || {};
    const renter = rental.renter || {};
    const amOwner = String(owner._id || owner.id) === String(currentUser.id || currentUser._id);
    const isRenter = String(renter._id || renter.id) === String(currentUser.id || currentUser._id);
    const actions = [];
    if (rental.status === 'pending' && (amOwner || currentUser.role === 'admin')) {
      actions.push(`<button class="small-action approve" data-rental-action="approved" data-id="${api.escapeHTML(rental._id || rental.id)}">Approve</button>`);
      actions.push(`<button class="small-action reject" data-rental-action="rejected" data-id="${api.escapeHTML(rental._id || rental.id)}">Decline</button>`);
    }
    if (['pending', 'approved'].includes(rental.status) && (isRenter || amOwner || currentUser.role === 'admin')) {
      actions.push(`<button class="small-action" data-rental-action="cancelled" data-id="${api.escapeHTML(rental._id || rental.id)}">Cancel</button>`);
    }
    if (isRenter && rental.status === 'approved' && rental.payment && ['pending', 'test_declined'].includes(rental.payment.status)) {
      actions.push(`<button class="small-action approve" data-open-payment="${api.escapeHTML(rental._id || rental.id)}">Test payment</button>`);
    }
    if (isRenter && rental.status === 'active' && (!rental.returnRequest || rental.returnRequest.status === 'rejected')) {
      actions.push(`<button class="small-action" data-request-return="${api.escapeHTML(rental._id || rental.id)}">Request return</button>`);
    }
    const ownerName = product.isSample && owner.role === 'admin' ? 'RentLoop Admin' : owner.fullName || 'RentLoop member';
    const person = amOwner ? `Requested by ${renter.fullName || 'a member'}` : `Owner: ${ownerName}`;
    const status = rental.isOverdue ? 'Overdue' : rental.status.replace(/_/g, ' ');
    return `<article class="rental-card">
      <img class="rental-thumb" src="${api.escapeHTML(api.safeImage(product.imageUrl))}" alt="${api.escapeHTML(product.name || 'Rental')}" loading="lazy">
      <div class="rental-info"><h3>${api.escapeHTML(product.name || 'Listing removed')}</h3><p>${api.escapeHTML(person)}</p><p>${dateLabel(rental.startDate)} – ${dateLabel(rental.endDate)} · ${rental.totalDays} ${rental.totalDays === 1 ? 'day' : 'days'} · Rental ${api.formatMoney(rental.totalPrice)}${Number(rental.securityDeposit) ? ` · Deposit ${api.formatMoney(rental.securityDeposit)}` : ''}</p>${rental.payment ? `<p>Payment: ${api.escapeHTML(rental.payment.status.replace(/_/g, ' '))}${rental.returnRequest ? ` · Return: ${api.escapeHTML(rental.returnRequest.status)}` : ''}</p>` : ''}</div>
      <div class="rental-meta"><span class="status-badge ${rental.isOverdue ? 'overdue' : api.escapeHTML(rental.status)}">${api.escapeHTML(status)}</span>${actions.length ? `<div class="rental-actions">${actions.join('')}</div>` : ''}</div>
    </article>`;
  }

  async function loadRentals() {
    const container = document.getElementById('my-rentals');
    container.innerHTML = '<div class="loading-note">Gathering your rental requests...</div>';
    try {
      const data = await api.request('/rentals');
      rentalCache = data.rentals;
      container.innerHTML = rentalCache.length ? rentalCache.map(rentalCard).join('') :
        '<div class="empty-state"><strong>No rental requests yet.</strong><span>When you request an item or someone requests yours, it’ll show up here.</span></div>';
      attachImageFallbacks(container);
    } catch (error) {
      container.innerHTML = `<div class="empty-state"><strong>Couldn’t load rental requests.</strong><span>${api.escapeHTML(error.message)}</span></div>`;
    }
  }

  async function updateRental(id, status) {
    try {
      await api.request(`/rentals/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
      showAlert(`Rental request ${status}.`, true);
      loadRentals();
      loadPaymentsAndReturns();
      loadActivity();
    } catch (error) {
      showAlert(error.message);
    }
  }

  function paymentCard(payment) {
    const rental = payment.rental || {};
    const product = rental.product || {};
    const reference = payment.transactionReference ? `<p>Reference: ${api.escapeHTML(payment.transactionReference)}</p>` : '';
    return `<article class="rental-card payment-history-card">
      <img class="rental-thumb" src="${api.escapeHTML(api.safeImage(product.imageUrl))}" alt="${api.escapeHTML(product.name || 'Rental')}" loading="lazy">
      <div class="rental-info"><h3>${api.escapeHTML(product.name || 'Booking')}</h3><p>${api.formatMoney(payment.rentalAmount)} rental${Number(payment.securityDeposit) ? ` · ${api.formatMoney(payment.securityDeposit)} deposit` : ''}</p><p>${dateLabel(rental.startDate || payment.createdAt)} · Method: ${api.escapeHTML((payment.method || 'awaiting approval').replace(/_/g, ' '))}</p>${reference}</div>
      <div class="rental-meta"><span class="status-badge ${api.escapeHTML(payment.status)}">${api.escapeHTML(payment.status.replace(/_/g, ' '))}</span><strong>${api.formatMoney(payment.totalAmount)}</strong></div>
    </article>`;
  }

  function returnCard(request) {
    const rental = request.rental || {};
    const product = rental.product || {};
    return `<article class="rental-card payment-history-card">
      <img class="rental-thumb" src="${api.escapeHTML(api.safeImage(product.imageUrl))}" alt="${api.escapeHTML(product.name || 'Rental')}" loading="lazy">
      <div class="rental-info"><h3>${api.escapeHTML(product.name || 'Booking')}</h3><p>Rental dates: ${dateLabel(rental.startDate)} – ${dateLabel(rental.endDate)}</p><p>Expected return: ${dateLabel(rental.endDate)}${isPastDueDate(rental.endDate) && request.status !== 'returned' ? ' · Overdue' : ''}</p></div>
      <div class="rental-meta"><span class="status-badge ${api.escapeHTML(request.status)}">${api.escapeHTML(request.status)}</span></div>
    </article>`;
  }

  async function loadPaymentsAndReturns() {
    const paymentContainer = document.getElementById('my-payments');
    const returnContainer = document.getElementById('my-returns');
    paymentContainer.innerHTML = '<div class="loading-note">Loading payment history...</div>';
    returnContainer.innerHTML = '<div class="loading-note">Loading return history...</div>';
    try {
      const [paymentData, returnData] = await Promise.all([api.request('/payments'), api.request('/returns')]);
      paymentContainer.innerHTML = paymentData.payments.length
        ? paymentData.payments.map(paymentCard).join('')
        : '<div class="empty-state"><strong>No payment records yet.</strong><span>Approved bookings will appear here with their test-mode payment status.</span></div>';
      returnContainer.innerHTML = returnData.returns.length
        ? returnData.returns.map(returnCard).join('')
        : '<div class="empty-state"><strong>No return requests yet.</strong><span>Once a paid rental is active, you can request its return from your bookings.</span></div>';
      attachImageFallbacks(paymentContainer);
      attachImageFallbacks(returnContainer);
    } catch (error) {
      paymentContainer.innerHTML = `<div class="empty-state"><strong>Payment history isn’t available.</strong><span>${api.escapeHTML(error.message)}</span></div>`;
      returnContainer.innerHTML = '';
    }
  }

  function openPaymentDialog(rental) {
    if (!rental || !rental.payment) {
      showAlert('Payment details are not available for this booking.');
      return;
    }
    const product = rental.product || {};
    const payment = rental.payment;
    const form = document.getElementById('payment-form');
    form.elements.rentalId.value = rental._id || rental.id;
    document.getElementById('payment-summary').innerHTML = `<div class="payment-summary-row"><span>Booking</span><strong>${api.escapeHTML(product.name || 'Rental')}</strong></div><div class="payment-summary-row"><span>Rental amount · ${rental.totalDays} days</span><strong>${api.formatMoney(payment.rentalAmount)}</strong></div><div class="payment-summary-row"><span>Security deposit</span><strong>${api.formatMoney(payment.securityDeposit)}</strong></div><div class="payment-summary-row payment-total"><span>Total · TEST ONLY</span><strong>${api.formatMoney(payment.totalAmount)}</strong></div>`;
    document.getElementById('payment-dialog').showModal();
  }

  async function submitTestPayment(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const rentalId = form.elements.rentalId.value;
    try {
      const result = await api.request(`/payments/${encodeURIComponent(rentalId)}/simulate`, {
        method: 'POST',
        body: JSON.stringify({ method: form.elements.method.value, outcome: form.elements.outcome.value })
      });
      document.getElementById('payment-dialog').close();
      showAlert(result.message, result.payment.status === 'test_succeeded');
      await Promise.all([loadRentals(), loadPaymentsAndReturns(), loadProducts()]);
    } catch (error) {
      showAlert(error.message);
    }
  }

  async function requestReturn(rentalId) {
    try {
      await api.request(`/returns/${encodeURIComponent(rentalId)}`, { method: 'POST', body: JSON.stringify({}) });
      showAlert('Return request sent for Admin review.', true);
      await Promise.all([loadRentals(), loadPaymentsAndReturns()]);
    } catch (error) {
      showAlert(error.message);
    }
  }

  async function loadActivity() {
    const summary = document.getElementById('activity-summary');
    const list = document.getElementById('activity-rentals');
    try {
      const [rentalData, productData] = await Promise.all([
        api.request('/rentals'),
        api.request('/products/mine')
      ]);
      const rentals = rentalData.rentals;
      rentalCache = rentals;
      const borrowed = rentals.filter((rental) => String(rental.renter && (rental.renter._id || rental.renter.id)) === String(currentUser.id || currentUser._id)).length;
      summary.innerHTML = `<div class="activity-stat"><span>Things you've shared</span><strong>${productData.products.length}</strong></div><div class="activity-stat"><span>Requests you've made</span><strong>${borrowed}</strong></div><div class="activity-stat"><span>Requests around your listings</span><strong>${rentals.length - borrowed}</strong></div>`;
      list.innerHTML = rentals.length ? rentals.slice(0, 5).map(rentalCard).join('') : '<div class="empty-state"><strong>Your story starts here.</strong><span>Your rental activity will appear as you join the loop.</span></div>';
      attachImageFallbacks(list);
    } catch (error) {
      summary.innerHTML = `<div class="empty-state">${api.escapeHTML(error.message)}</div>`;
      list.innerHTML = '';
    }
  }

  function showProductDialog(product) {
    const form = document.getElementById('product-form');
    form.reset();
    form.elements.productId.value = product ? product._id || product.id : '';
    document.getElementById('product-dialog-title').textContent = product ? 'Edit your listing' : 'Add a listing';
    if (product) {
      form.elements.name.value = product.name;
      form.elements.description.value = product.description;
      form.elements.category.value = product.category;
      form.elements.pricePerDay.value = product.pricePerDay;
      form.elements.location.value = product.location;
      form.elements.imageUrl.value = product.imageUrl || '';
      form.elements.isAvailable.value = String(product.isAvailable !== false);
    }
    document.getElementById('product-dialog').showModal();
  }

  document.getElementById('product-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const id = form.elements.productId.value;
    const payload = {
      name: form.elements.name.value.trim(),
      description: form.elements.description.value.trim(),
      category: form.elements.category.value,
      pricePerDay: Number(form.elements.pricePerDay.value),
      location: form.elements.location.value.trim(),
      imageUrl: form.elements.imageUrl.value.trim(),
      isAvailable: form.elements.isAvailable.value === 'true'
    };
    try {
      await api.request(id ? `/products/${encodeURIComponent(id)}` : '/products', {
        method: id ? 'PATCH' : 'POST',
        body: JSON.stringify(payload)
      });
      document.getElementById('product-dialog').close();
      showAlert(id ? 'Your listing has been updated.' : 'Your listing is now in the loop.', true);
      const activeView = document.querySelector('.dashboard-view.active');
      if (activeView && activeView.id === 'view-admin') loadAdmin('products');
      else loadMyListings();
    } catch (error) {
      showAlert(error.message);
    }
  });

  async function deleteProduct(id) {
    if (!window.confirm('Remove this listing from RentLoop?')) return;
    try {
      await api.request(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' });
      showAlert('Listing removed.', true);
      loadMyListings();
    } catch (error) {
      showAlert(error.message);
    }
  }

  async function showProductDetails(id, focusRent) {
    const dialog = document.getElementById('detail-dialog');
    const content = document.getElementById('detail-content');
    content.innerHTML = '<div class="loading-note">Loading the details...</div>';
    dialog.showModal();
    try {
      const data = await api.request(`/products/${encodeURIComponent(id)}`);
      const product = data.product;
      const productOwnerId = product.owner && (product.owner._id || product.owner.id);
      const isOwn = String(productOwnerId) === String(currentUser.id || currentUser._id);
      const ownerName = product.isSample && product.owner && product.owner.role === 'admin'
        ? 'RentLoop Admin'
        : product.owner && product.owner.fullName || 'a neighbor';
      const unavailable = product.isAvailable === false;
      content.innerHTML = `<img class="detail-image" src="${api.escapeHTML(api.safeImage(product.imageUrl))}" alt="${api.escapeHTML(product.name)}"><div class="detail-copy"><span class="eyebrow">${api.escapeHTML(product.category)}</span><h2>${api.escapeHTML(product.name)}</h2><p><i class="bi bi-geo-alt"></i> ${api.escapeHTML(product.location)} · Shared by ${api.escapeHTML(ownerName)}</p><p>${api.escapeHTML(product.description)}</p><div class="product-price">${api.formatMoney(product.pricePerDay)} <small>/ day</small></div>${isOwn ? '<p class="mt-3">This is your listing. Neighbors can request available dates.</p>' : unavailable ? '<p class="mt-3">This item is currently unavailable.</p>' : `<form class="detail-rent-form" id="rental-request-form" data-product="${api.escapeHTML(product._id || product.id)}"><label for="rental-start">Start date</label><input id="rental-start" name="startDate" type="date" required><label for="rental-end">End date</label><input id="rental-end" name="endDate" type="date" required><div class="detail-total" id="rental-total">Choose your dates to see the booking total.</div><button class="btn btn-brand w-100" type="submit">Send rental request</button></form>`}<button class="dialog-close detail-close" type="button" data-close-dialog aria-label="Close"><i class="bi bi-x-lg"></i></button></div>`;
      const img = content.querySelector('.detail-image');
      img.addEventListener('error', () => { img.src = api.safeImage(''); }, { once: true });
      setupRentalForm(product);
      if (focusRent && document.getElementById('rental-start')) document.getElementById('rental-start').focus();
      content.querySelector('.detail-close').addEventListener('click', () => dialog.close());
    } catch (error) {
      content.innerHTML = `<div class="empty-state"><strong>Couldn’t load this listing.</strong><span>${api.escapeHTML(error.message)}</span></div><button class="dialog-close detail-close" type="button" data-close-dialog aria-label="Close"><i class="bi bi-x-lg"></i></button>`;
      content.querySelector('.detail-close').addEventListener('click', () => dialog.close());
    }
  }

  function setupRentalForm(product) {
    const form = document.getElementById('rental-request-form');
    if (!form) return;
    const start = form.elements.startDate;
    const end = form.elements.endDate;
    const today = new Date();
    const todayText = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    start.min = todayText;
    end.min = todayText;
    const updateTotal = () => {
      if (!start.value || !end.value || end.value < start.value) {
        document.getElementById('rental-total').textContent = 'Choose valid dates to see the total.';
        return;
      }
      const days = Math.round((new Date(`${end.value}T00:00:00`) - new Date(`${start.value}T00:00:00`)) / 86400000) + 1;
      const rentalAmount = days * product.pricePerDay;
      const deposit = paymentConfig.securityDeposit;
      const total = rentalAmount + deposit;
      document.getElementById('rental-total').textContent = `${days} ${days === 1 ? 'day' : 'days'} · Rental ${api.formatMoney(rentalAmount)} + deposit ${api.formatMoney(deposit)} = ${api.formatMoney(total)} total (test mode)`;
    };
    start.addEventListener('change', () => { end.min = start.value; updateTotal(); });
    end.addEventListener('change', updateTotal);
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      try {
        const result = await api.request('/rentals', {
          method: 'POST',
          body: JSON.stringify({ productId: form.dataset.product, startDate: start.value, endDate: end.value })
        });
        document.getElementById('detail-dialog').close();
        showAlert(`Request sent to ${result.rental.owner.fullName}. Test-mode total: ${api.formatMoney(result.payment.totalAmount)}. Payment is available after approval.`, true);
        await Promise.all([loadRentals(), loadPaymentsAndReturns()]);
      } catch (error) {
        showAlert(error.message);
      }
    });
  }

  async function loadAdmin(tab) {
    const content = document.getElementById('admin-content');
    document.querySelectorAll('.admin-tab').forEach((button) => button.classList.toggle('active', button.dataset.adminTab === tab));
    content.innerHTML = '<div class="loading-note">Loading platform details...</div>';
    try {
      if (tab === 'overview') {
        const result = await api.request('/admin/activity');
        const s = result.summary;
        const activity = result.recent.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Rental</th><th>Member</th><th>Status</th><th>Requested</th></tr></thead><tbody>${result.recent.map((item) => `<tr><td>${api.escapeHTML(item.product || 'Listing removed')}</td><td>${api.escapeHTML(item.renter || 'Member')}</td><td><span class="status-badge ${api.escapeHTML(item.status)}">${api.escapeHTML(item.status)}</span></td><td>${dateLabel(item.createdAt)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">No platform activity yet.</div>';
        content.innerHTML = `<div class="admin-metric-grid"><div class="admin-metric"><span>Registered members</span><strong>${s.users}</strong></div><div class="admin-metric"><span>Rental listings</span><strong>${s.products}</strong></div><div class="admin-metric"><span>Bookings</span><strong>${s.rentals}</strong></div><div class="admin-metric"><span>Payments</span><strong>${s.payments}</strong></div><div class="admin-metric"><span>Returns</span><strong>${s.returns}</strong></div></div><div class="panel-card"><h2>Recent platform activity</h2>${activity}</div>`;
      } else if (tab === 'users') {
        const data = await api.request('/admin/users');
        content.innerHTML = data.users.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Member</th><th>Email</th><th>Phone</th><th>Role</th><th>Account</th><th>Actions</th></tr></thead><tbody>${data.users.map((user) => `<tr><td>${api.escapeHTML(user.fullName)}</td><td>${api.escapeHTML(user.email)}</td><td>${api.escapeHTML(user.phone)}</td><td><select class="form-select admin-role-select" data-id="${api.escapeHTML(user.id)}" aria-label="Role for ${api.escapeHTML(user.fullName)}"><option value="user" ${user.role === 'user' ? 'selected' : ''}>Member</option><option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Admin</option></select></td><td>${user.isActive ? 'Active' : 'Paused'}</td><td><button class="small-action admin-user-status" data-id="${api.escapeHTML(user.id)}" data-active="${user.isActive}">${user.isActive ? 'Pause' : 'Restore'}</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">No members found.</div>';
      } else if (tab === 'products') {
        const data = await api.request('/admin/products');
        adminProducts = data.products;
        content.innerHTML = data.products.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Listing</th><th>Owner</th><th>Category</th><th>Daily rate</th><th>Visibility</th><th>Actions</th></tr></thead><tbody>${data.products.map((product) => {
          const ownerName = product.isSample && product.owner && product.owner.role === 'admin' ? 'RentLoop Admin' : product.owner && product.owner.fullName || 'Member';
          return `<tr><td>${api.escapeHTML(product.name)}</td><td>${api.escapeHTML(ownerName)}</td><td>${api.escapeHTML(product.category)}</td><td>${api.formatMoney(product.pricePerDay)}</td><td>${product.isApproved ? 'Visible' : 'Hidden'}</td><td><button class="small-action admin-product-edit" data-id="${api.escapeHTML(product._id)}">Edit</button> <button class="small-action admin-product-visibility" data-id="${api.escapeHTML(product._id)}" data-approved="${product.isApproved}">${product.isApproved ? 'Hide' : 'Approve'}</button> <button class="small-action reject admin-product-delete" data-id="${api.escapeHTML(product._id)}">Remove</button></td></tr>`;
        }).join('')}</tbody></table></div>` : '<div class="empty-state">No listings found.</div>';
      } else if (tab === 'rentals') {
        const data = await api.request('/admin/rentals');
        content.innerHTML = data.rentals.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Listing</th><th>Renter</th><th>Owner</th><th>Dates</th><th>Rental + deposit</th><th>Status</th><th>Action</th></tr></thead><tbody>${data.rentals.map((rental) => {
          const ownerName = rental.product && rental.product.isSample && rental.owner && rental.owner.role === 'admin' ? 'RentLoop Admin' : rental.owner && rental.owner.fullName || 'Member';
          return `<tr><td>${api.escapeHTML(rental.product && rental.product.name || 'Listing removed')}</td><td>${api.escapeHTML(rental.renter && rental.renter.fullName || 'Member')}</td><td>${api.escapeHTML(ownerName)}</td><td>${dateLabel(rental.startDate)} – ${dateLabel(rental.endDate)}</td><td>${api.formatMoney(rental.totalPrice + Number(rental.securityDeposit || 0))}</td><td><span class="status-badge ${api.escapeHTML(rental.status)}">${api.escapeHTML(rental.status.replace(/_/g, ' '))}</span></td><td>${rental.status === 'pending' ? `<button class="small-action approve" data-admin-rental="approved" data-id="${api.escapeHTML(rental._id)}">Approve</button> <button class="small-action reject" data-admin-rental="rejected" data-id="${api.escapeHTML(rental._id)}">Decline</button>` : '—'}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<div class="empty-state">No bookings found.</div>';
      } else if (tab === 'payments') {
        const data = await api.request('/admin/payments');
        content.innerHTML = data.payments.length ? `<div class="test-mode-note"><i class="bi bi-shield-check"></i><div><strong>TEST MODE ONLY</strong><span>All payment entries are simulations; no funds have been collected.</span></div></div><div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Member</th><th>Booking</th><th>Amount</th><th>Mode / Method</th><th>Reference</th><th>Status</th><th>Action</th></tr></thead><tbody>${data.payments.map((payment) => `<tr><td>${api.escapeHTML(payment.payer && payment.payer.fullName || 'Member')}</td><td>${api.escapeHTML(payment.rental && payment.rental.product && payment.rental.product.name || 'Booking')}</td><td>${api.formatMoney(payment.totalAmount)}</td><td>${api.escapeHTML(payment.mode)} / ${api.escapeHTML((payment.method || '—').replace(/_/g, ' '))}</td><td>${api.escapeHTML(payment.transactionReference || '—')}</td><td><span class="status-badge ${api.escapeHTML(payment.status)}">${api.escapeHTML(payment.status.replace(/_/g, ' '))}</span></td><td>${payment.status === 'test_succeeded' ? `<button class="small-action reject" data-test-refund="${api.escapeHTML(payment._id)}">Record test refund</button>` : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state">No payment records found.</div>';
      } else if (tab === 'returns') {
        const data = await api.request('/admin/returns');
        content.innerHTML = data.returns.length ? `<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th>Listing</th><th>Renter</th><th>Owner</th><th>Expected return</th><th>Status</th><th>Admin action</th></tr></thead><tbody>${data.returns.map((request) => {
          const rental = request.rental || {};
          const overdue = isPastDueDate(rental.endDate) && request.status !== 'returned';
          const actions = request.status === 'pending'
            ? `<button class="small-action approve" data-admin-return="approved" data-id="${api.escapeHTML(request._id)}">Approve</button> <button class="small-action reject" data-admin-return="rejected" data-id="${api.escapeHTML(request._id)}">Reject</button>`
            : request.status === 'approved'
              ? `<button class="small-action approve" data-admin-return="returned" data-id="${api.escapeHTML(request._id)}">Mark returned</button>`
              : '—';
          const ownerName = rental.product && rental.product.isSample && rental.owner && rental.owner.role === 'admin' ? 'RentLoop Admin' : rental.owner && rental.owner.fullName || 'Member';
          return `<tr><td>${api.escapeHTML(rental.product && rental.product.name || 'Listing removed')}</td><td>${api.escapeHTML(rental.renter && rental.renter.fullName || 'Member')}</td><td>${api.escapeHTML(ownerName)}</td><td>${dateLabel(rental.endDate)}${overdue ? ' · Overdue' : ''}</td><td><span class="status-badge ${api.escapeHTML(request.status)}">${api.escapeHTML(request.status)}</span></td><td>${actions}</td></tr>`;
        }).join('')}</tbody></table></div>` : '<div class="empty-state">No return requests found.</div>';
      }
    } catch (error) {
      content.innerHTML = `<div class="empty-state"><strong>Management data isn’t available.</strong><span>${api.escapeHTML(error.message)}</span></div>`;
    }
  }

  async function patchAdmin(path, body, successMessage) {
    try {
      await api.request(path, { method: 'PATCH', body: JSON.stringify(body) });
      showAlert(successMessage, true);
      const active = document.querySelector('.admin-tab.active');
      loadAdmin(active ? active.dataset.adminTab : 'overview');
    } catch (error) {
      showAlert(error.message);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!form.reportValidity()) return;
    const payload = {
      fullName: form.elements.fullName.value.trim(),
      email: form.elements.email.value.trim(),
      phone: form.elements.phone.value.trim()
    };
    if (form.elements.newPassword.value) {
      payload.currentPassword = form.elements.currentPassword.value;
      payload.newPassword = form.elements.newPassword.value;
    }
    try {
      const result = await api.request('/auth/me', { method: 'PATCH', body: JSON.stringify(payload) });
      setUser(result.user);
      form.elements.currentPassword.value = '';
      form.elements.newPassword.value = '';
      showAlert('Your profile has been updated.', true);
    } catch (error) {
      showAlert(error.message);
    }
  }

  function applyQueryParams() {
    const params = new URLSearchParams(window.location.search);
    const query = params.get('q');
    if (query) document.getElementById('product-search').value = query;
    if (params.get('category')) {
      activeCategory = categories.some((item) => item.name === params.get('category')) ? params.get('category') : '';
    }
    const productId = params.get('product');
    if (productId && /^[a-f\d]{24}$/i.test(productId)) {
      initialize.productId = productId;
      initialize.focusRent = params.get('rent') === '1';
    }
    renderCategoryPills();
  }

  document.querySelectorAll('.sidebar-link[data-view]').forEach((button) => {
    button.addEventListener('click', () => setActiveView(button.dataset.view));
  });
  document.querySelectorAll('[data-go]').forEach((button) => button.addEventListener('click', () => setActiveView(button.dataset.go)));
  document.getElementById('category-pills').addEventListener('click', (event) => {
    const button = event.target.closest('[data-category]');
    if (!button) return;
    activeCategory = button.dataset.category;
    loadProducts();
  });
  document.getElementById('dashboard-categories').innerHTML = categories.map((item) => `<button class="category-tile text-start" data-select-category="${api.escapeHTML(item.name)}"><span class="category-icon"><i class="bi ${item.icon}"></i></span><strong>${api.escapeHTML(item.name)}</strong><small>${api.escapeHTML(item.sub)}</small></button>`).join('');
  document.getElementById('dashboard-categories').addEventListener('click', (event) => {
    const tile = event.target.closest('[data-select-category]');
    if (!tile) return;
    activeCategory = tile.dataset.selectCategory;
    setActiveView('browse');
  });
  document.getElementById('product-search').addEventListener('input', () => {
    window.clearTimeout(loadProducts.timeout);
    loadProducts.timeout = window.setTimeout(loadProducts, 280);
  });
  document.getElementById('sort-products').addEventListener('change', loadProducts);
  document.getElementById('clear-search').addEventListener('click', () => {
    document.getElementById('product-search').value = '';
    loadProducts();
  });
  document.getElementById('top-search').addEventListener('keydown', (event) => {
    if (event.key === 'Enter') {
      document.getElementById('product-search').value = event.currentTarget.value;
      setActiveView('browse');
    }
  });
  document.getElementById('add-product-button').addEventListener('click', () => showProductDialog());
  document.getElementById('admin-add-product').addEventListener('click', () => showProductDialog());
  document.getElementById('product-results').addEventListener('click', (event) => {
    const button = event.target.closest('[data-id]');
    if (button && (button.classList.contains('detail-product') || button.classList.contains('rent-product'))) showProductDetails(button.dataset.id);
  });
  document.getElementById('my-listings').addEventListener('click', (event) => {
    const button = event.target.closest('[data-id]');
    if (!button) return;
    if (button.classList.contains('edit-product')) {
      const product = [...document.querySelectorAll('#my-listings .product-card')].map((card) => card.dataset.productId)
        .includes(button.dataset.id);
      if (product) api.request('/products/mine').then((data) => showProductDialog(data.products.find((item) => String(item._id) === button.dataset.id))).catch((error) => showAlert(error.message));
    }
    if (button.classList.contains('delete-product')) deleteProduct(button.dataset.id);
  });
  document.getElementById('my-rentals').addEventListener('click', (event) => {
    const button = event.target.closest('[data-rental-action]');
    if (button) updateRental(button.dataset.id, button.dataset.rentalAction);
    const paymentButton = event.target.closest('[data-open-payment]');
    if (paymentButton) openPaymentDialog(rentalCache.find((rental) => String(rental._id || rental.id) === paymentButton.dataset.openPayment));
    const returnButton = event.target.closest('[data-request-return]');
    if (returnButton) requestReturn(returnButton.dataset.requestReturn);
  });
  document.getElementById('activity-rentals').addEventListener('click', (event) => {
    const button = event.target.closest('[data-rental-action]');
    if (button) updateRental(button.dataset.id, button.dataset.rentalAction);
    const paymentButton = event.target.closest('[data-open-payment]');
    if (paymentButton) openPaymentDialog(rentalCache.find((rental) => String(rental._id || rental.id) === paymentButton.dataset.openPayment));
    const returnButton = event.target.closest('[data-request-return]');
    if (returnButton) requestReturn(returnButton.dataset.requestReturn);
  });
  document.querySelectorAll('[data-close-dialog]').forEach((button) => button.addEventListener('click', () => button.closest('dialog').close()));
  document.getElementById('detail-dialog').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById('product-dialog').addEventListener('click', (event) => {
    if (event.target === event.currentTarget) event.currentTarget.close();
  });
  document.getElementById('profile-form').addEventListener('submit', saveProfile);
  document.getElementById('payment-form').addEventListener('submit', submitTestPayment);
  document.getElementById('logout-button').addEventListener('click', () => {
    api.clearSession();
    window.location.assign('index.html');
  });
  document.getElementById('user-menu').addEventListener('click', () => setActiveView('profile'));
  document.querySelectorAll('.admin-tab').forEach((button) => button.addEventListener('click', () => loadAdmin(button.dataset.adminTab)));
  document.getElementById('admin-content').addEventListener('change', (event) => {
    if (event.target.matches('.admin-role-select')) {
      patchAdmin(`/admin/users/${encodeURIComponent(event.target.dataset.id)}`, { role: event.target.value }, 'Member permissions updated.');
    }
  });
  document.getElementById('admin-content').addEventListener('click', (event) => {
    const refundButton = event.target.closest('[data-test-refund]');
    if (refundButton) {
      api.request(`/admin/payments/${encodeURIComponent(refundButton.dataset.testRefund)}/refund`, {
        method: 'PATCH',
        body: JSON.stringify({})
      }).then((result) => {
        showAlert(result.message, true);
        loadAdmin('payments');
      }).catch((error) => showAlert(error.message));
      return;
    }
    const returnButton = event.target.closest('[data-admin-return]');
    if (returnButton) {
      api.request(`/admin/returns/${encodeURIComponent(returnButton.dataset.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: returnButton.dataset.adminReturn })
      }).then(() => {
        showAlert(returnButton.dataset.adminReturn === 'returned' ? 'Item marked returned and listing made available.' : `Return request ${returnButton.dataset.adminReturn}.`, true);
        loadAdmin('returns');
      }).catch((error) => showAlert(error.message));
      return;
    }
    const target = event.target.closest('[data-id]');
    if (!target) return;
    if (target.classList.contains('admin-user-status')) {
      patchAdmin(`/admin/users/${encodeURIComponent(target.dataset.id)}`, { isActive: target.dataset.active !== 'true' }, 'Member account updated.');
    } else if (target.classList.contains('admin-product-edit')) {
      const product = adminProducts.find((item) => String(item._id) === target.dataset.id);
      if (product) showProductDialog(product);
    } else if (target.classList.contains('admin-product-visibility')) {
      patchAdmin(`/admin/products/${encodeURIComponent(target.dataset.id)}`, { isApproved: target.dataset.approved !== 'true' }, 'Listing visibility updated.');
    } else if (target.classList.contains('admin-product-delete')) {
      if (window.confirm('Permanently remove this listing?')) {
        api.request(`/products/${encodeURIComponent(target.dataset.id)}`, { method: 'DELETE' })
          .then(() => { showAlert('Listing removed.', true); loadAdmin('products'); })
          .catch((error) => showAlert(error.message));
      }
    } else if (target.dataset.adminRental) {
      api.request(`/rentals/${encodeURIComponent(target.dataset.id)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: target.dataset.adminRental })
      }).then(() => {
        showAlert(`Rental request ${target.dataset.adminRental}.`, true);
        loadAdmin('rentals');
      }).catch((error) => showAlert(error.message));
    }
  });

  async function initialize() {
    if (!api.getToken()) {
      sessionStorage.setItem('rentloop_return_to', `${window.location.pathname}${window.location.search}${window.location.hash}`);
      window.location.replace('login.html');
      return;
    }
    try {
      const result = await api.request('/auth/me');
      setUser(result.user);
      paymentConfig = await api.request('/payments/config');
      applyQueryParams();
      await loadProducts();
      if (initialize.productId) showProductDetails(initialize.productId, initialize.focusRent);
    } catch (error) {
      api.clearSession();
      window.location.replace('login.html');
    }
  }

  initialize();
})();
