import { useState } from 'react';
import { Layout } from '@/components/layout/Layout';
import { PageHeader } from '@/components/common/PageHeader';
import { MasterCatalogTab } from '@/components/master/MasterCatalogTab';
import { MasterBranchesTab } from '@/components/master/MasterBranchesTab';
import { MasterCategoriesTab } from '@/components/master/MasterCategoriesTab';
import { MasterDiscountTab } from '@/components/master/MasterDiscountTab';
import { MASTER_TABS } from '@/data/appConfig';
import { cn } from '@/lib/utils';

export function AdminMasterPage() {
  const [activeTab, setActiveTab] = useState('catalog');

  return (
    <Layout>
      <div className="space-y-6">
        <PageHeader
          title="Master Data"
          description="Kelola katalog suku cadang & jasa, cabang operasional, kategori, serta aturan diskon rekanan."
        />

        <div
          role="tablist"
          aria-label="Bagian Master Data"
          className="flex flex-wrap gap-2 border-b border-light-outline-variant pb-3"
        >
          {MASTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'min-h-10 rounded-lg px-4 py-2 text-xs font-semibold transition-colors',
                activeTab === tab.id
                  ? 'bg-shell text-on-shell'
                  : 'text-light-on-surface-variant hover:bg-light-surface-container'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'catalog' && <MasterCatalogTab />}
        {activeTab === 'branches' && <MasterBranchesTab />}
        {activeTab === 'categories' && <MasterCategoriesTab />}
        {activeTab === 'discount' && <MasterDiscountTab />}
      </div>
    </Layout>
  );
}
