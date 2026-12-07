import { request } from './client';
export interface Binding {
    type: 'uri' | 'literal' | 'bnode';
    value: string;
    datatype: string | null;
    language: string | null;
    label: string | null;
    explore_id: string | null;
}
export interface QueryResponse {
    query_type: 'SELECT' | 'ASK';
    variables: string[];
    rows: Record<string, Binding | null>[];
    boolean: boolean | null;
    returned_rows: number | null;
    truncated: boolean;
    elapsed_ms: number;
}
export interface QueryExample {
    id: string;
    title: string;
    description: string;
    query: string;
}
export const runQuery = (query: string, signal: AbortSignal) => request<QueryResponse>('/query', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query }), signal }, 15000);
export const fetchQueryExamples = (signal: AbortSignal) => request<{
    examples: QueryExample[];
}>('/query/examples', { signal });
