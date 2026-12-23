(function () {
  "use strict";

  const DEFAULT_WEIGHTS = { price: 0.4, type: 0.35, size: 0.25 };
  const PAGE_SIZE = 12;
  const CART_STORAGE_PREFIX = "masterBanCart:";
  const ROLE_LABELS = {
    customer: "Pelanggan",
    member: "Pelanggan",
    technician: "Teknisi",
    admin: "Administrator",
    cashier: "Kasir",
  };
  const state = {
    user: null,
    csrf: "",
    products: [],
    weights: { ...DEFAULT_WEIGHTS },
    criteria: [],
    orders: [],
    staff: [],
    cart: [],
    page: 1,
    ranking: [],
    showAllRanked: false,
    paymentOrder: null,
    toastTimer: null,
  };
  const byId = (id) => document.getElementById(id);
  const money = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, (character) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
  }

  function loadCartForUser() {
    state.cart = [];
    if (!state.user || role() !== "customer") return;
    try {
      const saved = localStorage.getItem(CART_STORAGE_PREFIX + encodeURIComponent(state.user.username.toLowerCase()));
      const parsed = saved ? JSON.parse(saved) : [];
      state.cart = Array.isArray(parsed) ? parsed.filter((item) =>
        item && typeof item.code === "string" && Number.isInteger(Number(item.quantity)) &&
        Number(item.quantity) > 0 && Number(item.quantity) <= 20
      ) : [];
    } catch (error) {
      console.error("Could not read the customer's saved cart.", error);
      state.cart = [];
    }
  }

  function saveCartForUser() {
    if (!state.user || role() !== "customer") return;
    try {
      localStorage.setItem(
        CART_STORAGE_PREFIX + encodeURIComponent(state.user.username.toLowerCase()),
        JSON.stringify(state.cart)
      );
    } catch (error) {
      console.error("Could not save the customer's cart.", error);
      showToast("Keranjang tidak dapat disimpan di browser ini.", true);
    }
  }

  function showToast(message, isError) {
    const region = byId("toastRegion");
    region.textContent = message;
    region.className = `toast-region is-visible${isError ? " is-error" : ""}`;
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => { region.className = "toast-region"; }, 4200);
  }

  function notice(message, isError) {
    const element = byId("systemNotice");
    element.hidden = !message;
    element.textContent = message || "";
    element.classList.toggle("notice-error", Boolean(isError));
  }

  async function api(route, method, payload) {
    const headers = { Accept: "application/json" };
    const controllerRoutes = {
      products: "api/controllers/products.php",
      "saw-weights": method === "POST" ? "api/controllers/saw_weights.php" : "",
      orders: method === "POST" ? "api/controllers/checkout.php" : "",
      payment: method === "POST" ? "api/controllers/payments.php" : "",
    };
    const endpoint = controllerRoutes[route] || `api/index.php?route=${encodeURIComponent(route)}`;
    if (method !== "GET") {
      headers["Content-Type"] = "application/json";
      if (state.csrf) headers["X-CSRF-Token"] = state.csrf;
    }
    let response;
    try {
      response = await fetch(endpoint, {
        method,
        headers,
        credentials: "same-origin",
        body: method === "GET" ? undefined : JSON.stringify(payload || {}),
      });
    } catch (error) {
      throw new Error("Backend tidak dapat dijangkau. Aktifkan PHP/MySQL dan periksa konfigurasi API.");
    }
    let result;
    try {
      result = await response.json();
    } catch (error) {
      throw new Error(`Respons backend tidak valid (HTTP ${response.status}).`);
    }
    if (result.csrf) state.csrf = result.csrf;
    if (!response.ok) {
      const failure = new Error(result.error || `Permintaan gagal (HTTP ${response.status}).`);
      failure.status = response.status;
      throw failure;
    }
    return result;
  }

  function normalizeProduct(product) {
    const match = String(product.size || "").match(/-(\d{2})$/);
    return {
      ...product,
      ring: Number(product.ring) || (match ? Number(match[1]) : 0),
      price: Number(product.price),
      stock: Math.max(0, Number(product.stock) || 0),
      active: product.active !== false && Number(product.active) !== 0,
    };
  }

  function products(includeInactive) {
    return state.products.map(normalizeProduct).filter((product) => includeInactive || product.active);
  }

  function productByCode(code) {
    return products().find((product) => product.code === code);
  }

  function role() {
    return state.user && state.user.role === "member" ? "customer" : state.user && state.user.role;
  }

  function appBasePath() {
    const pathname = window.location.pathname;
    const normalized = pathname.replace(/\/+$/, "");
    const lastSegment = normalized.slice(normalized.lastIndexOf("/") + 1);
    if (["login", "register", "kode_program.html"].includes(lastSegment)) {
      return normalized.slice(0, normalized.length - lastSegment.length);
    }
    return pathname.endsWith("/") ? pathname : pathname.slice(0, pathname.lastIndexOf("/") + 1);
  }

  function authUrl(page) {
    return `${appBasePath()}${page}`;
  }

  function appUrl() {
    return `${appBasePath()}kode_program.html#/dashboard`;
  }

  function updateAuthPage() {
    const lastSegment = window.location.pathname.replace(/\/+$/, "").split("/").pop();
    const hashRoute = window.location.hash.replace(/^#\/?/, "").split("?")[0];
    const isRegister = lastSegment === "register" || hashRoute === "register";
    byId("loginForm").hidden = isRegister;
    byId("registerForm").hidden = !isRegister;
    byId("authFootnote").hidden = isRegister;
    byId("authTitle").innerHTML = isRegister
      ? 'Daftar pelanggan di <span>Master Ban</span>'
      : 'Masuk ke <span>Master Ban</span>';
    byId("authDescription").textContent = isRegister
      ? "Buat akun pelanggan untuk menggunakan layanan Master Ban."
      : "Gunakan akun pelanggan atau staf untuk melanjutkan.";
    byId("authFootnote").textContent = "Akses staf dibuat oleh administrator. Tidak tersedia akun otomatis atau mode demo.";
    byId("authBrand").href = authUrl("login");
    byId("loginRegisterLink").href = authUrl("register");
    byId("registerLoginLink").href = authUrl("login");
  }

  function setAuthView(isAuthenticated) {
    byId("authView").hidden = isAuthenticated;
    byId("appShell").hidden = !isAuthenticated;
    document.body.classList.toggle("is-authenticated", isAuthenticated);
  }

  function routeForRole() {
    let requested = (window.location.hash.replace(/^#\/?/, "").split("?")[0] || "dashboard").replace(/\/+$/, "");
    if (requested === "saw/kriteria") requested = "kriteria";
    const routes = {
      dashboard: ["customer", "technician", "admin", "cashier"],
      katalog: ["customer"],
      rekomendasi: ["customer", "technician", "admin"],
      pembayaran: ["customer"],
      "master-ban": ["technician", "admin"],
      kriteria: ["technician", "admin"],
      kasir: ["cashier", "admin"],
      akun: ["customer", "technician", "admin", "cashier"],
      "akun-staf": ["admin"],
    };
    const target = routes[requested] && routes[requested].includes(role()) ? requested : "dashboard";
    if (target !== requested) history.replaceState(null, "", `#/dashboard`);
    document.querySelectorAll("[data-app-page]").forEach((section) => {
      section.hidden = section.dataset.appPage !== target;
    });
    document.querySelectorAll("[data-nav]").forEach((link) => {
      link.classList.toggle("is-active", link.dataset.nav === target);
      link.setAttribute("aria-current", link.dataset.nav === target ? "page" : "false");
    });
    const titles = {
      dashboard: "Dashboard", katalog: "Katalog Ban", rekomendasi: "Perhitungan SAW",
      pembayaran: "Keranjang & Riwayat", "master-ban": "Manajemen Ban",
      kriteria: "Kriteria & Bobot SAW", kasir: "Transaksi / Kasir",
      akun: "Akun Saya", "akun-staf": "Pengguna & Peran",
    };
    byId("pageTitle").textContent = titles[target];
    document.querySelectorAll("[data-roles]").forEach((element) => {
      element.hidden = !element.dataset.roles.split(/\s+/).includes(role());
    });
    document.querySelectorAll(".staff-only").forEach((element) => {
      element.hidden = !["technician", "admin"].includes(role());
    });
    byId("appSidebar").classList.remove("is-open");
    byId("menuToggle").setAttribute("aria-expanded", "false");
  }

  function updateUser() {
    const currentRole = role();
    const name = state.user.name || state.user.username;
    const initials = name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
    byId("profileName").textContent = name;
    byId("profileRole").textContent = ROLE_LABELS[currentRole] || "Pengguna";
    byId("profileAvatar").textContent = initials || "MB";
    byId("headerUserName").textContent = name;
    byId("accountName").textContent = name;
    byId("accountUsername").textContent = state.user.username;
    byId("accountRoleLabel").textContent = ROLE_LABELS[currentRole] || "Pengguna";
    byId("accountRoleDetail").textContent = ROLE_LABELS[currentRole] || "Pengguna";
    byId("accountAvatar").textContent = initials || "MB";
    if (currentRole === "customer") byId("customerName").value = name;
  }

  function formatProductName(product) {
    const name = String(product.name || "").trim();
    const brand = String(product.brand || "").trim();
    return brand ? name.replace(new RegExp(`^(?:BL\\s+)?${brand.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s+`, "i"), "").trim() || name : name;
  }

  function renderCatalog() {
    const search = byId("catalogSearch").value.trim().toLocaleLowerCase("id");
    const ring = byId("catalogRing").value;
    const type = byId("catalogType").value;
    const sort = byId("catalogSort").value;
    let list = products().filter((product) => {
      const text = `${product.name} ${product.brand} ${product.size} ${product.type}`.toLocaleLowerCase("id");
      return (!search || text.includes(search)) && (!ring || product.ring === Number(ring)) && (!type || product.type === type);
    });
    list.sort((a, b) => sort === "price-low" ? a.price - b.price : sort === "price-high" ? b.price - a.price : a.name.localeCompare(b.name, "id", { numeric: true }));
    const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
    state.page = Math.min(state.page, pageCount);
    const first = (state.page - 1) * PAGE_SIZE;
    const rows = list.slice(first, first + PAGE_SIZE);
    byId("productTotal").textContent = String(products().length);
    byId("catalogCount").textContent = `${list.length} produk ditemukan`;
    byId("catalogNavCount").textContent = String(products().length);
    byId("catalogEmpty").hidden = list.length > 0;
    byId("catalogGrid").innerHTML = rows.map((product) => `
      <article class="product-card">
        <div class="product-card-top"><span class="product-brand">${escapeHtml(product.brand)}</span><span class="ring-tag">RING ${product.ring}</span></div>
        <div class="product-tire" aria-hidden="true"><span>MB</span></div>
        <div class="product-info"><h3>${escapeHtml(formatProductName(product))}</h3>
          <div class="product-tags"><span>${escapeHtml(product.size)}</span><span>${escapeHtml(product.type)}</span></div>
          <strong class="product-price">${money.format(product.price)}</strong><p class="availability-note">${product.stock} tersedia</p></div>
        <button class="button button-secondary add-button" data-add-code="${escapeHtml(product.code)}" type="button" ${product.stock < 1 ? "disabled" : ""}>${product.stock < 1 ? "Stok habis" : "Tambah ke keranjang"} <span>+</span></button>
      </article>`).join("");
    byId("catalogPagination").innerHTML = list.length > PAGE_SIZE
      ? `<button type="button" data-page="${state.page - 1}" ${state.page <= 1 ? "disabled" : ""}>← Sebelumnya</button><span>Halaman ${state.page} dari ${pageCount}</span><button type="button" data-page="${state.page + 1}" ${state.page >= pageCount ? "disabled" : ""}>Berikutnya →</button>` : "";
    renderAdminProducts();
  }

  function populateSizeOptions() {
    const ring = Number(byId("recommendRing").value);
    const select = byId("recommendSize");
    const previous = select.value;
    const sizes = [...new Set(products().filter((item) => item.ring === ring).map((item) => item.size))].sort((a, b) => a.localeCompare(b, "id", { numeric: true }));
    select.innerHTML = '<option value="">Semua ukuran pada ring</option>' + sizes.map((size) => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join("");
    if (sizes.includes(previous)) select.value = previous;
  }

  function renderRanking() {
    const visible = state.showAllRanked ? state.ranking : state.ranking.slice(0, 5);
    byId("rankingList").innerHTML = visible.map((product, index) => `
      <article class="ranking-card"><span class="rank-number">${String(index + 1).padStart(2, "0")}</span>
      <div class="rank-main"><span class="product-brand">${escapeHtml(product.brand)} · RING ${product.ring}</span><h4>${escapeHtml(formatProductName(product))}</h4><span class="rank-meta">${escapeHtml(product.size)} · ${escapeHtml(product.type)}</span></div>
      <div class="rank-score"><span>Nilai preferensi</span><strong>${product.preference.toFixed(4)}</strong><small>${money.format(product.price)}</small></div>
      <button class="button button-secondary button-small" data-add-code="${escapeHtml(product.code)}" type="button">Tambah</button></article>`).join("");
    byId("showAllResults").hidden = state.ranking.length <= 5;
    byId("showAllResults").textContent = state.showAllRanked ? "Tampilkan Top 5" : `Lihat semua ${state.ranking.length} peringkat`;
  }

  function renderCalculationTable() {
    const rows = state.ranking.map((product, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(formatProductName(product))}<small>${escapeHtml(product.size)} · ${escapeHtml(product.type)}</small></td>
      <td>${money.format(product.ratings.price)}</td><td>${product.ratings.type}</td><td>${product.ratings.size}</td>
      <td>${product.normalized.price.toFixed(4)}</td><td>${product.normalized.type.toFixed(4)}</td><td>${product.normalized.size.toFixed(4)}</td>
      <td>${product.weighted.price.toFixed(4)}</td><td>${product.weighted.type.toFixed(4)}</td><td>${product.weighted.size.toFixed(4)}</td><td><strong>${product.preference.toFixed(4)}</strong></td></tr>`).join("");
    byId("matrixTableWrap").innerHTML = `<div class="table-scroll"><table class="calculation-table"><thead><tr><th rowspan="2">Urut</th><th rowspan="2">Produk</th><th colspan="3">Matriks keputusan (X)</th><th colspan="3">Normalisasi (R)</th><th colspan="3">Bobot × R</th><th rowspan="2">Preferensi</th></tr><tr><th>Harga</th><th>Jenis</th><th>Ukuran</th><th>Harga</th><th>Jenis</th><th>Ukuran</th><th>Harga</th><th>Jenis</th><th>Ukuran</th></tr></thead><tbody>${rows}</tbody></table></div>`;
  }

  function calculateRecommendations(event) {
    event.preventDefault();
    try {
      state.ranking = window.MasterBanSAW.calculate(products(), {
        ring: byId("recommendRing").value,
        size: byId("recommendSize").value,
        type: byId("recommendType").value,
        budget: byId("recommendBudget").value === "" ? null : Number(byId("recommendBudget").value),
      }, state.weights, state.criteria);
      state.showAllRanked = false;
      byId("recommendationResults").hidden = false;
      byId("resultSummary").textContent = state.ranking.length
        ? `${state.ranking.length} produk dianalisis. Lima rekomendasi teratas ditampilkan terlebih dahulu.`
        : "Tidak ada produk yang sesuai. Ubah filter atau batas harga.";
      renderRanking();
      renderCalculationTable();
    } catch (error) { showToast(error.message, true); }
  }

  function renderCriteria() {
    const coreKeys = ["price", "type", "size"];
    const editable = ["admin", "technician"].includes(role());
    byId("criteriaRows").innerHTML = state.criteria.map((item) => {
      const key = item.criterionKey;
      const isCore = coreKeys.includes(key);
      return `<tr><td>${escapeHtml(item.code)}</td><td>${escapeHtml(item.name)}</td><td><select class="criterion-attribute" data-key="${escapeHtml(key || item.code)}" ${editable && !isCore ? "" : "disabled"}><option value="COST" ${item.attribute === "COST" ? "selected" : ""}>COST</option><option value="BENEFIT" ${item.attribute === "BENEFIT" ? "selected" : ""}>BENEFIT</option></select></td><td><input class="criterion-weight" data-key="${escapeHtml(key || item.code)}" type="number" min="0" max="1" step="0.0001" value="${Number(item.weight).toFixed(4)}" ${isCore && editable ? "" : "readonly"} aria-label="Bobot ${escapeHtml(item.name)}"></td></tr>`;
    }).join("");
    const coreTotal = coreKeys.reduce((sum, key) => sum + Number(state.weights[key] || 0), 0);
    const weightsInputs = [...document.querySelectorAll(".criterion-weight")];
    const fullTotal = weightsInputs.reduce((sum, input) => sum + Number(input.value || 0), 0);
    byId("weightTotal").textContent = fullTotal.toFixed(4);
    byId("weightTotal").classList.toggle("is-invalid", Math.abs(coreTotal - 1) > 0.0001 || Math.abs(fullTotal - 1) > 0.0001);
    byId("saveWeights").disabled = !editable;
    byId("saveWeights").textContent = editable ? "Simpan bobot" : "Hanya staf yang dapat mengubah";
    const subcriteria = state.criteria.flatMap((criterion) => (criterion.subcriteria || []).map((sub) => ({ ...sub, criterionName: criterion.name, criterionCode: criterion.code })));
    byId("subcriteriaRows").innerHTML = subcriteria.map((sub) => `<tr><td>${escapeHtml(sub.criterionName)}</td><td>${escapeHtml(sub.name)}</td><td>${escapeHtml(sub.rangeDescription)}</td><td>${Number(sub.rating).toFixed(2)}</td><td>${editable ? `<button type="button" class="table-action" data-edit-subcriterion="${Number(sub.id)}">Edit</button> <button type="button" class="table-action danger" data-delete-subcriterion="${Number(sub.id)}">Hapus</button>` : "—"}</td></tr>`).join("") || '<tr><td colspan="5">Belum ada sub-kriteria.</td></tr>';
    byId("subcriterionParent").innerHTML = state.criteria.map((criterion) => `<option value="${escapeHtml(criterion.code)}">${escapeHtml(criterion.name)}</option>`).join("");
    byId("customCriteriaRows").innerHTML = state.criteria.filter((criterion) => !coreKeys.includes(criterion.criterionKey)).map((item) => `<div><span>${escapeHtml(item.code)} · ${escapeHtml(item.name)} (${escapeHtml(item.attribute)})</span>${editable ? `<button type="button" class="table-action danger" data-delete-criterion="${Number(item.id)}">Hapus</button>` : ""}</div>`).join("");
    ["criterionForm", "subcriterionForm"].forEach((id) => {
      byId(id).querySelectorAll("input,select,button").forEach((control) => { control.disabled = !editable; });
    });
  }

  async function saveWeights(event) {
    event.preventDefault();
    const values = {};
    document.querySelectorAll(".criterion-weight").forEach((input) => { values[input.dataset.key] = Number(input.value); });
    const core = { price: values.price, type: values.type, size: values.size };
    if (Object.values(core).some((value) => !Number.isFinite(value) || value < 0 || value > 1) ||
      Math.abs(Object.values(core).reduce((sum, value) => sum + value, 0) - 1) > 0.0001) {
    showToast("Jumlah bobot harus mendekati 1,0000 (toleransi 0,0001).", true);
      return;
    }
    try {
      const result = await api("saw-weights", "POST", { weights: core, attributes: values });
      state.weights = result.weights;
      state.criteria = result.criteria || state.criteria;
      renderCriteria();
      showToast("Bobot dan atribut SAW berhasil disimpan.");
    } catch (error) { showToast(error.message, true); }
  }

  function renderCart() {
    state.cart = state.cart.filter((item) => productByCode(item.code));
    saveCartForUser();
    const lines = state.cart.map((line) => ({ ...productByCode(line.code), quantity: line.quantity })).filter((line) => line.code);
    const count = lines.reduce((sum, line) => sum + line.quantity, 0);
    const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
    byId("cartCount").textContent = String(count);
    byId("cartSubtitle").textContent = lines.length ? `${lines.length} jenis produk di keranjang.` : "Belum ada produk di keranjang.";
    byId("cartTotal").textContent = money.format(total);
    byId("checkoutButton").disabled = !lines.length || lines.some((line) => line.stock < 1 || line.quantity > line.stock);
    byId("cartItems").innerHTML = lines.length ? lines.map((item) => `<div class="cart-line">
      <div class="cart-product"><strong>${escapeHtml(formatProductName(item))}</strong><span>${escapeHtml(item.size)} · ${escapeHtml(item.type)}</span><small>${money.format(item.price)} per ban</small></div>
      <div class="quantity-control"><button type="button" data-cart-change="-1" data-code="${escapeHtml(item.code)}" aria-label="Kurangi">−</button><span>${item.quantity}</span><button type="button" data-cart-change="1" data-code="${escapeHtml(item.code)}" aria-label="Tambah" ${item.quantity >= Math.min(20, item.stock) ? "disabled" : ""}>+</button></div>
      <strong class="cart-line-total">${money.format(item.price * item.quantity)}</strong><button class="remove-line" type="button" data-cart-remove="${escapeHtml(item.code)}" aria-label="Hapus produk">×</button></div>`).join("") : '<div class="empty-inline">Keranjang masih kosong. Tambahkan ban dari katalog atau hasil rekomendasi.</div>';
  }

  function paymentLabel(method) {
    return ({ qris: "QRIS", virtual_account: "Virtual Account Bank", e_wallet: "E-Wallet" })[method] || "Metode belum dipilih";
  }

  function orderCard(order, isCashier) {
    const items = Array.isArray(order.items) ? order.items : [];
    const number = order.orderNumber || order.order_number;
    const labels = { pending: "Pending", paid: "Berhasil", failed: "Gagal", confirmed: "Dikonfirmasi" };
    return `<article class="order-card">
      <div class="order-top"><strong>${escapeHtml(number)}</strong><span class="status-badge status-${escapeHtml(order.status)}">${labels[order.status] || escapeHtml(order.status)}</span></div>
      ${isCashier ? `<p>Pelanggan: ${escapeHtml(order.customerName || "Pelanggan")}</p>` : ""}
      <p>${escapeHtml(order.createdAt || "")}</p>
      <div class="order-items">${items.map((item) => `<span>${escapeHtml(item.productName || item.code)} · ${escapeHtml(item.size || "")} × ${Number(item.quantity)}</span>`).join("")}</div>
      <div class="order-bottom"><span>${escapeHtml(paymentLabel(order.paymentMethod))}</span><strong>${money.format(order.total)}</strong></div>
      <div class="order-actions"><button class="button button-secondary button-small" data-receipt="${escapeHtml(number)}" type="button">Lihat struk</button>
      ${order.status === "pending" && !isCashier ? `<button class="button button-secondary button-small" data-pay-order="${escapeHtml(number)}" type="button">Detail pembayaran</button>` : ""}
      ${isCashier && order.status === "pending" ? `<button class="button button-primary button-small" data-cashier-payment="${escapeHtml(number)}" data-status="paid" type="button">Verifikasi berhasil</button><button class="button button-secondary button-small" data-cashier-payment="${escapeHtml(number)}" data-status="failed" type="button">Tandai gagal</button>` : ""}
      ${isCashier && order.status === "paid" ? `<span class="verified-label">Pembayaran terverifikasi</span>` : ""}</div></article>`;
  }

  function renderOrders() {
    const customerOrders = state.orders.filter((order) => !order.isCashierView);
    byId("orderHistory").innerHTML = customerOrders.length ? customerOrders.map((order) => orderCard(order, false)).join("") : '<div class="empty-inline">Belum ada riwayat transaksi.</div>';
    const cashierOrders = state.orders.filter((order) => order.isCashierView);
    byId("cashierOrders").innerHTML = cashierOrders.length ? cashierOrders.map((order) => orderCard(order, true)).join("") : '<div class="empty-inline">Belum ada transaksi.</div>';
  }

  async function loadOrders() {
    if (!state.user) return;
    const result = await api("orders", "GET");
    state.orders = result.orders || [];
    renderOrders();
  }

  function addToCart(code) {
    if (role() !== "customer") {
      showToast("Keranjang tersedia untuk akun pelanggan.", true);
      return;
    }
    const product = productByCode(code);
    if (!product) return;
    const maxQuantity = Math.min(20, product.stock);
    if (maxQuantity < 1) {
      showToast("Stok ban sedang habis.", true);
      return;
    }
    const line = state.cart.find((item) => item.code === code);
    if (line) {
      if (line.quantity >= maxQuantity) { showToast(`Stok tersedia hanya ${maxQuantity} ban.`, true); return; }
      line.quantity += 1;
    } else state.cart.push({ code, quantity: 1 });
    renderCart();
    showToast(`${product.brand} ${product.size} ditambahkan ke keranjang.`);
  }

  async function createOrder() {
    if (role() !== "customer") { showToast("Checkout hanya tersedia untuk pelanggan.", true); return; }
    if (!state.cart.length) return;
    try {
      const result = await api("orders", "POST", {
        items: state.cart.map((item) => ({ code: item.code, quantity: item.quantity })),
        customerName: byId("customerName").value.trim(),
        paymentMethod: byId("paymentMethod").value,
      });
      state.cart = [];
      renderCart();
      await loadOrders();
      openPaymentDialog(result.order);
    } catch (error) { showToast(error.message, true); }
  }

  function openPaymentDialog(order) {
    state.paymentOrder = order;
    const number = order.orderNumber || order.order_number;
    byId("dialogTitle").textContent = paymentLabel(order.paymentMethod || order.payment_method);
    byId("dialogOrderSummary").textContent = `Pesanan ${number} · Total ${money.format(order.total)}`;
    const method = order.paymentMethod || order.payment_method;
    const box = byId("simulatedPaymentBox");
    if (method === "qris") {
      box.innerHTML = `<div class="qris-placeholder"><img src="qris-dana.png" alt="QRIS simulasi; jangan dipindai" loading="lazy"><span>SIMULASI<br>JANGAN SCAN</span></div><strong>QRIS simulasi</strong><p>Ilustrasi ini bukan kode pembayaran yang dapat digunakan.</p>`;
    } else {
      box.innerHTML = `<span class="payment-icon" aria-hidden="true">${method === "virtual_account" ? "▤" : "◉"}</span><strong>${escapeHtml(paymentLabel(method))} simulasi</strong><p>Tidak terhubung ke bank atau penyedia dompet digital.</p>`;
    }
    byId("paymentDialog").showModal();
  }

  async function updatePayment(status, number) {
    const orderNumber = number || (state.paymentOrder && (state.paymentOrder.orderNumber || state.paymentOrder.order_number));
    if (!orderNumber) return;
    try {
      await api("payment", "POST", { orderNumber, status });
      byId("paymentDialog").close();
      state.paymentOrder = null;
      await loadOrders();
      showToast(status === "paid" ? "Status simulasi pembayaran berhasil diperbarui." : "Pembayaran ditandai gagal.", status === "failed");
      if (status === "paid") {
        const audio = new Audio("pembayaran-berhasil.mp3");
        audio.play().catch(() => {});
      }
    } catch (error) { showToast(error.message, true); }
  }

  function showReceipt(orderNumber) {
    const order = state.orders.find((item) => (item.orderNumber || item.order_number) === orderNumber);
    if (!order) { showToast("Data struk tidak tersedia.", true); return; }
    const items = order.items || [];
    byId("receiptContent").innerHTML = `<div class="receipt"><p class="eyebrow">MASTER BAN · BUKTI TRANSAKSI</p><h2 id="receiptTitle">Struk Pembayaran</h2><p>Nomor: <strong>${escapeHtml(orderNumber)}</strong></p><p>Tanggal: ${escapeHtml(order.createdAt || "-")}</p><p>Pelanggan: ${escapeHtml(order.customerName || "Pelanggan")}</p><hr>${items.map((item) => `<div class="receipt-line"><span>${escapeHtml(item.productName || item.code)}<small>${escapeHtml(item.size || "")} × ${Number(item.quantity)} @ ${money.format(item.unitPrice)}</small></span><strong>${money.format(item.lineTotal)}</strong></div>`).join("")}<hr><div class="receipt-line"><span>Metode</span><strong>${escapeHtml(paymentLabel(order.paymentMethod))}</strong></div><div class="receipt-line"><span>Status</span><strong>${escapeHtml(order.status.toUpperCase())} · SIMULASI</strong></div><div class="receipt-line receipt-total"><span>Total</span><strong>${money.format(order.total)}</strong></div><p class="form-note">Bukti transaksi simulasi, bukan bukti pembayaran nyata.</p></div>`;
    byId("receiptDialog").showModal();
  }

  function renderAdminProducts() {
    if (!byId("adminProductRows")) return;
    const query = byId("adminProductSearch").value.trim().toLocaleLowerCase("id");
    const list = products(true).filter((item) => `${item.code} ${item.brand} ${item.name} ${item.size}`.toLocaleLowerCase("id").includes(query));
    byId("adminProductCount").textContent = `${products().length} produk aktif`;
    byId("adminProductRows").innerHTML = list.map((item) => `<tr><td>${escapeHtml(item.code)}</td><td>${escapeHtml(item.brand)} ${escapeHtml(item.name)}</td><td>${escapeHtml(item.size)} / ${item.ring}</td><td>${escapeHtml(item.type)}</td><td>${money.format(item.price)}</td><td>${item.stock}</td><td><span class="status-badge ${item.active ? "status-paid" : "status-failed"}">${item.active ? "Aktif" : "Nonaktif"}</span></td><td><button class="table-action" data-edit-product="${escapeHtml(item.code)}" type="button">Ubah</button>${item.active ? `<button class="table-action danger" data-toggle-product="${escapeHtml(item.code)}" data-active="0" type="button">Nonaktifkan</button>` : `<button class="table-action" data-toggle-product="${escapeHtml(item.code)}" data-active="1" type="button">Aktifkan</button>`}</td></tr>`).join("") || '<tr><td colspan="8">Tidak ada produk.</td></tr>';
  }

  function renderStaff() {
    byId("staffRows").innerHTML = state.staff.map((user) => `<tr><td>${escapeHtml(user.name)}</td><td>${escapeHtml(user.username)}</td><td>${escapeHtml(ROLE_LABELS[user.role] || user.role)}</td><td>${user.active ? "Aktif" : "Nonaktif"}</td></tr>`).join("") || '<tr><td colspan="4">Belum ada akun staf.</td></tr>';
  }

  async function loadStaff() {
    if (role() !== "admin") return;
    const result = await api("staff", "GET");
    state.staff = result.users || [];
    renderStaff();
  }

  async function loadConfiguration() {
    const [config] = await Promise.all([api("criteria", "GET")]);
    state.criteria = config.criteria || [];
    state.weights = config.weights || DEFAULT_WEIGHTS;
    renderCriteria();
  }

  async function loadProtectedData() {
    const tasks = [loadConfiguration()];
    if (role() === "customer" || role() === "cashier" || role() === "admin") tasks.push(loadOrders());
    if (role() === "admin") tasks.push(loadStaff());
    await Promise.all(tasks);
  }

  function fillProductForm(product) {
    byId("productCode").value = product.code || "";
    byId("productBrand").value = product.brand || "";
    byId("productName").value = product.name || "";
    byId("productSize").value = product.size || "";
    byId("productType").value = product.type || "Tubeless";
    byId("productPrice").value = product.price || "";
    byId("productStock").value = Number.isInteger(Number(product.stock)) ? Number(product.stock) : 0;
    byId("productFormTitle").textContent = product.code ? `Ubah ban ${product.code}` : "Tambah ban";
    byId("cancelProductEdit").hidden = !product.code;
  }

  async function saveProduct(event) {
    event.preventDefault();
    const code = byId("productCode").value;
    const payload = {
      action: code ? "update" : "create",
      product: {
        code,
        brand: byId("productBrand").value.trim(),
        name: byId("productName").value.trim(),
        size: byId("productSize").value.trim(),
        type: byId("productType").value,
        price: Number(byId("productPrice").value),
        stock: Number(byId("productStock").value),
      },
    };
    try {
      const result = await api("products", "POST", payload);
      state.products = result.products || (await api("products", "GET")).products;
      fillProductForm({});
      byId("productForm").reset();
      renderCatalog();
      showToast("Data ban berhasil disimpan.");
    } catch (error) { byId("productFormMessage").textContent = error.message; }
  }

  async function submitCriterion(event) {
    event.preventDefault();
    const message = byId("criterionMessage");
    try {
      const result = await api("criteria", "POST", {
        action: "addCriterion",
        criterion: { code: byId("criterionCode").value.trim(), name: byId("criterionName").value.trim(), attribute: byId("criterionAttribute").value },
      });
      state.criteria = result.criteria;
      renderCriteria();
      byId("criterionForm").reset();
      message.textContent = "Kriteria berhasil ditambahkan.";
    } catch (error) { message.textContent = error.message; }
  }

  async function submitSubcriterion(event) {
    event.preventDefault();
    const message = byId("subcriterionMessage");
    const id = byId("subcriterionId").value;
    try {
      const result = await api("criteria", "POST", {
        action: id ? "updateSubcriterion" : "addSubcriterion",
        subcriterion: {
          id: id ? Number(id) : undefined,
          criterionCode: byId("subcriterionParent").value,
          name: byId("subcriterionName").value.trim(),
          rangeDescription: byId("subcriterionRange").value.trim(),
          rating: Number(byId("subcriterionRating").value),
        },
      });
      state.criteria = result.criteria;
      renderCriteria();
      resetSubcriterionForm();
      message.textContent = id ? "Sub-kriteria berhasil diperbarui." : "Sub-kriteria berhasil ditambahkan.";
    } catch (error) { message.textContent = error.message; }
  }

  function resetSubcriterionForm() {
    byId("subcriterionForm").reset();
    byId("subcriterionId").value = "";
    byId("subcriterionFormTitle").textContent = "Tambah sub-kriteria";
    byId("saveSubcriterion").textContent = "Tambah sub-kriteria";
    byId("cancelSubcriterionEdit").hidden = true;
  }

  function editSubcriterion(id) {
    const subcriterion = state.criteria.flatMap((criterion) =>
      (criterion.subcriteria || []).map((sub) => ({ ...sub, criterionCode: criterion.code }))
    ).find((sub) => Number(sub.id) === Number(id));
    if (!subcriterion) return;
    byId("subcriterionId").value = String(subcriterion.id);
    byId("subcriterionParent").value = subcriterion.criterionCode;
    byId("subcriterionName").value = subcriterion.name;
    byId("subcriterionRange").value = subcriterion.rangeDescription;
    byId("subcriterionRating").value = String(subcriterion.rating);
    byId("subcriterionFormTitle").textContent = "Edit sub-kriteria";
    byId("saveSubcriterion").textContent = "Simpan perubahan";
    byId("cancelSubcriterionEdit").hidden = false;
    byId("subcriterionMessage").textContent = "";
  }

  async function deleteCriterion(id, isSubcriterion) {
    if (!window.confirm("Hapus konfigurasi ini?")) return;
    try {
      const result = await api("criteria", "POST", { action: isSubcriterion ? "deleteSubcriterion" : "deleteCriterion", id });
      state.criteria = result.criteria;
      renderCriteria();
      showToast("Konfigurasi dihapus.");
    } catch (error) { showToast(error.message, true); }
  }

  async function registerLogin(route, payload, messageId) {
    const message = byId(messageId);
    message.textContent = "";
    try {
      const result = await api(route, "POST", payload);
      const catalog = await api("products", "GET");
      state.products = catalog.products || [];
      state.user = result.user;
      byId(route === "login" ? "loginForm" : "registerForm").reset();
      loadCartForUser();
      setAuthView(true);
      updateUser();
      await loadProtectedData();
      renderCatalog();
      populateSizeOptions();
      renderCart();
      notice("", false);
      window.location.replace(appUrl());
    } catch (error) { message.textContent = error.message; }
  }

  async function logout() {
    try {
      const result = await api("logout", "POST", {});
      state.user = null;
      state.csrf = result.csrf || "";
      state.orders = [];
      state.cart = [];
      setAuthView(false);
      notice("", false);
      window.location.replace(authUrl("login"));
    } catch (error) { showToast(error.message, true); }
  }

  function attachEvents() {
    ["catalogSearch", "catalogRing", "catalogType", "catalogSort"].forEach((id) => byId(id).addEventListener(id === "catalogSearch" ? "input" : "change", () => { state.page = 1; renderCatalog(); }));
    byId("catalogGrid").addEventListener("click", (event) => {
      const add = event.target.closest("[data-add-code]");
      if (add) addToCart(add.dataset.addCode);
    });
    byId("catalogPagination").addEventListener("click", (event) => {
      const button = event.target.closest("[data-page]");
      if (!button || button.disabled) return;
      state.page = Number(button.dataset.page);
      renderCatalog();
    });
    document.querySelectorAll("[data-ring-shortcut]").forEach((link) => link.addEventListener("click", () => {
      byId("catalogRing").value = link.dataset.ringShortcut;
      state.page = 1;
      renderCatalog();
    }));
    byId("recommendRing").addEventListener("change", populateSizeOptions);
    byId("recommendationForm").addEventListener("submit", calculateRecommendations);
    byId("weightForm").addEventListener("input", () => {
      const total = [...document.querySelectorAll(".criterion-weight")].reduce((sum, input) => sum + Number(input.value || 0), 0);
      byId("weightTotal").textContent = total.toFixed(4);
      byId("weightTotal").classList.toggle("is-invalid", Math.abs(total - 1) > 0.0001);
    });
    byId("weightForm").addEventListener("submit", saveWeights);
    byId("showAllResults").addEventListener("click", () => { state.showAllRanked = !state.showAllRanked; renderRanking(); });
    byId("rankingList").addEventListener("click", (event) => {
      const button = event.target.closest("[data-add-code]");
      if (button) addToCart(button.dataset.addCode);
    });
    byId("cartItems").addEventListener("click", (event) => {
      const remove = event.target.closest("[data-cart-remove]");
      const change = event.target.closest("[data-cart-change]");
      if (remove) state.cart = state.cart.filter((item) => item.code !== remove.dataset.cartRemove);
      if (change) {
        const item = state.cart.find((line) => line.code === change.dataset.code);
        const product = productByCode(change.dataset.code);
        const maxQuantity = product ? Math.min(20, product.stock) : 0;
        if (item && Number(change.dataset.cartChange) > 0 && item.quantity >= maxQuantity) {
          showToast(`Stok tersedia hanya ${maxQuantity} ban.`, true);
        } else if (item) {
          item.quantity = Math.max(0, Math.min(maxQuantity, item.quantity + Number(change.dataset.cartChange)));
        }
        state.cart = state.cart.filter((line) => line.quantity > 0);
      }
      renderCart();
    });
    byId("checkoutButton").addEventListener("click", createOrder);
    byId("orderHistory").addEventListener("click", (event) => {
      const receipt = event.target.closest("[data-receipt]");
      const pay = event.target.closest("[data-pay-order]");
      if (receipt) showReceipt(receipt.dataset.receipt);
      if (pay) {
        const order = state.orders.find((item) => (item.orderNumber || item.order_number) === pay.dataset.payOrder);
        if (order) openPaymentDialog(order);
      }
    });
    byId("cashierOrders").addEventListener("click", (event) => {
      const receipt = event.target.closest("[data-receipt]");
      const payment = event.target.closest("[data-cashier-payment]");
      if (receipt) showReceipt(receipt.dataset.receipt);
      if (payment) updatePayment(payment.dataset.status, payment.dataset.cashierPayment);
    });
    byId("loginForm").addEventListener("submit", (event) => { event.preventDefault(); registerLogin("login", { username: byId("loginEmail").value.trim(), password: byId("loginPassword").value }, "loginMessage"); });
    byId("registerForm").addEventListener("submit", (event) => { event.preventDefault(); registerLogin("register", { name: byId("registerName").value.trim(), email: byId("registerEmail").value.trim(), password: byId("registerPassword").value }, "registerMessage"); });
    ["logoutButton", "headerLogout", "accountLogout"].forEach((id) => byId(id).addEventListener("click", logout));
    document.querySelectorAll("[data-password-toggle]").forEach((button) => button.addEventListener("click", () => {
      const input = byId(button.dataset.passwordToggle);
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      button.setAttribute("aria-label", visible ? "Sembunyikan password" : "Tampilkan password");
      button.title = visible ? "Sembunyikan password" : "Tampilkan password";
    }));
    byId("menuToggle").addEventListener("click", () => {
      const expanded = byId("menuToggle").getAttribute("aria-expanded") === "true";
      byId("menuToggle").setAttribute("aria-expanded", String(!expanded));
      byId("appSidebar").classList.toggle("is-open", !expanded);
    });
    byId("sidebarNav").addEventListener("click", (event) => {
      if (event.target.closest("a")) byId("appSidebar").classList.remove("is-open");
    });
    window.addEventListener("hashchange", routeForRole);
    byId("adminProductSearch").addEventListener("input", renderAdminProducts);
    byId("productForm").addEventListener("submit", saveProduct);
    byId("cancelProductEdit").addEventListener("click", () => { byId("productForm").reset(); fillProductForm({}); });
    byId("adminProductRows").addEventListener("click", async (event) => {
      const edit = event.target.closest("[data-edit-product]");
      const toggle = event.target.closest("[data-toggle-product]");
      if (edit) fillProductForm(productByCode(edit.dataset.editProduct) || products(true).find((item) => item.code === edit.dataset.editProduct));
      if (toggle) {
        try {
          const result = await api("products", "POST", { action: "setActive", code: toggle.dataset.toggleProduct, active: toggle.dataset.active === "1" });
          state.products = result.products;
          renderCatalog();
          showToast("Status produk diperbarui.");
        } catch (error) { showToast(error.message, true); }
      }
    });
    byId("criterionForm").addEventListener("submit", submitCriterion);
    byId("subcriterionForm").addEventListener("submit", submitSubcriterion);
    byId("criteriaRows").addEventListener("change", (event) => {
      const input = event.target.closest(".criterion-attribute");
      if (input) {
        const item = state.criteria.find((criterion) => (criterion.criterionKey || criterion.code) === input.dataset.key);
        if (item) item.attribute = input.value;
      }
    });
    byId("criteriaRows").addEventListener("input", (event) => {
      const input = event.target.closest(".criterion-weight");
      if (input) state.criteria.forEach((item) => {
        if ((item.criterionKey || item.code) === input.dataset.key) item.weight = Number(input.value);
      });
    });
    byId("subcriteriaRows").addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-subcriterion]");
      const button = event.target.closest("[data-delete-subcriterion]");
      if (edit) editSubcriterion(edit.dataset.editSubcriterion);
      if (button) deleteCriterion(button.dataset.deleteSubcriterion, true);
    });
    byId("cancelSubcriterionEdit").addEventListener("click", resetSubcriterionForm);
    byId("customCriteriaRows").addEventListener("click", (event) => {
      const button = event.target.closest("[data-delete-criterion]");
      if (button) deleteCriterion(button.dataset.deleteCriterion, false);
    });
    byId("staffForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api("staff", "POST", {
          username: byId("staffUsername").value.trim(),
          name: byId("staffName").value.trim(),
          password: byId("staffPassword").value,
          role: byId("staffRole").value,
        });
        byId("staffForm").reset();
        byId("staffMessage").textContent = "Akun staf berhasil dibuat.";
        await loadStaff();
      } catch (error) { byId("staffMessage").textContent = error.message; }
    });
    byId("refreshOrdersButton").addEventListener("click", () => loadOrders().catch((error) => showToast(error.message, true)));
    byId("printReceiptButton").addEventListener("click", () => window.print());
    byId("closeReceiptButton").addEventListener("click", () => byId("receiptDialog").close());
  }

  async function initialize() {
    byId("currentYear").textContent = String(new Date().getFullYear());
    attachEvents();
    renderCart();
    try {
      const session = await api("me", "GET");
      state.user = session.user || null;
      if (!state.user) {
        setAuthView(false);
        updateAuthPage();
        return;
      }
      loadCartForUser();
      setAuthView(true);
      const [catalog] = await Promise.all([api("products", "GET")]);
      state.products = catalog.products || [];
      await loadProtectedData();
      updateUser();
      renderCatalog();
      populateSizeOptions();
      renderCart();
      routeForRole();
      notice("", false);
      const lastSegment = window.location.pathname.replace(/\/+$/, "").split("/").pop();
      if (lastSegment === "login" || lastSegment === "register") {
        window.location.replace(appUrl());
      }
    } catch (error) {
      state.user = null;
      setAuthView(false);
      byId("authNotice").hidden = false;
      byId("authNotice").textContent = error.message;
      byId("authNotice").classList.add("notice-error");
    }
  }

  initialize();
})();
