import { useState, type ReactNode } from "react";

import { ApiError } from "../api/client";
import { WarningIcon } from "./icons";

interface EmptyStateProps {
  title: string;
  message: string;
  icon?: ReactNode;
  children?: ReactNode;
}

export function EmptyState({ title, message, icon = "§", children }: EmptyStateProps) {
  return (
    <section className="state-card" aria-live="polite">
      <span className="state-icon state-icon-warm">{icon}</span>
      <h2>{title}</h2>
      <p>{message}</p>
      {children !== undefined && <div className="state-actions">{children}</div>}
    </section>
  );
}

interface ErrorStateProps {
  title: string;
  error: ApiError;
  onRetry?: () => void;
}

export function ErrorState({ title, error, onRetry }: ErrorStateProps) {
  const [showDetail, setShowDetail] = useState(false);
  return (
    <section className="state-card" role="alert">
      <span className="state-icon state-icon-danger">
        <WarningIcon />
      </span>
      <h2>{title}</h2>
      <p>{error.message}</p>
      <div className="state-actions">
        {onRetry !== undefined && (
          <button type="button" className="btn-primary" onClick={onRetry}>
            Coba lagi
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={() => setShowDetail((open) => !open)}>
          {showDetail ? "Sembunyikan detail" : "Lihat detail error"}
        </button>
      </div>
      {showDetail && <pre className="error-detail">{error.detail}</pre>}
    </section>
  );
}

export function SkeletonList({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <section className="loading-card" aria-busy="true" aria-live="polite">
      <p className="loading-label">{label}</p>
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="skeleton-group">
          <span className="skeleton skeleton-tag" />
          <span className="skeleton skeleton-line" style={{ width: `${70 - index * 9}%` }} />
          <span className="skeleton skeleton-line" style={{ width: `${44 - index * 5}%` }} />
        </div>
      ))}
    </section>
  );
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error;
  }
  return new ApiError(
    "server",
    "Terjadi kesalahan tak terduga. Coba lagi.",
    error instanceof Error ? error.message : String(error),
  );
}
