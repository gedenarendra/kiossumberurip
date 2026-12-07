import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ToastProvider } from "@/context/toast/ToastContext";
import { AuthProvider } from "@/context/auth/AuthContext";
import { AppRoutes } from "@/App";

export function seedSession(role = "cashier") {
  const user =
    role === "admin"
      ? {
          id: 2,
          name: "Admin Sumber Urip",
          username: "admin01",
          role: "admin",
          defaultBranchId: 1,
        }
      : {
          id: 1,
          name: "Kasir 01",
          username: "kasir01",
          role: "cashier",
          defaultBranchId: 1,
        };

  localStorage.setItem("ksu_access_token", `mock-token-${role}`);
  localStorage.setItem("ksu_user", JSON.stringify(user));
  localStorage.setItem(
    "ksu_active_branch",
    JSON.stringify({
      id: 1,
      name: "Sumber Urip 1 - Padang Kerta",
      address: "Padang Kerta",
      isActive: true,
    }),
  );
}

export function renderApp(initialEntries = ["/pos"]) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <ToastProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ToastProvider>
    </MemoryRouter>,
  );
}
