import { useCallback, useEffect, useRef, useState } from 'react';
import { useStore } from '@/context/store/useStore';
import { useToast } from '@/context/toast/useToast';
import {
  confirmSalesImportApi,
  downloadSalesImportTemplateApi,
  previewSalesImportApi,
} from '@/services/api/backendServices';
import { downloadBlob, makeUuid } from '@/lib/utils';

const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024;
const XLSX_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function useSalesImport({ branchScopeId = 'all', onSuccess }) {
  const { refreshStoreData, loadDashboardAnalytics } = useStore();
  const toast = useToast();

  const [selectedFile, setSelectedFile] = useState(null);
  const [deductStock, setDeductStock] = useState(true);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);
  const [preview, setPreview] = useState(null);
  const [activeTab, setActiveTab] = useState('valid');

  const previewControllerRef = useRef(null);
  const isConfirmingRef = useRef(false);
  const isDownloadingRef = useRef(false);
  const idempotencyKeyRef = useRef(null);

  useEffect(() => {
    return () => {
      previewControllerRef.current?.abort();
    };
  }, []);

  const resetImport = useCallback(() => {
    previewControllerRef.current?.abort();
    previewControllerRef.current = null;
    idempotencyKeyRef.current = null;
    setSelectedFile(null);
    setPreview(null);
    setActiveTab('valid');
    setIsPreviewing(false);
  }, []);

  const runPreview = useCallback(
    async (file, nextDeductStock) => {
      if (!file) return;
      previewControllerRef.current?.abort();
      const controller = new AbortController();
      previewControllerRef.current = controller;
      idempotencyKeyRef.current = null;
      setIsPreviewing(true);

      try {
        const data = await previewSalesImportApi(file, nextDeductStock, controller.signal);
        if (controller.signal.aborted) return;
        setPreview(data);
        idempotencyKeyRef.current = makeUuid();
        if (data?.invalidRows?.length > 0) {
          setActiveTab('invalid');
        } else {
          setActiveTab('valid');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        setPreview(null);
        toast.error(err?.message || 'Gagal membaca dan menyaring file Excel.');
      } finally {
        if (previewControllerRef.current === controller) {
          setIsPreviewing(false);
        }
      }
    },
    [toast]
  );

  const selectFile = useCallback(
    async (file) => {
      if (!file) return;
      const lowerName = String(file.name || '').toLowerCase();
      const hasValidExt = lowerName.endsWith('.xlsx');
      const hasValidMime = !file.type || file.type === XLSX_MIME_TYPE;
      if (!hasValidExt || !hasValidMime) {
        toast.error('Format file harus .xlsx.');
        return;
      }
      if (file.size > MAX_IMPORT_FILE_BYTES) {
        toast.error('Ukuran file maksimal 5 MB.');
        return;
      }
      setSelectedFile(file);
      await runPreview(file, deductStock);
    },
    [deductStock, runPreview, toast]
  );

  const toggleDeductStock = useCallback(
    async (checked) => {
      setDeductStock(checked);
      if (selectedFile) {
        await runPreview(selectedFile, checked);
      }
    },
    [selectedFile, runPreview]
  );

  const downloadTemplate = useCallback(async () => {
    if (isDownloadingRef.current) return;
    isDownloadingRef.current = true;
    setIsDownloading(true);
    try {
      const blob = await downloadSalesImportTemplateApi();
      downloadBlob(blob, 'template_import_penjualan.xlsx');
      toast.success('Template Excel berhasil diunduh.');
    } catch (err) {
      toast.error(err?.message || 'Gagal mengunduh template Excel.');
    } finally {
      isDownloadingRef.current = false;
      setIsDownloading(false);
    }
  }, [toast]);

  const confirmImport = useCallback(async () => {
    if (!preview?.validRows?.length || isConfirmingRef.current) return;
    isConfirmingRef.current = true;
    setIsConfirming(true);

    const idempotencyKey = idempotencyKeyRef.current || makeUuid();
    idempotencyKeyRef.current = idempotencyKey;

    try {
      const res = await confirmSalesImportApi(preview.validRows, deductStock, idempotencyKey);
      await Promise.all([
        refreshStoreData().catch(() => {}),
        loadDashboardAnalytics(branchScopeId, { force: true }).catch(() => {}),
      ]);
      idempotencyKeyRef.current = null;
      toast.success(
        `Berhasil mengimpor ${res?.importedTransactions || 0} transaksi (${res?.importedItems || 0} item) ke database.`
      );
      resetImport();
      onSuccess?.();
    } catch (err) {
      toast.error(err?.message || 'Gagal menyimpan data impor ke database.');
    } finally {
      isConfirmingRef.current = false;
      setIsConfirming(false);
    }
  }, [
    branchScopeId,
    deductStock,
    loadDashboardAnalytics,
    onSuccess,
    preview,
    refreshStoreData,
    resetImport,
    toast,
  ]);

  return {
    selectedFile,
    deductStock,
    isDownloading,
    isPreviewing,
    isConfirming,
    preview,
    activeTab,
    setActiveTab,
    selectFile,
    toggleDeductStock,
    downloadTemplate,
    confirmImport,
    resetImport,
  };
}
