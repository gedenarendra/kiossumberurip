import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Wrench, LogOut, Store, HelpCircle, Menu, X } from 'lucide-react';
import { useAuth } from '@/context/auth/useAuth';
import { useToast } from '@/context/toast/useToast';
import { useStore } from '@/context/store/useStore';
import { getEmployeeTypeLabel, getNavItemsForRole } from '@/services/auth/sessionHelpers';
import { ChatbotWidget } from '@/components/chatbot/ChatbotWidget';
import { SidebarNav } from '@/components/layout/SidebarNav';
import { GuideModal } from '@/components/layout/GuideModal';
import { cn } from '@/lib/utils';

function getInitials(name) {
  const parts = String(name || 'SU')
    .trim()
    .split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export function Layout({ children }) {
  const { user, branches, activeBranch, changeActiveBranch, logout } = useAuth();
  const { clearCart, syncError, isSyncingBackend, refreshStoreData } = useStore();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [switchingBranch, setSwitchingBranch] = useState(false);
  const branchSelectRef = useRef(null);

  const isAdmin = user?.role === 'admin';
  const navItems = getNavItemsForRole(user?.role);
  const activeBranches = branches.filter((b) => b.isActive !== false);

  useEffect(() => {
    const handleFocusBranch = () => branchSelectRef.current?.focus();
    window.addEventListener('ksu:focus-branch-select', handleFocusBranch);
    return () => window.removeEventListener('ksu:focus-branch-select', handleFocusBranch);
  }, []);

  useEffect(() => {
    if (!guideOpen && !mobileMenuOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (guideOpen) setGuideOpen(false);
        if (mobileMenuOpen) setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [guideOpen, mobileMenuOpen]);

  const handleBranchChange = async (e) => {
    const nextId = e.target.value;
    setSwitchingBranch(true);
    try {
      const updated = await changeActiveBranch(nextId);
      clearCart();
      toast.success(`Cabang aktif diubah ke ${updated?.name || 'cabang baru'}.`);
    } catch (err) {
      toast.error(err?.message || 'Gagal mengganti cabang aktif.');
    } finally {
      setSwitchingBranch(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Anda telah keluar dari sistem.');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-light-background text-light-on-surface flex">
      {/* Persistent Dark Left Sidebar */}
      <aside className="no-print w-64 shrink-0 bg-shell text-on-shell min-h-screen hidden lg:flex flex-col justify-between border-r border-shell-surface sticky top-0 h-screen">
        <div className="p-5 flex flex-col gap-6 overflow-y-auto">
          <Link to={isAdmin ? '/admin/dashboard' : '/pos'} className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-accent text-on-accent flex items-center justify-center shrink-0">
              <Wrench className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-headline text-base font-bold text-on-shell leading-tight">
                Sumber Urip
              </p>
              <p className="text-[11px] font-semibold text-shell-muted">Workshop POS &amp; BI</p>
            </div>
          </Link>

          <nav aria-label="Navigasi utama">
            <SidebarNav navItems={navItems} currentPath={location.pathname} />
          </nav>
        </div>

        <div className="p-4 flex flex-col gap-2 border-t border-shell-surface">
          <div className="bg-shell-surface rounded-xl p-3.5 flex flex-col gap-1.5">
            <div className="flex items-center gap-2 text-accent">
              <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="text-xs font-semibold truncate">
                {activeBranch?.address || 'Cabang Aktif'}
              </span>
            </div>
            <p className="text-[11px] text-shell-muted">
              {activeBranches.length} cabang terpantau aktif.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Keluar"
            className="flex min-h-10 items-center gap-3 rounded-lg px-3 py-2 text-xs font-semibold text-shell-muted hover:text-on-shell hover:bg-shell-surface transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Dark Bar */}
        <header className="no-print sticky top-0 z-30 bg-shell text-on-shell border-b border-shell-surface px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle menu navigasi"
              aria-expanded={mobileMenuOpen}
              className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg bg-shell-surface text-on-shell lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <Link
              to={isAdmin ? '/admin/dashboard' : '/pos'}
              className="flex min-w-0 items-center gap-2 sm:gap-2.5 lg:hidden"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-on-accent">
                <Wrench className="h-4 w-4" aria-hidden="true" />
              </div>
              <span
                className={cn(
                  'truncate font-headline text-sm font-bold text-on-shell',
                  isAdmin ? 'hidden sm:inline' : 'inline'
                )}
              >
                Sumber Urip
              </span>
            </Link>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
            {isAdmin && (
              <div className="flex min-h-9.5 min-w-0 items-center gap-1.5 rounded-lg border border-accent/40 bg-shell-surface px-2.5 py-1 sm:gap-2 sm:px-3">
                <Store className="h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
                <select
                  ref={branchSelectRef}
                  aria-label="Cabang aktif"
                  value={activeBranch?.id || 1}
                  disabled={switchingBranch}
                  onChange={handleBranchChange}
                  className="max-w-32 bg-transparent text-xs font-semibold text-on-shell focus:outline-none sm:max-w-52"
                >
                  {activeBranches.map((b) => (
                    <option key={b.id} value={b.id} className="bg-shell text-on-shell">
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={() => setGuideOpen(true)}
              aria-label="Panduan Penggunaan"
              title="Panduan Penggunaan"
              className="flex min-h-9.5 min-w-9.5 items-center justify-center rounded-full bg-shell-surface text-on-shell-surface hover:text-accent transition-colors"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
            </button>

            <div className="hidden sm:flex items-center gap-2.5 border-l border-shell-surface pl-3">
              <div
                className={cn(
                  'flex h-9 w-9 items-center justify-center rounded-full font-headline text-xs font-bold',
                  isAdmin ? 'bg-light-primary text-light-on-primary' : 'bg-accent text-on-accent'
                )}
              >
                {getInitials(user?.name)}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-on-shell">{user?.name}</p>
                <p className="text-[11px] text-shell-muted">
                  {getEmployeeTypeLabel(user, activeBranch)}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Keluar"
                title="Keluar"
                className="flex min-h-9 min-w-9 items-center justify-center rounded-lg text-shell-muted hover:bg-shell-surface hover:text-on-shell lg:hidden"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi seluler"
            className="no-print fixed inset-x-0 top-17.25 z-30 max-h-[calc(100vh-69px)] overflow-y-auto border-b border-shell-surface bg-shell px-4 py-3 text-on-shell shadow-xl lg:hidden"
          >
            <SidebarNav
              navItems={navItems}
              currentPath={location.pathname}
              onNavigate={() => setMobileMenuOpen(false)}
            />
            <button
              type="button"
              onClick={handleLogout}
              className="mt-2 flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-semibold text-red-300 hover:bg-shell-surface"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Keluar ({user?.name})</span>
            </button>
          </nav>
        )}

        <main className="mx-auto w-full max-w-7xl flex-1 px-3.5 pt-4 pb-24 sm:px-6 sm:pt-6">
          {syncError && (
            <div
              role="alert"
              className="no-print mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
            >
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>Gagal memuat data dari server: {syncError}</span>
              </div>
              <button
                type="button"
                disabled={isSyncingBackend}
                onClick={() => refreshStoreData()}
                className="min-h-8 rounded-lg border border-red-300 bg-white px-3 py-1 font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50"
              >
                {isSyncingBackend ? 'Memuat...' : 'Coba Lagi'}
              </button>
            </div>
          )}
          {children}
        </main>
      </div>

      <GuideModal isOpen={guideOpen} onClose={() => setGuideOpen(false)} isAdmin={isAdmin} />

      <ChatbotWidget />
    </div>
  );
}
