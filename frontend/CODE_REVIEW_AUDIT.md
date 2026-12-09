# Laporan Audit Kode (Standards & Spec Review)

**Proyek:** Kios Sumber Urip POS Frontend  
**Tanggal:** 2026-12-09

---

## 1. Standards Review (Kualitas Kode, Code Smells & React Best Practices)

### A. React Anti-Patterns

1. **Sinkron `setState` di fase render (`src/context/store/StoreContext.jsx:87-91`)**
   - Pemanggilan `setPrevChatUserKey`, `setChatMessages`, dan `setDashboardAnalytics` dilakukan langsung saat render ketika `currentUserKey !== prevChatUserKey`, sehingga memicu render ulang tambahan.
   - **Rekomendasi:** Pindahkan reset state ke `useEffect` berbasis `currentUserKey` atau ke handler login/logout.
2. **Inline `Provider` value & Divergent Change (`src/context/store/StoreContext.jsx:373-408`)**
   - Objek `value={{ ... }}` pada `StoreContext.Provider` dibuat ulang pada setiap render dan menyatukan 10+ slice state yang tidak saling bergantung (katalog, transaksi, restock, cart, chat, analitik).
   - **Rekomendasi:** Memoize `value` dengan `useMemo`/`useCallback` atau pecah menjadi domain context terpisah.
3. **Dependency array `useEffect` tidak lengkap (`src/context/store/StoreContext.jsx:124`, `src/pages/AdminDashboardPage.jsx:86`)**
   - `useEffect` mereferensikan `user`, `branches`, `loadDashboardAnalytics`, dan `toast` tanpa mencantumkannya di dependency array.
   - **Rekomendasi:** Bungkus callback dengan `useCallback` atau lengkapi dependency array secara stabil.
4. **Dependency `ResizeObserver` tidak perlu (`src/components/common/PaginationBar.jsx:51`)**
   - `useEffect` untuk `ResizeObserver` memiliki dependency `[totalItems, itemsPerPage]` yang tidak digunakan di dalam observer.
   - **Rekomendasi:** Ubah dependency array menjadi `[]` (atau `[containerRef.current]` bila elemen muncul kondisional).
5. **Penggunaan index array sebagai `key` (`src/components/dashboard/DashboardSummaryTables.jsx:105`)**
   - `<tr>` menggunakan `key={idx}` yang kurang stabil saat data dipaginasi/diurutkan.
   - **Rekomendasi:** Gunakan kombinasi field unik baris atau fallback ke `idx` hanya jika tidak ada field identitas.

### B. Duplikasi Kode

6. **Mapping item keranjang berulang (`src/hooks/api/backendServices.js:97-103, 117-123`)**
   - `calculateDiscountsApi` dan `createTransactionApi` menduplikasi logika mapping array `items`.
   - **Rekomendasi:** Ekstrak helper `mapCartItemsForApi(items)`.
7. **Pengecekan mock mode manual (`src/components/layout/Layout.jsx:25`)**
   - Mengecek `import.meta.env.VITE_USE_MOCK_API === "true"` secara langsung padahal `isMockApiEnabled()` sudah diimpor dari `sessionHelpers`.
   - **Rekomendasi:** Gunakan `isMockApiEnabled()`.
8. **Normalisasi status risiko stok terduplikasi (`src/components/dashboard/DashboardAnalyticsSection.jsx:84-89`, `src/hooks/transaction/dashboardHooks.js:199-200`)**
   - Logika pencocokan string `kritis` / `waspada` / `aman` muncul di dua tempat.
   - **Rekomendasi:** Ekstrak helper `normalizeStockRisk(raw)`.
9. **Blok `<AutoSummaryCard>` berulang (`src/components/dashboard/DashboardSummaryTables.jsx:152-208`)**
   - 8 pemanggilan `<AutoSummaryCard>` ditulis berulang secara manual.
   - **Rekomendasi:** Render dari array konfigurasi section (`SUMMARY_SECTIONS`).

### C. Primitive Obsession, Data Clumps & Potensi Bug

10. **Konversi `Number(selectedBranchId)` & pencarian linear (`src/hooks/transaction/dashboardHooks.js:9, 21, 215`)**
    - `Number(selectedBranchId)` akan menghasilkan `NaN` bila `branchId` berupa string non-numerik (seperti `"BR01"` pada mock/integrasi); pada baris 215 juga dilakukan `Array.from(branchMap.values()).find(...)` di dalam loop padahal sudah ada `branchByName`.
    - **Rekomendasi:** Bandingkan dengan `String(...)` dan gunakan `branchByName.get(...)`.
11. **Magic string `'Jasa'` (`src/hooks/transaction/cartHooks.js:30, 109`, `src/components/master/MasterCatalogTab.jsx:152, 200`)**
    - Pengecekan kategori jasa mengandalkan literal string `'Jasa'`.
    - **Rekomendasi:** Gunakan flag boolean `isService`.
12. **Data Clump pada form katalog (`src/components/master/MasterCatalogTab.jsx:15-22`)**
    - 7 `useState` terpisah digunakan untuk satu form katalog.
    - **Rekomendasi:** Gabungkan menjadi satu state objek `form`.
13. **Fallback `snake_case || camelCase` berulang (`src/hooks/api/backendMappers.js:48-54, 182-197`)**
    - Pola `raw.a ?? raw.b` diulang di banyak field mapper.
    - **Rekomendasi:** Ekstrak helper `pick(obj, ...keys)`.
14. **Hardcoded storage key (`src/lib/api.js:66`)**
    - `'ksu_access_token'` di-hardcode di interceptor Axios.
    - **Rekomendasi:** Ekspor konstanta bersama dari modul auth storage.
15. **Query backend hanya diambil ID-nya (`src/pages/PosPage.jsx:83-91, 138-140`)**
    - `fetchProductsApi` membuang seluruh field produk dari response dan hanya membentuk `Set` ID untuk memfilter `items` lokal.
    - **Rekomendasi:** Gunakan hasil mapping langsung atau manfaatkan `filterPosItems` bila semua produk sudah dimuat.

---

## 2. Spec Compliance Review (Terhadap `API_CONTRACT.md` & Kebutuhan User)

### A. Kebutuhan Belum Lengkap / Parsial

1. **POS Filter Jasa pada Pencarian di Tab `Semua` (`src/pages/PosPage.jsx:75-140`)**
   - Saat user mengetik di kolom pencarian (`search`) dengan tab `Semua`, `PosPage` memfilter `items` menggunakan `backendProductIds` dari `GET /products`. Sesuai `API_CONTRACT.md`, `GET /products` tanpa `category=Jasa servis` mengecualikan item jasa, sehingga item jasa tidak muncul dalam hasil pencarian tab `Semua`.
   - **Rekomendasi:** Saat `categoryFilter === 'Semua'` dan `search` terisi, gabungkan juga item jasa yang cocok (atau panggil `GET /services?search=...`).
2. **Kelengkapan `/dashboard/summary` (`src/components/dashboard/DashboardSummaryTables.jsx:134-211`)**
   - `prediksi_permintaan_mingguan` dari `/dashboard/summary` belum dirender langsung di `DashboardSummaryTables.jsx` (saat ini prediksi permintaan mingguan hanya diambil dari `/dashboard/demand-forecast` di `DashboardAnalyticsSection.jsx`).
3. **Wrapper `PaginationBar` pada Card Sempit (`src/components/common/PaginationBar.jsx:76`)**
   - Barisan tombol `<nav>` sudah tetap 1 baris dengan `ResizeObserver`, namun wrapper luar masih memakai `flex-wrap` sehingga teks `"Menampilkan X–Y"` dan `<nav>` bisa terpisah menjadi 2 baris pada card yang sempit.

### B. Dead Code / Sisa Scope

- `src/hooks/api/backendServices.js:13-16`: `fetchHealthApi` tidak dipanggil setelah indikator health di `Layout.jsx` dihapus.
- `src/hooks/api/backendServices.js:18-24`: `fetchCustomersApi` tidak dipanggil (`fetchStoreInitialData` langsung memanggil `apiClient.get('/customers')`).
- `src/hooks/api/backendServices.js:34-37`: `fetchProductCostsApi` tidak dipanggil (`fetchStoreInitialData` langsung memanggil `apiClient.get('/products/costs')`).
- `src/hooks/api/backendServices.js:100-132`: Penanganan parameter `requestedDiscountPct` dan `discountReason` di `calculateDiscountsApi` / `createTransactionApi` tidak lagi dipakai setelah input diskon manual dihapus dari `PosCartPanel`.
- `src/hooks/api/backendMappers.js:173` & `src/components/ReceiptModal.jsx:129-136`: Mapping dan tampilan `discountReason` tidak lagi menerima input dari kasir.

### C. Kesesuaian Kontrak API

- Handler `428 ACTIVE_BRANCH_REQUIRED`, envelope error `data.error.{code,message,details}`, payload `camelCase`, `GET /products/costs`, `GET /transactions/:transactionId`, dan `POST /discounts/calculate` sudah sesuai dengan `API_CONTRACT.md`.
- Catatan minor: `backendMappers.js:144` membaca `raw.createdBy` yang menurut `API_CONTRACT.md` hanya dikembalikan untuk role `admin` (untuk `cashier` otomatis fallback ke `'Kasir'`).

---

## Ringkasan

- **Standards:** 15 temuan _(terberat: `setState` sinkron di fase render dan inline `Provider` value di `StoreContext.jsx`)_.
- **Spec:** 3 celah kepatuhan & 5 sisa dead code _(terberat: pencarian di tab `Semua` pada `PosPage.jsx` memakai `GET /products` sehingga menyembunyikan item jasa)_.

---

## 3. Audit Khusus React Hooks Best Practice

### A. Standards (Kualitas & Pola Penggunaan Hooks)

1. **Dependency array `useEffect` tidak lengkap / tidak tepat**
   - `src/context/store/StoreContext.jsx:124`: `useEffect` memakai `user` dan `branches`, namun dependency hanya `[currentUserKey, activeBranchId]`.
   - `src/pages/AdminDashboardPage.jsx:86`: `loadDashboardAnalytics` dan `toast` tidak tercantum di dependency array (sebaiknya `loadDashboardAnalytics` dibungkus `useCallback`).
   - `src/components/ChatbotWidget.jsx:54-64`: `isScrolledUp` dibaca di dalam `useEffect`, namun tidak masuk dependency array.
   - `src/components/common/PaginationBar.jsx:51`: `useEffect` untuk `ResizeObserver` memakai dependency `[totalItems, itemsPerPage]` yang tidak digunakan di dalam observer (cukup `[]`).
2. **`setState` sinkron di tengah fase render**
   - `src/context/store/StoreContext.jsx:87-91`: Memanggil `setPrevChatUserKey`, `setChatMessages`, dan `setDashboardAnalytics` langsung saat render; lebih bersih jika reset dipicu lewat `useEffect` atau handler login/logout.
   - `src/components/master/MasterDiscountTab.jsx:30-35`: Memakai pola `prevRule` saat render; cukup gunakan prop `key` pada komponen form saat `discountRule` berubah agar tidak memerlukan state `prevRule`.
3. **`Provider` value tanpa `useMemo` (`src/context/store/StoreContext.jsx:373-408`)**
   - Objek `value={{ ... }}` dibuat ulang di setiap render, menyebabkan seluruh consumer `useStore()` ikut me-render ulang setiap kali ada satu state yang berubah.
4. **State form terpecah (`src/components/master/MasterCatalogTab.jsx:15-22`)**
   - Menggunakan 7 `useState` terpisah untuk satu form katalog (lebih rapi jika digabung menjadi satu objek state `form`).

### B. Spec & Kesesuaian Kebutuhan Hooks

- **Hooks yang sudah tepat sasaran:** Tidak ada `useMemo`/`useCallback` yang mubazir, dan seluruh `useEffect` untuk sinkronisasi eksternal (event `Escape`, `ResizeObserver`, auto-scroll DOM, interceptor `401`/`428`, deferred toast di `ProtectedRoute`, serta fetch API) sudah sesuai kebutuhan.
- **Konvensi struktur `src/hooks/`:** Dari 14 file di `src/hooks/`, hanya `src/hooks/ui/usePagination.js` yang merupakan React hook (`use*`). 13 file lainnya (`*Hooks.js`, `*Service.js`, `backendMappers.js`, `sessionHelpers.js`) adalah fungsi murni JavaScript tanpa hooks React, sehingga lebih tepat berada di `src/services/` atau `src/domain/`.

---

## 4. Audit Logika Bisnis & Custom Hooks Hardcode pada Pages & Components (2026-12-10)

**Ringkasan:**

- Tidak ditemukan akses `localStorage`/`sessionStorage` langsung maupun definisi custom hook `useSomething` inline di `src/pages/` atau `src/components/`.
- Masih ditemukan **logika bisnis, kalkulasi domain, pemanggilan API langsung, dan orkestrasi `useState`/`useEffect` (hook-like logic) yang di-hardcode** di beberapa page dan component.

### A. Temuan pada `src/pages/`

1. **`src/pages/AdminAnalyticsPage.jsx` _(Berat — 1082 baris)_**
   - **Direct API call & inline fetch hook (`40`, `246–258`):** Memanggil `apiClient.get('/dashboard/analytics', { params: filter })` dengan `useState` + `useEffect` langsung di page.
     - **Rekomendasi:** Pindahkan ke `src/hooks/api/backendServices.js` dan bungkus dengan custom hook di `src/hooks/transaction/`.
   - **Kalkulasi & agregasi bisnis hardcoded (`271–374`):** `const analytics = useMemo(...)` menghitung `avgNota`, agregasi/delta mingguan (`avgMingguan`, `mingguTerbaik`, `selisihTerbaik`), merge margin & share kategori + bucketing top-5 `"Lainnya"` (`kategoriMatrix`, `donutData`), rata-rata weekday vs weekend (`diffWeekendPct`), serta kepatuhan diskon (`diskonSorted`, `lewatCount`).
   - **Helper format & konstanta duplikat (`49–58`, `60–62`, `67–83`, `172–175`):** Konstanta `HARI`/`HARI_LENGKAP`, helper `rp` (duplikat `formatRupiah` di `src/lib/utils.js`), `ringkas`, `persen`, `formatLocalDate`, `getInitialFilter`, serta kalkulasi `marginPct` di `CleanTooltip`.
     - **Rekomendasi:** Ekstrak agregasi analitik ke `src/hooks/transaction/` dan helper format/tanggal ke `src/lib/utils.js`.

2. **`src/pages/PosPage.jsx` _(Sedang — 310 baris)_**
   - **Direct API call & debounced hook logic (`15`, `65–133`):** Memanggil `fetchProductsApi` dan `calculateDiscountsApi` dengan `useState` + `useEffect` + `useRef` (debounce) langsung di page.
     - **Rekomendasi:** Ekstrak ke custom hook di `src/hooks/transaction/` atau `src/hooks/catalog/`.
   - **Kalkulasi & validasi bisnis (`136–140`, `148–165`, `183–197`):** Rekonsiliasi `backendQuote?.totals` vs `localTotals`, perhitungan pembayaran/kembalian (`numericPaid`, `changeAmount`, `isCashShort`), filter `categoryTabs`/`filteredItems`, dan validasi checkout `'Tunai'` di `handleCheckout`.
     - **Rekomendasi:** Pindahkan ke `src/hooks/transaction/cartHooks.js`.

3. **`src/pages/TransactionsPage.jsx` _(Ringan)_**
   - **Direct API call & aturan hidrasi detail (`15–18`, `46–61`):** `handleOpenReceipt` menentukan `needsItems || needsAdminProfit` dan memanggil `fetchTransactionDetailApi` / `fetchTransactionReceiptApi` langsung di page.
     - **Rekomendasi:** Pindahkan ke `src/hooks/transaction/transactionService.js` atau `StoreContext`.

4. **`src/pages/AdminRestockPage.jsx` _(Ringan)_**
   - **Filter & percabangan status machine hardcoded (`31`, `73–79`, `110–113`, `298–375`):** Filter `items.filter((i) => i.category !== 'Jasa')`, aturan `statusRestock: ['Habis']`, serta percabangan dual state-machine (`'Draft'`/`'Diajukan'` vs `'draft'`/`'approved'`/`'ordered'`).
     - **Rekomendasi:** Pindahkan ke `src/hooks/restock/restockHooks.js` dan `src/hooks/catalog/`.

5. **`src/pages/AdminInventoryPage.jsx` _(Ringan)_**
   - **Agregasi risiko stok hardcoded (`41–48`):** Loop perhitungan `riskCounts` (`kritis`/`waspada`/`aman`) dengan pengecekan `item.category === 'Jasa' || item.isActive === false`.
     - **Rekomendasi:** Ekstrak menjadi helper murni (mis. `computeStockRiskCounts`) di `src/hooks/catalog/stockHooks.js`.

6. **`src/pages/LoginPage.jsx` _(Ringan)_**
   - **Cek env manual & kredensial/routing hardcoded (`8`, `33`, `45–49`, `228–251`):** Mengecek `import.meta.env.VITE_USE_MOCK_API === "true"` (duplikasi `isMockApiEnabled()`), hardcode kredensial demo (`"password123"`, `"kasir01"`, `"admin01"`), serta mapping route per role (`admin` → `/admin/dashboard`, selainnya → `/pos`).
     - **Rekomendasi:** Gunakan `isMockApiEnabled()`, pindahkan data demo ke `src/data/`, dan ekstrak helper route per role ke `src/hooks/auth/sessionHelpers.js`.

- **Pages yang sudah bersih:** `AdminDashboardPage.jsx` _(sebagian besar bersih; hanya ada `useEffect` pemanggil `loadDashboardAnalytics` di baris `46–61`)_ dan `AdminMasterPage.jsx`.

---

### B. Temuan pada `src/components/`

1. **`src/components/analytics/StockForecast.jsx`**
   - **Skema & utilitas export CSV (`3–4`, `7–16`):** Konstanta `KOLOM`/`JUDUL` dan fungsi serialisasi/download CSV (`unduh`) di-hardcode di komponen.
   - **Label status & agregasi inline (`23`):** Daftar status `['Habis', 'Restock segera', 'Waspada']` dan `rows.filter(...).length` di JSX.
   - **Rekomendasi:** Pindahkan helper CSV ke `src/lib/` dan skema/agregasi status ke `src/hooks/`.

2. **`src/components/pos/PosCatalogPanel.jsx`**
   - **Aturan kategori, stok, & kalkulasi harga diskon (`123–136`, `179–181`):** Hardcode pengecekan `"Jasa"` / `"Suku Cadang"`, `outOfStock`, lookup `itemDiscountRate`, dan perhitungan `item.price * (1 - itemDiscountRate / 100)` di komponen UI.
   - **Rekomendasi:** Pindahkan ke `src/hooks/transaction/cartHooks.js` atau `src/hooks/catalog/stockHooks.js`.

3. **`src/components/pos/PosCartPanel.jsx`**
   - **Kalkulasi & filter inline di JSX (`32`, `161`, `277`):** Agregasi `cart.reduce(...)`, filter pelanggan aktif, dan perhitungan kurang bayar (`totals.total - Math.max(0, Math.round(numericPaid))`) langsung di JSX.
   - **Rekomendasi:** Sediakan field `totalItemsCount`, `shortfallAmount`, dan daftar pelanggan aktif dari hook POS/cart.

4. **`src/components/master/MasterDiscountTab.jsx`**
   - **Metadata domain & aturan validasi hardcoded (`7–12`, `14–35`, `77–83`, `114–123`, `180–186`, `266–269`):** `CUSTOMER_TYPE_DESCRIPTIONS` hardcoded di komponen, transformasi state form (`buildRatesState`, `buildCategoryLimitsState`), validasi batas diskon `0%–100%` (`minPct > maxPct`), dan aturan khusus `'umum'` (0%).
   - **Rekomendasi:** Pindahkan `CUSTOMER_TYPE_DESCRIPTIONS` ke `src/data/appConfig.js` serta transformasi/validasi diskon ke `src/hooks/catalog/discountHooks.js`.

5. **`src/components/master/MasterCatalogTab.jsx`**
   - **Aturan kategori ke satuan & visibilitas stok (`18`, `38`, `161–163`, `211`):** Hardcode string `"Jasa"` / `.toLowerCase().includes("jasa")` untuk menentukan satuan `"Layanan"` vs `"Pcs"` dan menyembunyikan input stok.
   - **Rekomendasi:** Gunakan flag `isService` / helper di `src/hooks/catalog/`.

6. **`src/components/layout/Layout.jsx`**
   - **Akses env langsung & registrasi handler API (`28`, `50–56`):** Duplikasi `import.meta.env.VITE_USE_MOCK_API === "true"` serta pemanggilan `setActiveBranchRequiredHandler` di `useEffect` komponen.
   - **Rekomendasi:** Gunakan `isMockApiEnabled()` dan pindahkan wiring interceptor ke custom hook.

7. **`src/components/ReceiptModal.jsx`**
   - **Lookup label & formatting tanggal inline (`18–24`):** Lookup `CUSTOMER_TYPES` dengan fallback `'Umum'` dan `toLocaleString('id-ID', ...)` di komponen.
   - **Rekomendasi:** Pindahkan ke `src/lib/utils.js`.

8. **`src/components/common/ProtectedRoute.jsx`**
   - **Mapping route default per role (`50`) & orkestrasi toast guard (`12–28`):** Hardcode `user?.role === "admin" ? "/admin/dashboard" : "/pos"`.
   - **Rekomendasi:** Ekstrak `getDefaultRouteForRole` ke `src/hooks/auth/sessionHelpers.js`.

9. **Temuan minor UI/konstanta:**
   - `src/components/ChatbotWidget.jsx` (`18–20`): filter `CHATBOT_QUICK_PROMPTS` per role.
   - `src/components/layout/SidebarNav.jsx` (`23`, `47–50`): grouping `OPERATIONAL_KEYS`.
   - `src/components/layout/GuideModal.jsx` (`29–48`): nama cabang hardcoded pada teks panduan.

- **Components yang sudah bersih:** `ConfirmModal.jsx`, `EmptyState.jsx`, `ErrorBoundary.jsx`, `PageHeader.jsx`, `PaginationBar.jsx`, `SearchInput.jsx`, `MasterBranchesTab.jsx`, dan `MasterCategoriesTab.jsx`.

---

## 5. Audit Manajemen State Global pada `src/context` (2026-12-10)

**Ringkasan:**

- Sebagian besar state global aplikasi (`user`, `branches`, `activeBranch`, `items`, `categories`, `transactions`, `restockDrafts`, `discountRule`, `customers`, `cart`, `posCheckout`, `chatMessages`, `dashboardAnalytics`, `toasts`) sudah berada di `src/context/` (`AuthContext`, `StoreContext`, `ToastContext`).
- `src/App.jsx`, `src/main.jsx`, `src/pages/`, dan `src/components/` bersih dari akses langsung `localStorage`/`sessionStorage`/`document.cookie` maupun variabel `let` mutable di level modul.
- Namun manajemen state global **belum sepenuhnya 100% terisolasi di `src/context/`** karena masih ada kebocoran storage, global callback mutable, dan server/domain state yang dikelola lokal di page.

### A. Kebocoran `localStorage` di Luar `src/context/`

1. **`src/lib/api.js:64–73`** — Membaca `localStorage.getItem('ksu_access_token')` langsung dengan key hardcoded di interceptor Axios.
   - **Solusi:** Ekspor helper `loadStoredToken()` (dan konstanta `TOKEN_STORAGE_KEY`) dari `src/context/auth/authStorage.js`, lalu panggil `loadStoredToken()` di dalam interceptor `apiClient`.
2. **`src/hooks/auth/authService.js:89–91`** — Menulis `localStorage.setItem("ksu_access_token", accessToken)` langsung sebelum `fetchBackendBranches()`.
   - **Solusi:** Gunakan `saveStoredToken(accessToken)` dari `src/context/auth/authStorage.js` (atau kembalikan token ke `AuthContext` untuk disimpan melalui `authStorage.js` sebelum memanggil `fetchBackendBranches()`).

### B. Mutable Global Handler di Level Modul & Komponen

3. **`src/lib/api.js:6–21` & `src/components/layout/Layout.jsx:50–56`** — `api.js` menyimpan callback global mutable (`onUnauthorizedCallback`, `onActiveBranchRequiredCallback`), dan `Layout.jsx` mendaftarkan `setActiveBranchRequiredHandler(...)` langsung di komponen UI.
   - **Solusi:** Pindahkan registrasi handler `onActiveBranchRequired` ke `AuthContext` atau `StoreContext` (atau gunakan custom event / callback yang di-inject saat provider mount, serta pastikan `AuthContext.jsx:50` membersihkan `setUnauthorizedHandler(null)` saat unmount). Untuk fokus input cabang di `Layout.jsx`, cukup trigger melalui state/event dari context atau toast notification tanpa mendaftarkan interceptor API di komponen UI.

### C. Server / Domain State yang Masih Disimpan Lokal di `src/pages/`

4. **`src/pages/AdminAnalyticsPage.jsx:246–258`** — Memanggil `apiClient.get('/dashboard/analytics')` dan menyimpan `data` analitik di `useState` lokal page.
   - **Solusi:** Tambahkan state `analyticsData` beserta loader `loadAnalytics(filter)` di `StoreContext` (atau context khusus `AnalyticsContext`), sejajar dengan `dashboardAnalytics` / `loadDashboardAnalytics` yang sudah dipakai `AdminDashboardPage.jsx`.
5. **`src/pages/PosPage.jsx:65–133`** — Memanggil `fetchProductsApi` dan `calculateDiscountsApi` lalu menyimpan `backendProductIds` dan `backendQuote` di `useState` lokal page.
   - **Solusi:** Pindahkan `backendProductIds` (atau hasil pencarian produk POS) dan `backendQuote` ke dalam `StoreContext` bersama `cart` dan `posCheckout` (atau bungkus dalam custom hook yang tersinkron dengan `StoreContext` sehingga state POS terpusat).
6. **`src/pages/TransactionsPage.jsx:46–61`** — Mengambil detail/nota transaksi dari API saat modal dibuka dan menyimpannya hanya di `selectedReceipt` lokal.
   - **Solusi:** Buat action `hydrateTransactionDetail(transactionId, isAdmin)` di `StoreContext` yang mengambil detail dari `backendServices.js`, lalu memperbarui item transaksi terkait di array `transactions` pada `StoreContext` agar ter-cache dan konsisten lintas komponen.

### D. Perapihan Internal `src/context/`

7. **Orkestrasi bisnis & mock-vs-API gemuk di `AuthContext.jsx:115–186` dan `StoreContext.jsx:280–561`**
   - **Solusi:** Pindahkan seluruh fungsi orkestrasi mock-vs-API (CRUD cabang, transaksi, stok, katalog, kategori, diskon, restock) ke layer service/hooks (`src/hooks/`), sehingga `AuthContext` dan `StoreContext` cukup memegang state, setter, dan delegasi tipis ke service.
8. **`setState` sinkron saat fase render (`src/context/store/StoreContext.jsx:112–116`)**
   - **Solusi:** Pindahkan reset `chatMessages` dan `dashboardAnalytics` saat `currentUserKey` berubah ke dalam `useEffect` (atau dipicu langsung pada handler login/logout).
9. **Coupling UI di `ToastContext.jsx:31`**
   - **Solusi:** Pindahkan `<ToastList />` ke `Layout.jsx` / `App.jsx` (sebagai sibling consumer `useToast()`), agar `ToastContext.jsx` murni mengelola state dan API `toasts` tanpa me-render elemen UI.

---

## 6. Rencana Refactor Arsitektur: Pemisahan `src/services/` & `src/hooks/` (2026-12-10)

**Tujuan:** Memisahkan fungsi pure JavaScript / HTTP API / aturan domain (non-React) ke `src/services/` dan menyisakan `src/hooks/` khusus untuk React custom hooks (`use*`).

### A. Pemetaan Folder Target

1. **`src/lib/api.js`**
   - Tetap hanya menyimpan konfigurasi `apiClient` (Axios instance, `baseURL`, dan interceptor global `401`/`428`).
2. **`src/services/`** _(Pure JS, API calls, mapper, & logika bisnis murni tanpa React hooks)_
   - `src/services/api/` ← `backendServices.js`, `backendMappers.js` _(satu-satunya layer yang memanggil `apiClient.get/post/put/patch/delete`)_
   - `src/services/auth/` ← `authService.js`, `sessionHelpers.js`
   - `src/services/catalog/` ← `categoryBranchHooks.js`, `discountHooks.js`, `itemHooks.js`, `stockHooks.js`
   - `src/services/chatbot/` ← `chatbotHooks.js`
   - `src/services/restock/` ← `restockHooks.js`
   - `src/services/transaction/` ← `cartHooks.js`, `dashboardHooks.js`, `transactionService.js`
3. **`src/hooks/`** _(Khusus React custom hooks `use_`dengan`useState`/`useEffect`/`useMemo`/`useContext`)\*
   - `src/hooks/ui/usePagination.js`
   - Custom hooks baru hasil ekstraksi dari `src/pages/` & `src/components/` (seperti `useAnalytics`, `usePosCatalogSearch`, `usePosQuote`, dll.) yang memanggil `src/services/` atau `src/context/`.
4. **`src/context/`**
   - Mengelola state global & memanggil `src/services/` untuk sinkronisasi data lintas halaman.
5. **`src/pages/` & `src/components/`**
   - Bebas dari `apiClient` maupun pemanggilan langsung `backendServices.js`; cukup berinteraksi melalui `src/context/` dan custom hooks di `src/hooks/`.

### B. Langkah Eksekusi Nanti

1. Pindahkan modul non-hook dari `src/hooks/` ke `src/services/` sesuai pemetaan di atas.
2. Perbarui seluruh import path di `src/` dan `testing/` (termasuk `testing/hooks.test.js` dan dokumentasi di `README.md`).
3. Pindahkan panggilan API langsung di `AdminAnalyticsPage.jsx`, `PosPage.jsx`, dan `TransactionsPage.jsx` ke `src/services/api/` + `src/context/` atau custom hooks di `src/hooks/`.
4. Jalankan `npm test` dan `npm run build` untuk memastikan seluruh test dan build tetap hijau.

---

## 7. Evaluasi Kepatuhan Separation of Concerns (SoC) (2026-12-10)

**Status:** **Parsial (Belum 100% konsisten)** — Struktur folder sudah memisahkan tanggung jawab (`pages/`, `components/`, `context/`, `hooks/`, `data/`, `lib/`), namun masih terdapat beberapa titik kontrol ganda dan kebocoran antar-layer.

### A. Evaluasi Konsistensi Titik Kontrol (*Single Source of Truth*)

1. **Token & `localStorage`:** Belum satu titik kontrol — selain di `src/context/auth/authStorage.js`, key `'ksu_access_token'` masih dibaca/ditulis langsung di `src/lib/api.js:66` dan `src/hooks/auth/authService.js:90`.
2. **Flag Mock API:** Sudah tersedia `isMockApiEnabled()` di `src/hooks/auth/sessionHelpers.js`, tetapi masih dicek manual lewat `import.meta.env.VITE_USE_MOCK_API === "true"` di `src/pages/LoginPage.jsx:8` dan `src/components/layout/Layout.jsx:28`.
3. **Endpoint API Call:** Mayoritas terpusat di `src/hooks/api/backendServices.js`, tetapi `src/pages/AdminAnalyticsPage.jsx:249` masih memanggil `apiClient.get('/dashboard/analytics')` langsung.
4. **Konstanta & Formatter Domain:** `formatRupiah` di `src/lib/utils.js` diduplikasi oleh `rp` di `src/pages/AdminAnalyticsPage.jsx:60`; `CUSTOMER_TYPE_DESCRIPTIONS` berada di `src/components/master/MasterDiscountTab.jsx:7-12` bukan di `src/data/appConfig.js`; pengecekan literal `"Jasa"` masih tersebar di beberapa file.
5. **State Domain Global:** Mayoritas berada di `StoreContext` / `AuthContext`, tetapi data analitik (`AdminAnalyticsPage`), quote/search POS (`PosPage`), dan detail nota (`TransactionsPage`) masih dikelola lokal di masing-masing page.

### B. Evaluasi SoC (_Separation of Concerns_)

- **UI (`pages/` & `components/`):** Masih menyimpan logika bisnis, validasi, dan API fetch (`AdminAnalyticsPage.jsx`, `PosPage.jsx`, `PosCatalogPanel.jsx`, `MasterDiscountTab.jsx`, `StockForecast.jsx`).
- **Context (`src/context/`):** Masih mencampur manajemen state dengan orkestrasi mock-vs-API (`StoreContext.jsx`, `AuthContext.jsx`) serta rendering UI `<ToastList />` di `ToastContext.jsx:31`.
- **Hooks (`src/hooks/`):** Masih mencampur React custom hook (`usePagination.js`) dengan 13 modul pure JS/service non-hook (rencana pemisahannya ke `src/services/` sudah dicatat pada Bagian 6).

---

## 8. Temuan Tambahan: Bug Runtime, Keamanan, Performa, A11y, Tooling & Test Coverage (2026-12-10)

### A. Bug Runtime, Keamanan & Error Handling

1. **Bug `TypeError` pada `428 ACTIVE_BRANCH_REQUIRED` (`src/components/layout/Layout.jsx:51–54` vs `src/context/toast/ToastContext.jsx:21–26`)**
   - `Layout.jsx:52` memanggil `toast.warning(...)`, padahal `ToastContext.jsx` hanya menyediakan `toast.success`, `toast.error`, dan `toast.info` (`toast.warning` bernilai `undefined` dan akan crash saat API mengembalikan `428`).
   - **Solusi:** Tambahkan method `warning` di `ToastContext.jsx` (beserta style-nya di `ToastList.jsx`) atau gunakan `toast.info`/`toast.error`.
2. **CSV Formula Injection (`src/components/analytics/StockForecast.jsx:7–16`)**
   - `unduh(rows)` sudah melakukan escaping tanda kutip ganda, tetapi belum menetralkan karakter awal formula spreadsheet (`=`, `+`, `-`, `@`, `\t`, `\r`) pada nilai `cabang` atau `produk`.
   - **Solusi:** Prefix sel yang diawali karakter formula dengan apostrof (`'`) sebelum dibungkus tanda kutip.
3. **Silent `catch` blocks (`src/pages/PosPage.jsx:92–94, 124–126`, `src/context/store/StoreContext.jsx:139–144, 303–305`, `src/hooks/auth/authService.js:25–27`)**
   - Error jaringan/API ditelan diam-diam tanpa feedback ke pengguna atau pelaporan error yang memadai.
   - **Solusi:** Tampilkan notifikasi/indikator fallback atau catat error secara terstruktur saat request gagal.
4. **Tidak ada `AbortController` pada `useEffect` fetch (`AdminAnalyticsPage.jsx:248–258`, `PosPage.jsx:71–133`, `StoreContext.jsx:118–152`, `AuthContext.jsx:58–83`, `AdminDashboardPage.jsx:46–61`)**
   - Hanya menggunakan flag boolean `cancelled`/`aktif` tanpa membatalkan HTTP request yang sedang berjalan.
   - **Solusi:** Buat `AbortController` di dalam `useEffect`, kirim `{ signal: controller.signal }` ke `apiClient`, dan panggil `controller.abort()` di cleanup.
5. **Cakupan `ErrorBoundary` (`src/App.jsx:29, 108–117`, `src/components/common/ErrorBoundary.jsx:40–46`)**
   - `<ErrorBoundary>` hanya membungkus `<StoreProvider>` dan `<Routes>`, sehingga `<BrowserRouter>`, `<ToastProvider>`, dan `<AuthProvider>` tidak terlindungi; tombol recovery hanya memakai `window.location.reload()`.
   - **Solusi:** Pindahkan `<ErrorBoundary>` ke level root aplikasi di `App.jsx`.

### B. Performa & Memory Leak

6. **Belum ada route-level code splitting (`src/App.jsx:7–14`)**
   - Seluruh 8 halaman di-import statis (termasuk `AdminAnalyticsPage.jsx` dan `StockForecast.jsx` yang memakai `recharts`), sehingga halaman kasir `/pos` ikut mengunduh bundle chart admin.
   - **Solusi:** Gunakan `React.lazy()` dan `<Suspense>` untuk halaman admin (terutama `AdminAnalyticsPage`).
7. **Uncleaned `setTimeout` (`src/context/toast/ToastContext.jsx:16–18`)**
   - Timer auto-dismiss pada `addToast` tidak disimpan/dibersihkan saat toast ditutup manual atau provider unmount.
   - **Solusi:** Simpan timer ID di `useRef` map dan bersihkan via `clearTimeout` pada `removeToast` dan cleanup `useEffect`.
8. **Provider value belum di-memoize (`ToastContext.jsx:29`, `AuthContext.jsx:189–203`)**
   - Objek `value={{ ... }}` dibuat ulang tiap render; khususnya `ToastContext` memicu re-run `useEffect` di `Layout.jsx:56` dan `ProtectedRoute.jsx:28`.
   - **Solusi:** Memoize `value` dengan `useMemo` dan fungsi handler dengan `useCallback`.

### C. Aksesibilitas (a11y)

9. **Focus management modal (`ConfirmModal.jsx:28–80`, `ReceiptModal.jsx:26–172`, `GuideModal.jsx:6–73`)**
   - Sudah memakai `role="dialog"` dan `aria-modal="true"`, namun belum memindahkan fokus saat dibuka, belum memiliki focus trap, dan belum mengembalikan fokus ke pemicu saat ditutup (`GuideModal` juga masih bergantung pada `Layout.jsx` untuk `Escape`).
10. **Asosiasi `<label>`, `aria-pressed`, & ikon dekoratif**
    - `<label>` di `AdminAnalyticsPage.jsx:455–533` belum terhubung via `htmlFor`/`id`.
    - Tombol segmented/toggle di `PosCartPanel.jsx:93–128`, `TransactionsPage.jsx:85–116`, dan `AdminInventoryPage.jsx:120–139` belum memakai `aria-pressed` (dan grup tipe pelanggan belum memakai `role="group"`).
    - Ikon dekoratif di `AdminAnalyticsPage.jsx` (`409, 421, 437, 447, 456, 470, 545`) dan `ToastList.jsx` (`22, 25, 27, 38`) belum memakai `aria-hidden="true"`.

### D. Tooling, Konfigurasi & Dead Code

11. **Belum ada ESLint, Prettier, Typecheck, & Coverage config (`package.json:6–32`, `vite.config.js:13–18`)**
    - Tidak ada `eslint`, `prettier`, `jsconfig.json`/`tsconfig.json`, maupun `@vitest/coverage-v8`.
12. **Konfigurasi kecil & Dead Export**
    - `"recharts": "2.15.4"` di `package.json:20` di-pin exact version (lainnya memakai `^`).
    - `index.html` belum memiliki `<link rel="icon">`.
    - `PARTNER_DISCOUNT_RATE` di `src/data/mockData.js:1` tidak digunakan di mana pun.

### E. Celah Test Coverage (`testing/`)

13. **Interceptor `src/lib/api.js:64–87`:** Header `Bearer` token serta callback `401`/`428` belum memiliki unit test.
14. **`src/hooks/api/backendServices.js`:** 17 dari 27 fungsi API (termasuk `fetchStoreInitialData`, `calculateDiscountsApi`, `createTransactionApi`, `fetchDashboardSummaryApi`, `fetchRestockRecommendationsApi`, `fetchDemandForecastApi`) belum diuji langsung.
15. **Halaman & komponen kritis:** `testing/admin-analytics.test.jsx` baru menguji 1 skenario dasar; filter tanggal/kategori/tipe, error state API, tab `Produk`/`Waktu`/`Diskon`, dan export CSV di `StockForecast.jsx` belum teruji.
16. **Utilitas & hooks lain:** `cn` (`utils.js:7`), `fromBackendCustomerType` & `mapBackendCategory` (`backendMappers.js`), `usePagination` (`usePagination.js`), serta `fetchInitialSession` & `logoutUser` (`authService.js`) belum memiliki unit test langsung.

### F. Catatan Sinkronisasi Dokumen

17. **Referensi file lama pada Bagian 1 & 2 dokumen ini:** Item yang menyebut `DashboardSummaryTables.jsx` dan `DashboardAnalyticsSection.jsx` merujuk pada komponen dashboard lama yang saat ini sudah tidak ada di `src/components/`.

---

## 9. Log Eksekusi Perbaikan (Fase 1–3, 2026-12-10)

### Fase 1 — Bug Kritis, Keamanan, SoC, & React Anti-Patterns ✅

- **Bug `428` & `ToastContext`:** Menambahkan `toast.warning(...)`, cleanup timer `setTimeout`, memoize `value` & `toast`, `useOptionalToast()`, dan memindahkan `<ToastList />` ke `AppRoutes` di `src/App.jsx`.
- **Isolasi Token & Handler Global (SoC):** Menambahkan `saveStoredToken()` di `src/context/auth/authStorage.js`, menghapus akses `localStorage` langsung di `src/lib/api.js` dan `src/services/auth/authService.js`, memindahkan registrasi `setActiveBranchRequiredHandler` ke `AuthContext.jsx` (dengan cleanup saat unmount), serta mengganti pengecekan env manual di `Layout.jsx` & `LoginPage.jsx` dengan `isMockApiEnabled()`.
- **React Anti-Patterns & Root `ErrorBoundary`:** Menghapus `setState` sinkron saat fase render di `StoreContext.jsx` (diganti `useEffect`), memoize `StoreContext` & `AuthContext`, memperbaiki dependency array di `AdminDashboardPage.jsx`, `ChatbotWidget.jsx`, & `PaginationBar.jsx`, serta membungkus root `App()` dengan `<ErrorBoundary>`.
- **Keamanan CSV & Dead Export:** Menambahkan `escapeCsvCell` di `src/components/analytics/StockForecast.jsx` untuk mencegah CSV formula injection, dan menghapus dead export `PARTNER_DISCOUNT_RATE` dari `src/data/mockData.js`.

### Fase 2 — Pemisahan `src/services/` vs `src/hooks/` & Ekstraksi Pages ✅

- **Pemisahan Layer:** Memindahkan 13 modul non-hook ke `src/services/` (`api/`, `auth/`, `catalog/`, `chatbot/`, `restock/`, `transaction/`) dengan penamaan `*Service.js`, memperbarui seluruh import di `src/`, `testing/`, dan `README.md`.
- **Ekstraksi Pages:**
  - `AdminAnalyticsPage.jsx` → `fetchDashboardAnalyticsApi` (`backendServices.js`), `analyticsService.js`, dan `useAdminAnalytics.js` (`src/hooks/analytics/`).
  - `PosPage.jsx` → `usePosBackendSync.js` (`src/hooks/pos/`) serta `reconcilePosTotals`, `computePaymentSummary`, dan `validatePosCheckout` (`cartService.js`).
  - `AdminInventoryPage.jsx` → `computeStockRiskCounts` (`stockService.js`).
  - `TransactionsPage.jsx` → `hydrateTransactionDetail` (`StoreContext.jsx`).

### Fase 3 — Code Splitting, Aksesibilitas (a11y), & Unit Test Coverage ✅

- **Code Splitting:** Menerapkan `React.lazy()` + `<Suspense>` untuk seluruh halaman Admin (`AdminDashboardPage`, `AdminInventoryPage`, `AdminMasterPage`, `AdminRestockPage`, `AdminAnalyticsPage`) di `src/App.jsx`.
- **Aksesibilitas (a11y):** Menambahkan `useModalFocus` (`src/hooks/ui/useModalFocus.js`) untuk initial focus, Tab focus-trap, Escape, & focus restoration pada `ConfirmModal.jsx`, `ReceiptModal.jsx`, dan `GuideModal.jsx`; menambahkan `htmlFor`/`id` & `aria-hidden="true"` di `AdminAnalyticsPage.jsx`; serta `aria-pressed` / `role="group"` pada `PosCartPanel.jsx`, `TransactionsPage.jsx`, dan `AdminInventoryPage.jsx`.
- **Unit Test Coverage:** Menambahkan `testing/api-interceptors.test.js` (interceptor `Bearer`, `401`, `428`, dan `cn()`) serta skenario error state API & sanitasi CSV formula injection di `testing/admin-analytics.test.jsx`.

### Sisa Opsional (Belum Dikerjakan)

- Setup tooling linter/formatter/coverage (`eslint`, `prettier`, `@vitest/coverage-v8`) dan penambahan `<link rel="icon">` di `index.html`.
- Catatan sinkronisasi: Referensi `DashboardSummaryTables.jsx` dan `DashboardAnalyticsSection.jsx` pada Bagian 1–2 dokumen ini adalah artefak komponen lama yang sudah tidak ada di `src/components/`.


---

## 10. Log Pembersihan Mock Mode & Single-Focus Refactor (2026-12-10)

### A. Pembersihan `mockData.js` pada Mode Backend (`VITE_USE_MOCK_API=false`) ✅
- `DEFAULT_DISCOUNT_RULE` dipindahkan ke `src/data/appConfig.js` (dan `backendMappers.js`, `cartService.js`, `transactionService.js`, `chatbotService.js` mengimpor dari `appConfig.js`).
- `StoreContext.jsx` & `authStorage.js` kini menginisialisasi state dengan `[]` / `null` / `DEFAULT_DISCOUNT_RULE` saat `!isMockApiEnabled()` (tidak memuat `mockData.js` ke state produksi).
- `authService.js` (`fetchBackendBranches`) tidak lagi fallback ke `DEFAULT_BRANCHES` jika endpoint gagal, dan `LoginPage.jsx` tidak lagi membaca `DEFAULT_BRANCHES.length`.

### B. Refactor Single-Focus per File (SoC / SRP) ✅
- **`src/lib/csv.js`:** Helper generik `escapeCsvCell` dan `exportRowsToCsv` dipisahkan dari `StockForecast.jsx`.
- **`src/lib/utils.js`:** `formatDateTimeId` dan `getCustomerTypeLabel` dipisahkan dari `ReceiptModal.jsx`.
- **`src/services/auth/sessionHelpers.js`:** `getDefaultRouteForRole(role)` menjadi satu titik kontrol routing untuk `ProtectedRoute.jsx`, `App.jsx` (`RootRedirect`), dan `LoginPage.jsx`.
- **`src/services/catalog/discountService.js` & `src/data/appConfig.js`:** `CUSTOMER_TYPE_DESCRIPTIONS`, `buildDiscountRatesState`, `serializeDiscountRates`, `buildCategoryLimitsState`, dan `validateCategoryDiscountLimits` dipisahkan dari `MasterDiscountTab.jsx`.
- **`src/services/transaction/cartService.js`:** `getCatalogItemMeta` dipisahkan dari `PosCatalogPanel.jsx`.
- **`src/components/analytics/AnalyticsPrimitives.jsx`:** `Card`, `KpiCard`, `CleanTooltip`, `MarginBadge`, dan `LoadingSkeleton` dipisahkan dari `AdminAnalyticsPage.jsx`.


---

## 11. Log Penyelesaian Separation of Concerns (SoC) Penuh (2026-12-10)

- **`src/context/store/StoreContext.jsx` & `src/services/store/storeActions.js`:** Memindahkan seluruh orkestrasi mock-vs-API (`createTransactionAction`, `hydrateTransactionDetailAction`, `cancelTransactionAction`, `adjustBranchStockAction`, `stepItemStockAction`, `addCatalogItemAction`, `updateCatalogItemAction`, `addCategoryAction`, `updateCategoryAction`, `updateDiscountRuleAction`, `createRestockDraftAction`, `updateRestockStatusAction`, `receiveRestockDraftAction`, `deleteRestockDraftAction`) ke `storeActions.js` serta `createWelcomeMessage` ke `chatbotService.js`.
- **`src/context/auth/AuthContext.jsx` & `src/services/auth/authService.js`:** Memindahkan `addBranchAction` dan `updateBranchAction` ke `authService.js`.
- **`src/pages/AdminRestockPage.jsx` & `src/services/restock/restockService.js`:** Memindahkan filter sparepart (`filterSparepartItems`) dan aturan transisi status restock (`getRestockActionFlags`) ke `restockService.js`.
- **`src/components/master/MasterCatalogTab.jsx` & `src/services/catalog/itemService.js`:** Memindahkan deteksi kategori jasa & satuan default (`isServiceCategory`, `getDefaultUnitForCategory`) ke `itemService.js`.
- **`src/components/pos/PosCartPanel.jsx` & `src/services/transaction/cartService.js`:** Memindahkan `getCartItemCount` dan `shortfallAmount` ke `cartService.js`.
- **`src/pages/AdminAnalyticsPage.jsx` & `src/components/analytics/SalesAnalyticsTab.jsx`:** Memecah seluruh visualisasi tab Penjualan ke `SalesAnalyticsTab.jsx` agar `AdminAnalyticsPage.jsx` fokus pada komposisi halaman, tab, dan kontrol filter.
