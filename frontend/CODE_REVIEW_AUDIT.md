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
- **Standards:** 15 temuan *(terberat: `setState` sinkron di fase render dan inline `Provider` value di `StoreContext.jsx`)*.
- **Spec:** 3 celah kepatuhan & 5 sisa dead code *(terberat: pencarian di tab `Semua` pada `PosPage.jsx` memakai `GET /products` sehingga menyembunyikan item jasa)*.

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
