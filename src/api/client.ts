import type {
  ProvisionDetail,
  ProvisionIndex,
  SearchFacets,
  SearchResponse,
  SparqlExample,
  SparqlResult,
} from "../types";

const BASE = "/api/v1";
const DEFAULT_TIMEOUT_MS = 20000;

export type ApiErrorKind = "timeout" | "network" | "server" | "notfound" | "invalid";

export class ApiError extends Error {
  kind: ApiErrorKind;
  status: number | null;
  detail: string;

  constructor(kind: ApiErrorKind, message: string, detail: string, status: number | null = null) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
    this.detail = detail;
  }
}

export function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function detailMessage(body: unknown): string | null {
  if (body !== null && typeof body === "object" && "detail" in body) {
    const detail = (body as { detail: unknown }).detail;
    if (typeof detail === "string") {
      return detail;
    }
    if (detail !== null && typeof detail === "object" && "message" in detail) {
      const message = (detail as { message: unknown }).message;
      if (typeof message === "string") {
        return message;
      }
    }
  }
  return null;
}

async function request<T>(
  path: string,
  init: RequestInit & { signal: AbortSignal },
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<T> {
  const url = `${BASE}${path}`;
  const signal = AbortSignal.any([init.signal, AbortSignal.timeout(timeoutMs)]);
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError(
        "timeout",
        `Server tidak merespons dalam ${timeoutMs / 1000} detik. Coba lagi.`,
        `Timeout setelah ${timeoutMs / 1000} detik pada ${init.method ?? "GET"} ${url}`,
      );
    }
    if (isAbort(error)) {
      throw error;
    }
    throw new ApiError(
      "network",
      "Tidak dapat terhubung ke server. Periksa koneksi, lalu coba lagi.",
      error instanceof Error ? error.message : String(error),
    );
  }

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    let parsed: unknown = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    const message = detailMessage(parsed);
    const detail = `HTTP ${response.status} pada ${init.method ?? "GET"} ${url}${text ? `: ${text}` : ""}`;
    if (response.status === 404) {
      throw new ApiError("notfound", message ?? "Data tidak ditemukan.", detail, 404);
    }
    if (response.status === 400 || response.status === 422) {
      throw new ApiError("invalid", message ?? "Permintaan tidak valid.", detail, response.status);
    }
    if (response.status === 504) {
      throw new ApiError("timeout", message ?? "Server melewati batas waktu.", detail, 504);
    }
    throw new ApiError("server", message ?? "Server gagal memproses permintaan. Coba lagi.", detail, response.status);
  }

  return (await response.json()) as T;
}

export interface SearchParams {
  q: string;
  actor: string;
  normType: string;
  bab: string;
  limit: number;
  offset: number;
}

export function searchProvisions(params: SearchParams, signal: AbortSignal): Promise<SearchResponse> {
  const query = new URLSearchParams();
  if (params.q) query.set("q", params.q);
  if (params.actor) query.set("actor", params.actor);
  if (params.normType) query.set("norm_type", params.normType);
  if (params.bab) query.set("bab", params.bab);
  query.set("limit", String(params.limit));
  query.set("offset", String(params.offset));
  return request<SearchResponse>(`/search?${query.toString()}`, { signal });
}

export function fetchFacets(signal: AbortSignal): Promise<SearchFacets> {
  return request<SearchFacets>("/search/facets", { signal });
}

export function fetchProvisionIndex(signal: AbortSignal): Promise<ProvisionIndex> {
  return request<ProvisionIndex>("/provisions", { signal });
}

export function fetchProvision(id: string, signal: AbortSignal): Promise<ProvisionDetail> {
  return request<ProvisionDetail>(`/provisions/${encodeURIComponent(id)}`, { signal });
}

export const SPARQL_TIMEOUT_MS = 30000;

export function runSparql(query: string, signal: AbortSignal): Promise<SparqlResult> {
  return request<SparqlResult>(
    "/sparql",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
      signal,
    },
    SPARQL_TIMEOUT_MS,
  );
}

export function fetchExamples(signal: AbortSignal): Promise<SparqlExample[]> {
  return request<SparqlExample[]>("/sparql/examples", { signal });
}
