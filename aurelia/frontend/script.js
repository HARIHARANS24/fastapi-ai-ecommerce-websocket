// --- Base URLs ---
const API_BASE_URL = '';
const WS_PROTOCOL = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
const WS_BASE_URL = `${WS_PROTOCOL}//${window.location.host}`;

// --- Global State ---
let cart = JSON.parse(localStorage.getItem('aurelia_cart')) || [];
const cartChannel = new BroadcastChannel('cart_sync');
let currentContext = 'home';

document.addEventListener('DOMContentLoaded', () => {
    initThreeJS();
    // NOTE: initScrollEffects() removed — navbar.js handles header solidify
    initAnimations();
    initCart();
    initChat();
    initDraggableChat();
    updateCartCount();

    cartChannel.onmessage = (event) => {
        if (event.data.type === 'CART_UPDATED') {
            cart = event.data.cart;
            updateCartCount();
            if (document.getElementById('cart-items-container')) renderCartDrawer();
            if (document.getElementById('checkout-items')) renderCheckout();
        }
    };

    if (document.getElementById('products-container')) {
        // Default fetch — navbar.js will override with params if present
        fetchProducts();
        initFilters();
    }
    if (document.getElementById('cart-items-container')) {
        renderCartDrawer();
    }
    if (document.getElementById('checkout-items')) {
        renderCheckout();
    }
});

/* --- WebGL 3D Viewer --- */
function initThreeJS() {
    const container = document.getElementById('canvas-container');
    if (!container) return;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });

    renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(renderer.domElement);

    const geometry = new THREE.IcosahedronGeometry(2, 0);
    const material = new THREE.MeshPhysicalMaterial({
        color: 0xE5E4E2,
        metalness: 0.9,
        roughness: 0.1,
        transmission: 0.5,
        transparent: true
    });
    const crystal = new THREE.Mesh(geometry, material);
    scene.add(crystal);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xFDFBF7, 1);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    camera.position.z = 6;

    let mouseX = 0, mouseY = 0;
    document.addEventListener('mousemove', (e) => {
        mouseX = (e.clientX / window.innerWidth) * 2 - 1;
        mouseY = -(e.clientY / window.innerHeight) * 2 + 1;
    });

    const animate = function () {
        requestAnimationFrame(animate);
        crystal.rotation.x += 0.005;
        crystal.rotation.y += 0.01;
        crystal.position.x += (mouseX * 0.5 - crystal.position.x) * 0.05;
        crystal.position.y += (mouseY * 0.5 - crystal.position.y) * 0.05;
        renderer.render(scene, camera);
    };
    animate();

    window.addEventListener('resize', () => {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
    });
}

/* --- Animations --- */
function initAnimations() {
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.1, rootMargin: "0px 0px -50px 0px" });

    document.querySelectorAll('.fade-in').forEach(el => observer.observe(el));
}

/* --- Cart Management --- */
function initCart() {
    const cartIcon = document.getElementById('cart-icon');
    const closeCart = document.getElementById('close-cart');
    const cartDrawer = document.getElementById('cart-drawer');
    const cartOverlay = document.getElementById('cart-overlay');

    if (cartIcon && cartDrawer) {
        cartIcon.addEventListener('click', (e) => {
            e.preventDefault();
            cartDrawer.classList.add('active');
            cartOverlay.classList.add('active');
            renderCartDrawer();
        });
        closeCart.addEventListener('click', () => {
            cartDrawer.classList.remove('active');
            cartOverlay.classList.remove('active');
        });
        cartOverlay.addEventListener('click', () => {
            cartDrawer.classList.remove('active');
            cartOverlay.classList.remove('active');
        });
    }
}

function addToCart(product) {
    if (product.stock <= 0) { alert("This item is currently out of stock."); return; }
    const existing = cart.find(item => item.id === product.id);
    if (existing) {
        if (existing.quantity >= product.stock) { alert("Cannot add more than available stock."); return; }
        existing.quantity += 1;
    } else {
        cart.push({ ...product, quantity: 1 });
    }
    saveAndSyncCart();
    const cartDrawer = document.getElementById('cart-drawer');
    const cartOverlay = document.getElementById('cart-overlay');
    if (cartDrawer) {
        cartDrawer.classList.add('active');
        cartOverlay.classList.add('active');
        renderCartDrawer();
    }
}

function updateQuantity(id, change, maxStock) {
    const item = cart.find(item => item.id === id);
    if (item) {
        const newQty = item.quantity + change;
        if (newQty > maxStock) return alert("Exceeds available stock.");
        item.quantity = newQty;
        if (item.quantity <= 0) cart = cart.filter(i => i.id !== id);
        saveAndSyncCart();
        renderCartDrawer();
        if (document.getElementById('checkout-items')) renderCheckout();
    }
}

function removeFromCart(id) {
    cart = cart.filter(item => item.id !== id);
    saveAndSyncCart();
    renderCartDrawer();
    if (document.getElementById('checkout-items')) renderCheckout();
}

function saveAndSyncCart() {
    localStorage.setItem('aurelia_cart', JSON.stringify(cart));
    updateCartCount();
    cartChannel.postMessage({ type: 'CART_UPDATED', cart: cart });
}

function updateCartCount() {
    const countEl = document.getElementById('cart-count');
    if (countEl) {
        const total = cart.reduce((sum, item) => sum + item.quantity, 0);
        countEl.textContent = total;
    }
}

function renderCartDrawer() {
    const container = document.getElementById('cart-items-container');
    const totalEl = document.getElementById('cart-total-amount');
    if (!container) return;
    container.innerHTML = '';
    let total = 0;
    if (cart.length === 0) {
        container.innerHTML = '<p style="color:#aaa;">Your cart is empty.</p>';
    } else {
        cart.forEach(item => {
            total += item.price * item.quantity;
            const el = document.createElement('div');
            el.className = 'cart-item';
            el.innerHTML = `
                <img src="${item.image_url}" alt="${item.name}" class="cart-item-img">
                <div class="cart-item-details">
                    <div>
                        <div style="font-size:0.9rem; color:#fff;">${item.name}</div>
                        <div style="color:var(--color-platinum);">$${item.price.toFixed(2)}</div>
                    </div>
                    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:0.5rem;">
                        <div style="display:flex; gap:0.5rem; align-items:center;">
                            <button onclick="updateQuantity(${item.id}, -1, ${item.stock})" style="background:#222; color:#fff; border:none; padding:2px 8px; cursor:pointer;">-</button>
                            <span style="color:#fff;">${item.quantity}</span>
                            <button onclick="updateQuantity(${item.id}, 1, ${item.stock})" style="background:#222; color:#fff; border:none; padding:2px 8px; cursor:pointer;">+</button>
                        </div>
                        <button onclick="removeFromCart(${item.id})" style="background:none; border:none; color:#888; text-decoration:underline; cursor:pointer; font-size:0.8rem;">Remove</button>
                    </div>
                </div>`;
            container.appendChild(el);
        });
    }
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
}

function renderCheckout() {
    const container = document.getElementById('checkout-items');
    const totalEl = document.getElementById('checkout-total');
    if (!container) return;
    container.innerHTML = '';
    let total = 0;
    cart.forEach(item => {
        total += item.price * item.quantity;
        const el = document.createElement('div');
        el.style.cssText = 'display:flex; justify-content:space-between; color:#ccc; font-size:0.9rem;';
        el.innerHTML = `<span>${item.name} × ${item.quantity}</span><span>$${(item.price * item.quantity).toFixed(2)}</span>`;
        container.appendChild(el);
    });
    if (totalEl) totalEl.textContent = `$${total.toFixed(2)}`;
}

/* --- Filters (sidebar apply button only — navbar links handled by navbar.js) --- */
function initFilters() {
    const form = document.getElementById('filter-form');
    const applyBtn = document.getElementById('apply-filters');

    if (applyBtn) {
        applyBtn.addEventListener('click', () => {
            const formData = new FormData(form);
            const qs = new URLSearchParams();
            const cat = formData.get('category');
            const mat = formData.get('material');
            const sort = document.getElementById('sort-select').value;

            if (cat) qs.set('category', cat);
            if (mat) qs.set('material', mat);
            if (sort) qs.set('sort', sort);

            currentContext = cat || 'catalog';

            // Update URL without reload
            window.history.pushState({}, '', qs.toString() ? '?' + qs.toString() : window.location.pathname);

            fetchProducts(qs.toString());
        });
    }
}

/* --- Products API — exposed globally for navbar.js --- */
async function fetchProducts(queryString = '') {
    try {
        const container = document.getElementById('products-container');
        if (!container) return;
        container.innerHTML = '<p style="color:#aaa;">Loading the collection...</p>';

        const url = `${API_BASE_URL}/api/v1/products${queryString ? '?' + queryString : ''}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error('Failed to fetch');
        const products = await res.json();

        container.innerHTML = '';
        if (products.length === 0) {
            container.innerHTML = '<p style="color:#aaa;">No pieces found matching your criteria.</p>';
            return;
        }

        products.forEach(product => {
            const el = document.createElement('div');
            el.className = 'product-card fade-in';
            const stockBadge = product.stock <= 3 && product.stock > 0
                ? `<div class="stock-badge">Low Stock (${product.stock} left)</div>`
                : (product.stock === 0 ? `<div class="stock-badge" style="background:#555;color:#fff;">Sold Out</div>` : '');
            el.innerHTML = `
                ${stockBadge}
                <div class="product-img-wrapper">
                    <img src="${product.image_url}" alt="${product.name}" class="product-img">
                </div>
                <div class="product-info">
                    <h3 class="product-title">${product.name}</h3>
                    <div class="product-price">$${product.price.toFixed(2)}</div>
                    <button class="btn" onclick='addToCart(${JSON.stringify(product).replace(/'/g, "&apos;")})' ${product.stock === 0 ? 'disabled style="opacity:0.5;"' : ''}>
                        ${product.stock === 0 ? 'Unavailable' : 'Acquire'}
                    </button>
                </div>`;
            container.appendChild(el);
        });
        initAnimations();
    } catch (err) {
        console.error(err);
        const container = document.getElementById('products-container');
        if (container) container.innerHTML = '<p>Error loading collection.</p>';
    }
}

// Expose globally so navbar.js can call it
window.fetchProducts = fetchProducts;

/* --- WebSocket Chat --- */
let ws;
function initChat() {
    const chatFab = document.getElementById('chat-fab');
    const chatWidget = document.getElementById('chat-widget') || document.getElementById('chat-window');
    const chatClose = document.getElementById('chat-close');
    const chatSend = document.getElementById('chat-send');
    const chatInput = document.getElementById('chat-input');

    if (chatFab && chatWidget) {
        chatFab.addEventListener('click', () => {
            chatWidget.classList.add('active');
            if (!ws || ws.readyState !== WebSocket.OPEN) connectWebSocket();
        });
        chatClose.addEventListener('click', () => chatWidget.classList.remove('active'));
        chatSend.addEventListener('click', sendWsMessage);
        chatInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendWsMessage(); });
    }
}

function connectWebSocket() {
    const chatBody = document.getElementById('chat-body');
    ws = new WebSocket(`${WS_BASE_URL}/ws/chat`);

    ws.onmessage = (event) => {
        let htmlContent = event.data;
        if (typeof marked !== 'undefined') htmlContent = marked.parse(event.data);
        htmlContent = htmlContent.replace(/\[RECOMMENDATION:\s*(.*?)\]/g, (match, p1) =>
            `<div style="margin-top:10px;padding:10px;border:1px solid var(--color-platinum);border-radius:4px;text-align:center;font-weight:bold;cursor:pointer;" onclick="alert('Navigating to ${p1}')">Explore ${p1} &rarr;</div>`
        );
        const msgEl = document.createElement('div');
        msgEl.className = 'chat-msg agent';
        msgEl.innerHTML = htmlContent;
        chatBody.appendChild(msgEl);
        chatBody.scrollTop = chatBody.scrollHeight;
    };

    ws.onerror = () => {
        const msgEl = document.createElement('div');
        msgEl.className = 'chat-msg agent';
        msgEl.textContent = "System offline. Reconnecting...";
        chatBody.appendChild(msgEl);
    };
}

function sendWsMessage() {
    const chatInput = document.getElementById('chat-input');
    const text = chatInput.value.trim();
    if (!text || !ws || ws.readyState !== WebSocket.OPEN) return;
    const chatBody = document.getElementById('chat-body');
    const msgEl = document.createElement('div');
    msgEl.className = 'chat-msg user';
    msgEl.textContent = text;
    chatBody.appendChild(msgEl);
    chatBody.scrollTop = chatBody.scrollHeight;
    ws.send(`[Context: ${currentContext}] ${text}`);
    chatInput.value = '';
}

function initDraggableChat() {
    const widget = document.getElementById('chat-widget');
    const header = document.getElementById('chat-header');
    if (!widget || !header) return;

    let isDragging = false, currentX, currentY, initialX, initialY, xOffset = 0, yOffset = 0;

    header.addEventListener('mousedown', (e) => {
        initialX = e.clientX - xOffset;
        initialY = e.clientY - yOffset;
        if (e.target === header || e.target.tagName === 'H3') isDragging = true;
    });
    document.addEventListener('mouseup', (e) => {
        initialX = currentX; initialY = currentY; isDragging = false;
    });
    document.addEventListener('mousemove', (e) => {
        if (!isDragging) return;
        e.preventDefault();
        currentX = e.clientX - initialX;
        currentY = e.clientY - initialY;
        xOffset = currentX; yOffset = currentY;
        widget.style.transform = `translate(${currentX}px, ${currentY}px) scale(1)`;
    });
}