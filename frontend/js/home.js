(function () {
  const api = window.RentLoop;
  const cardMarkup = (product) => {
    const productId = encodeURIComponent(product._id || product.id);
    const ownerName = product.isSample && product.owner && product.owner.role === 'admin'
      ? 'RentLoop Admin'
      : product.owner && product.owner.fullName || 'a neighbor';
    return `
    <article class="product-card">
      <div class="product-image-wrap"><img class="product-image" src="${api.escapeHTML(api.safeImage(product.imageUrl))}" alt="${api.escapeHTML(product.name)}" loading="lazy"><span class="product-category">${api.escapeHTML(product.category)}</span><span class="product-category product-availability">${product.isAvailable ? 'Available' : 'Unavailable'}</span></div>
      <div class="product-body">
        <div class="product-title-row"><h3 class="product-title">${api.escapeHTML(product.name)}</h3><span class="product-rating">${Number(product.rating || 0) > 0 ? `<i class="bi bi-star-fill"></i> ${Number(product.rating).toFixed(1)}` : 'New'}</span></div>
        <div class="product-location"><i class="bi bi-geo-alt"></i>${api.escapeHTML(product.location)}</div>
        <div class="product-owner">Shared by ${api.escapeHTML(ownerName)}</div>
        <div class="product-card-footer"><span class="product-price">${api.formatMoney(product.pricePerDay)} <small>/ day</small></span><div class="home-product-actions"><a class="btn-card text-decoration-none" href="dashboard.html?product=${productId}">View details</a><a class="btn-card text-decoration-none" href="dashboard.html?product=${productId}&amp;rent=1">Rent now</a></div></div>
      </div>
    </article>`;
  };

  async function loadProducts() {
    const container = document.getElementById('home-products');
    try {
      const data = await api.request('/products');
      if (!data.products.length) {
        container.innerHTML = '<div class="empty-state"><strong>It starts with sharing.</strong><span>There are no rentals listed yet. Be the first to share something good.</span></div>';
        return;
      }
      container.innerHTML = data.products.slice(0, 4).map(cardMarkup).join('');
    } catch (error) {
      container.innerHTML = `<div class="empty-state"><strong>We couldn’t load rentals.</strong><span>${api.escapeHTML(error.message)}</span></div>`;
    }
  }

  function updateNav() {
    const container = document.getElementById('nav-actions');
    const user = api.getUser();
    if (user && api.getToken()) {
      container.innerHTML = `<a class="btn btn-link text-decoration-none text-dark" href="dashboard.html">Your dashboard</a><button class="btn btn-outline-brand btn-sm" id="home-logout">Log out</button>`;
      document.getElementById('home-logout').addEventListener('click', () => {
        api.clearSession();
        window.location.reload();
      });
    }
  }

  const navToggle = document.querySelector('[data-bs-toggle="collapse"]');
  if (navToggle) {
    navToggle.addEventListener('click', () => {
      const target = document.querySelector(navToggle.getAttribute('data-bs-target'));
      const expanded = navToggle.getAttribute('aria-expanded') === 'true';
      target.classList.toggle('show', !expanded);
      navToggle.setAttribute('aria-expanded', String(!expanded));
    });
  }

  document.getElementById('year').textContent = new Date().getFullYear();
  updateNav();
  loadProducts();
})();
