import { Component } from "react";

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "",
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error("[ErrorBoundary]", error, errorInfo?.componentStack);
  }

  render() {
    if (this.state.hasError) {
      const showDetail = import.meta.env.DEV && this.state.errorMessage;
      return (
        <div
          role="alert"
          className="flex min-h-screen items-center justify-center bg-stone-50 p-4 text-zinc-900"
        >
          <div className="w-full max-w-md rounded-lg border border-red-300 bg-white p-6">
            <h1 className="text-lg font-bold text-zinc-900">
              Terjadi Gangguan Tampilan
            </h1>
            <p className="mt-2 text-sm text-zinc-600">
              Terjadi kendala saat memuat tampilan. Silakan muat ulang halaman.
            </p>
            {showDetail && (
              <p className="mt-2 rounded border border-stone-200 bg-stone-50 p-2 font-mono text-xs text-red-700">
                {this.state.errorMessage}
              </p>
            )}
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 min-h-10 rounded-md bg-orange-700 px-4 py-2 text-sm font-semibold text-white hover:bg-orange-800"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
