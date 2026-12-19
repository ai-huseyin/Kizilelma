import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "./Button";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: null,
    };
  }

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Beklenmeyen bir arayüz hatası oluştu.",
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error("KronoHarita ErrorBoundary:", error, info.componentStack);
  }

  private readonly handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="mx-auto my-12 max-w-lg rounded-folio border border-hairline bg-elevated p-6 shadow-plate"
        >
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-archival border border-accent-danger/30 bg-accent-danger/10 text-accent-danger">
              <AlertTriangle className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="font-serif text-xl font-semibold text-ink-primary">
                {this.props.fallbackTitle ?? "Sayfa yüklenirken bir sorun oluştu"}
              </h2>
              <p className="mt-1 text-sm text-ink-secondary leading-relaxed">
                {this.state.errorMessage}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={this.handleReset}
                  leftIcon={<RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Tekrar Dene
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => window.location.reload()}
                >
                  Sayfayı Yenile
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
