// navbar.js — Shared navigation for all AURELIA pages
// Injects a consistent navbar, handles routing, highlights active state.

(function () {
    /* ── 1. Determine context ── */
    const path = window.location.pathname;
    const isIndex = path.endsWith('index.html') || path === '/' || path.endsWith('/');
    const params = new URLSearchParams(window.location.search);
    const activeCategory = params.get('category') || '';

    /* ── 2. Build navbar HTML ── */
    function getActiveClass(page) {
        const map = {
            about: path.includes('about.html'),
            contact: path.includes('contact.html'),
            dashboard: path.includes('dashboard.html'),
            index: isIndex,
        };
        return map[page] ? 'style="color:var(--color-gold);"' : '';
    }

    function getCatClass(cat) {
        return isIndex && activeCategory === cat ? 'style="color:var(--color-gold);"' : '';
    }

    const navHTML = `
    <header id="site-header">
      <nav>
        <a href="index.html" class="logo">Aurelia</a>
        <ul class="nav-links">

          <li class="nav-item">
            <a href="index.html" ${getActiveClass('index')}>Collection</a>
            <div class="mega-menu">
              <div class="mega-column">
                <h4>Category</h4>
                <ul>
                  <li><a href="index.html?category=women" class="nav-cat-link" data-cat="women" ${getCatClass('women')}>Women</a></li>
                  <li><a href="index.html?category=men" class="nav-cat-link" data-cat="men" ${getCatClass('men')}>Men</a></li>
                  <li><a href="index.html?category=accessories" class="nav-cat-link" data-cat="accessories" ${getCatClass('accessories')}>Accessories</a></li>
                </ul>
              </div>
              <div class="mega-column">
                <h4>Browse</h4>
                <ul>
                  <li><a href="index.html?category=women&type=dresses" class="nav-cat-link">Dresses</a></li>
                  <li><a href="index.html?category=women&type=outerwear" class="nav-cat-link">Outerwear (W)</a></li>
                  <li><a href="index.html?category=men&type=outerwear" class="nav-cat-link">Outerwear (M)</a></li>
                  <li><a href="index.html?category=accessories&type=jewelry" class="nav-cat-link">Jewelry</a></li>
                  <li><a href="index.html?category=accessories&type=bags" class="nav-cat-link">Bags</a></li>
                </ul>
              </div>
            </div>
          </li>

          <li><a href="about.html" ${getActiveClass('about')}>House of Aurelia</a></li>
          <li><a href="contact.html" ${getActiveClass('contact')}>Concierge</a></li>
          <li><a href="dashboard.html" ${getActiveClass('dashboard')}>Dashboard</a></li>
        </ul>

        <div class="nav-icons">
          <div class="cart-icon" id="cart-icon">
            <span>Cart</span>
            <span class="cart-count" id="cart-count">0</span>
          </div>
        </div>
      </nav>
    </header>`;

    /* ── 3. Inject into page ── */
    const root = document.getElementById('navbar-root');
    if (root) {
        root.innerHTML = navHTML;
    } else {
        // Fallback: prepend to body
        document.body.insertAdjacentHTML('afterbegin', navHTML);
    }

    /* ── 4. Scroll solidify effect ── */
    const header = document.getElementById('site-header');
    window.addEventListener('scroll', () => {
        header.classList.toggle('solid', window.scrollY > 50);
    });

    /* ── 5. On index.html: intercept cat links to avoid reload, sync filters ── */
    if (isIndex) {
        document.querySelectorAll('.nav-cat-link').forEach(link => {
            link.addEventListener('click', function (e) {
                e.preventDefault();
                const href = this.getAttribute('href'); // e.g. index.html?category=women
                const newParams = new URLSearchParams(href.split('?')[1] || '');

                // Update browser URL without reload
                window.history.pushState({}, '', '?' + newParams.toString());

                // Sync sidebar radio buttons
                const cat = newParams.get('category');
                const type = newParams.get('type');
                const matParam = newParams.get('material');

                const catRadio = document.querySelector(`input[name="category"][value="${cat || ''}"]`);
                if (catRadio) catRadio.checked = true;
                else {
                    const allRadio = document.querySelector('input[name="category"][value=""]');
                    if (allRadio) allRadio.checked = true;
                }

                // Clear material filter when navigating via navbar
                const matAllRadio = document.querySelector('input[name="material"][value=""]');
                if (matAllRadio) matAllRadio.checked = true;

                // Build query string for fetchProducts
                const qs = new URLSearchParams();
                if (cat) qs.set('category', cat);
                if (type) qs.set('type', type);
                if (matParam) qs.set('material', matParam);

                // Update active highlight
                document.querySelectorAll('.nav-cat-link').forEach(l =>
                    l.style.color = '');
                this.style.color = 'var(--color-gold)';

                // Scroll to collection
                const section = document.getElementById('collection');
                if (section) section.scrollIntoView({ behavior: 'smooth' });

                // Call the global fetchProducts from script.js
                if (typeof window.fetchProducts === 'function') {
                    window.fetchProducts(qs.toString());
                }
            });
        });

        /* ── 6. On page load: auto-filter from URL params ── */
        window.addEventListener('DOMContentLoaded', () => {
            const cat = params.get('category');
            const type = params.get('type');
            const material = params.get('material');
            const sort = params.get('sort');

            if (cat || type || material || sort) {
                // Sync sidebar radios
                if (cat) {
                    const r = document.querySelector(`input[name="category"][value="${cat}"]`);
                    if (r) r.checked = true;
                }
                if (material) {
                    const r = document.querySelector(`input[name="material"][value="${material}"]`);
                    if (r) r.checked = true;
                }
                if (sort) {
                    const sel = document.getElementById('sort-select');
                    if (sel) sel.value = sort;
                }

                // Build and fire
                const qs = new URLSearchParams();
                if (cat) qs.set('category', cat);
                if (type) qs.set('type', type);
                if (material) qs.set('material', material);
                if (sort) qs.set('sort', sort);

                // Wait for fetchProducts to be defined by script.js
                const tryFetch = setInterval(() => {
                    if (typeof window.fetchProducts === 'function') {
                        clearInterval(tryFetch);
                        window.fetchProducts(qs.toString());
                        // Scroll to collection after a short delay
                        setTimeout(() => {
                            const section = document.getElementById('collection');
                            if (section) section.scrollIntoView({ behavior: 'smooth' });
                        }, 300);
                    }
                }, 50);
            }
        });
    }
})();