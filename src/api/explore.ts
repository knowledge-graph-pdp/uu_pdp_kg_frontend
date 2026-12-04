import type { ExploreEntityDetail, ExploreGraph, ExploreSearchResponse } from "../types";

const BASE_URL = "/api/v1/explore";
const TIMEOUT_MS = 15000;

export type ExploreErrorKind = "timeout" | "network" | "server";

export class ExploreError extends Error {
  kind: ExploreErrorKind;
  status: number | null;
  detail: string;

  constructor(kind: ExploreErrorKind, message: string, detail: string, status: number | null = null) {
    super(message);
    this.name = "ExploreError";
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

async function request<T>(path: string, signal: AbortSignal): Promise<T> {
  const combined = AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]);
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { signal: combined });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ExploreError(
        "timeout",
        "Permintaan graf terlalu lama. Coba lagi.",
        `Timeout setelah ${TIMEOUT_MS / 1000} detik pada ${BASE_URL}${path}`,
      );
    }
    if (isAbort(error)) {
      throw error;
    }
    throw new ExploreError(
      "network",
      "Tidak dapat terhubung ke server.",
      error instanceof Error ? error.message : String(error),
    );
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ExploreError(
      "server",
      "Server gagal memuat data graf.",
      `HTTP ${response.status} pada ${BASE_URL}${path}${body ? `: ${body}` : ""}`,
      response.status,
    );
  }

  return (await response.json()) as T;
}

export function searchEntities(query: string, signal: AbortSignal): Promise<ExploreSearchResponse> {
  const params = new URLSearchParams({ q: query, limit: "12" });
  return request<ExploreSearchResponse>(`/search?${params.toString()}`, signal);
}

export function fetchEntity(entityId: string, signal: AbortSignal): Promise<ExploreEntityDetail> {
  return request<ExploreEntityDetail>(`/entities/${encodeURIComponent(entityId)}`, signal);
}

export function fetchGraph(entityId: string, depth: number, signal: AbortSignal): Promise<ExploreGraph> {
  const params = new URLSearchParams({ depth: String(depth) });
  const path = `/entities/${encodeURIComponent(entityId)}/graph?${params.toString()}`;
  return request<ExploreGraph>(path, signal);
}
