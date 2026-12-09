import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp, seedSession } from "./testUtils";

describe("Feature: Kasir (POS) & Panduan", () => {
  beforeEach(() => {
    vi.stubEnv("VITE_USE_MOCK_API", "true");
  });

  it("filters catalog, handles empty search, applies 10% partner discount on parts only, saves receipt, and deducts branch stock", async () => {
    const user = userEvent.setup();
    seedSession("cashier");
    renderApp(["/pos"]);

    expect(screen.getByText("Stok: 24 Botol")).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/cari suku cadang atau sku/i);
    fireEvent.change(searchInput, { target: { value: "TIDAK-ADA-ITEM" } });
    expect(screen.getByText(/tidak ada item yang cocok/i)).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /tampilkan semua item/i }),
    );
    expect(screen.getByText("Oli Mesin AHM MPX2 0.8L")).toBeInTheDocument();

    const oliRow = screen.getByText("Oli Mesin AHM MPX2 0.8L").closest("li");
    await user.click(within(oliRow).getByRole("button", { name: /tambah/i }));

    await user.click(screen.getByRole("button", { name: "Halaman 2" }));
    const jasaRow = screen
      .getByText("Jasa Ganti Oli & Cek Tekanan Ban")
      .closest("li");
    await user.click(within(jasaRow).getByRole("button", { name: /tambah/i }));

    await user.click(
      screen.getByLabelText(/tambah jumlah oli mesin ahm mpx2/i),
    );

    await user.click(screen.getByRole("button", { name: /keluarga/i }));
    expect(screen.getByText("-Rp18.900")).toBeInTheDocument();
    expect(screen.getAllByText("Rp112.100").length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /pemerintahan/i }));
    expect(screen.getByText("-Rp6.550")).toBeInTheDocument();
    expect(screen.getAllByText("Rp124.450").length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole("button", { name: /mitra rekanan/i }));
    expect(screen.getByText("-Rp11.600")).toBeInTheDocument();
    expect(screen.getAllByText("Rp119.400").length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/nama pelanggan/i), {
      target: { value: "Bengkel Sinar" },
    });
    fireEvent.change(screen.getByLabelText(/uang bayar/i), {
      target: { value: "150000" },
    });
    expect(screen.getByText("Rp30.600")).toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: /simpan & cetak nota/i }),
    );

    // Confirmation validation step before creating invoice
    const confirmDialog = await screen.findByRole("dialog");
    expect(
      within(confirmDialog).getByText(/yakin ingin membuat nota/i),
    ).toBeInTheDocument();
    await user.click(
      within(confirmDialog).getByRole("button", { name: /batal/i }),
    );
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    await user.click(
      screen.getByRole("button", { name: /simpan & cetak nota/i }),
    );
    const confirmDialog2 = await screen.findByRole("dialog");
    await user.click(
      within(confirmDialog2).getByRole("button", { name: /ya, buat nota/i }),
    );

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Nota Transaksi")).toBeInTheDocument();
    expect(within(dialog).getByText("Rp119.400")).toBeInTheDocument();
    expect(within(dialog).getByText("Rp30.600")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Category filter tabs update active tab and filter catalog items
    const jasaTab = screen.getByRole("tab", { name: "Jasa" });
    await user.click(jasaTab);
    expect(jasaTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Jasa Ganti Oli & Cek Tekanan Ban")).toBeInTheDocument();
    expect(screen.queryByText("Oli Mesin AHM MPX2 0.8L")).not.toBeInTheDocument();

    const semuaTab = screen.getByRole("tab", { name: "Semua" });
    await user.click(semuaTab);
    expect(semuaTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Oli Mesin AHM MPX2 0.8L")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Halaman 1" }));
    expect(screen.getByText("Stok: 22 Botol")).toBeInTheDocument();
    expect(screen.queryByLabelText(/lokasi kerja terkunci/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/cabang aktif/i)).not.toBeInTheDocument();
  });

  it("Worst Case & Edge Case: blocks exceeding branch stock and clears cart when admin switches branches", async () => {
    const user = userEvent.setup();
    seedSession("admin");
    renderApp(["/pos"]);

    // Switch to Branch 3 (Paye), where Aki GS Astra has stock 4
    await user.selectOptions(screen.getByLabelText(/cabang aktif/i), "3");
    const akiRow = screen
      .getByText("Aki Kering GS Astra GTZ5S 12V")
      .closest("li");
    await user.click(within(akiRow).getByRole("button", { name: /tambah/i }));

    // Try incrementing 4 times (should cap at 4 and show error toast on 5th)
    const plusBtn = screen.getByLabelText(/tambah jumlah aki kering gs astra/i);
    await user.click(plusBtn);
    await user.click(plusBtn);
    await user.click(plusBtn);
    await user.click(plusBtn);
    expect(screen.getByText(/stok tersedia hanya 4/i)).toBeInTheDocument();

    // Switching branch clears active cart
    await user.selectOptions(screen.getByLabelText(/cabang aktif/i), "1");
    expect(screen.getByText(/keranjang masih kosong/i)).toBeInTheDocument();
  });

  it("opens guide modal from header, closes with Escape, and resets mock data", async () => {
    const user = userEvent.setup();
    seedSession("cashier");
    renderApp(["/pos"]);

    await user.click(screen.getByLabelText(/panduan penggunaan/i));
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByText(/panduan penggunaan singkat/i),
    ).toBeInTheDocument();

    await user.keyboard("{Escape}");
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Category filter tabs update active tab and filter catalog items
    const jasaTab = screen.getByRole("tab", { name: "Jasa" });
    await user.click(jasaTab);
    expect(jasaTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Jasa Ganti Oli & Cek Tekanan Ban")).toBeInTheDocument();
    expect(screen.queryByText("Oli Mesin AHM MPX2 0.8L")).not.toBeInTheDocument();

    const semuaTab = screen.getByRole("tab", { name: "Semua" });
    await user.click(semuaTab);
    expect(semuaTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Oli Mesin AHM MPX2 0.8L")).toBeInTheDocument();

    await user.click(screen.getByLabelText(/panduan penggunaan/i));
    await user.click(
      screen.getByRole("button", { name: /reset data simulasi/i }),
    );
    expect(
      screen.getByText(/dikembalikan ke kondisi awal/i),
    ).toBeInTheDocument();
  });

  it("paginates category filter tabs at 4 per page with left/right arrow buttons when > 4 tabs", async () => {
    const user = userEvent.setup();
    seedSession("cashier");
    localStorage.setItem(
      "ksu_mock_categories_v1",
      JSON.stringify([
        { id: "c1", name: "Oli", isService: false, isActive: true },
        { id: "c2", name: "Ban", isService: false, isActive: true },
        { id: "c3", name: "Aki", isService: false, isActive: true },
        { id: "c4", name: "Busi", isService: false, isActive: true },
        { id: "c5", name: "Jasa", isService: true, isActive: true },
      ]),
    );
    renderApp(["/pos"]);

    expect(screen.getByLabelText(/cari suku cadang atau sku/i)).toBeInTheDocument();
    const tablist = screen.getByRole("tablist", { name: /filter kategori/i });
    expect(within(tablist).getAllByRole("tab")).toHaveLength(4);
    expect(within(tablist).getByRole("tab", { name: "Semua" })).toBeInTheDocument();
    expect(within(tablist).queryByRole("tab", { name: "Busi" })).not.toBeInTheDocument();

    const prevCat = screen.getByRole("button", { name: /kategori sebelumnya/i });
    const nextCat = screen.getByRole("button", { name: /kategori berikutnya/i });
    expect(prevCat).toBeDisabled();
    expect(nextCat).not.toBeDisabled();

    await user.click(nextCat);
    expect(within(tablist).getByRole("tab", { name: "Busi" })).toBeInTheDocument();
    expect(within(tablist).getByRole("tab", { name: "Jasa" })).toBeInTheDocument();
    expect(nextCat).toBeDisabled();

    await user.click(prevCat);
    expect(within(tablist).getByRole("tab", { name: "Semua" })).toBeInTheDocument();
  });
});
