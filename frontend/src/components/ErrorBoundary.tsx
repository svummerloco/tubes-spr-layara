import { Component, type ErrorInfo, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("UI error:", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" className="mx-auto mt-24 max-w-md text-center">
          <h1 className="text-xl font-bold">Terjadi kesalahan</h1>
          <p className="mt-2 text-cream/65">Muat ulang halaman untuk mencoba lagi.</p>
        </div>
      );
    }
    return this.props.children;
  }
}
