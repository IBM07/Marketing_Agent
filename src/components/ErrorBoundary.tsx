"use client";

import { Component, ErrorInfo, ReactNode } from "react";
import { Button } from "@/components/ui/Button";

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div role="alert" className="panel flex min-h-[400px] flex-col items-center justify-center p-8 text-center">
          <h2 className="font-display text-xl font-semibold">Something went wrong</h2>
          <p className="mb-6 mt-2 max-w-md text-sm text-ink-2">An unexpected error occurred in this part of the page.</p>
          <Button onClick={() => this.setState({ hasError: false, error: undefined })}>Try again</Button>
        </div>
      );
    }

    return this.props.children;
  }
}
