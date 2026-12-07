import { useEffect, useRef, useState } from 'react';
import { fetchQueryExamples, runQuery } from '../../api/query';
import type { QueryExample, QueryResponse } from '../../api/query';
import { isAbort } from '../../api/client';
import QueryEditor from './QueryEditor';
import QueryResults from './QueryResults';
import './query.css';
const INITIAL = 'PREFIX pdp: <https://pdp-graph.example.org/ontology#>\nPREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>\n\nSELECT ?entitas ?label WHERE {\n  ?entitas a pdp:Pasal ; rdfs:label ?label .\n}\nLIMIT 20';
export default function QueryPage() {
    const [query, setQuery] = useState(INITIAL), [examples, setExamples] = useState<QueryExample[]>([]), [exampleError, setExampleError] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
    const [result, setResult] = useState<{
        query: string;
        data: QueryResponse;
    } | null>(null);
    const request = useRef<AbortController | null>(null), active = useRef(0), running = useRef(false), baseline = useRef(INITIAL);
    useEffect(() => { const c = new AbortController(); fetchQueryExamples(c.signal).then(d => setExamples(d.examples)).catch(e => { if (!isAbort(e))
        setExampleError(true); }); return () => { c.abort(); request.current?.abort(); active.current++; }; }, []);
    async function execute() { if (running.current || !query.trim())
        return; running.current = true; setBusy(true); setError(''); setResult(null); const c = new AbortController(); request.current = c; const id = ++active.current; const snapshot = query; try {
        const data = await runQuery(snapshot, c.signal);
        if (id === active.current)
            setResult({ query: snapshot, data });
    }
    catch (e) {
        if (id === active.current && !isAbort(e))
            setError(e instanceof Error ? e.message : 'Query gagal diproses.');
    }
    finally {
        if (id === active.current) {
            running.current = false;
            setBusy(false);
        }
    } }
    return <main className="query-page"><header><h1>Query Knowledge Graph</h1><p>Tulis SPARQL untuk menelusuri graph UU PDP dan anotasi konsep.</p></header><section aria-label="Editor dan contoh query"><label htmlFor="query-example">Contoh competency question</label><select id="query-example" disabled={busy} value="" onChange={e => { const item = examples.find(x => x.id === e.target.value); if (item && (query === baseline.current || window.confirm('Ganti query yang sedang diedit dengan contoh ini?'))) {
        setQuery(item.query);
        baseline.current = item.query;
    } }}><option value="">Pilih contoh untuk mengisi editor</option>{examples.map(e => <option key={e.id} value={e.id}>{e.title}</option>)}</select>{exampleError && <p role="status">Contoh tidak dapat dimuat. Query manual tetap bisa dijalankan.</p>}<div className="query-example-help">{examples.map(e => <details key={e.id}><summary>{e.title}</summary><p>{e.description}</p></details>)}</div><QueryEditor value={query} busy={busy} onChange={setQuery} onRun={() => void execute()}/><div className="query-actions"><button type="button" className="btn-primary" disabled={busy || !query.trim()} onClick={() => void execute()}>{busy ? 'Menjalankan…' : 'Run Query'}</button><span>Ctrl/Cmd + Enter · SELECT / ASK · Maks. 200 baris · 10 detik</span></div><p className="query-note">Dataset lokal berisi ringkasan dan anotasi; hasil query bukan verifikasi kebenaran hukum.</p></section>{busy && <p role="status">Memproses query pada graph lokal…</p>}{error && <p className="query-error" role="alert">{error}</p>}{result && <QueryResults data={result.data} query={result.query}/>}</main>;
}
