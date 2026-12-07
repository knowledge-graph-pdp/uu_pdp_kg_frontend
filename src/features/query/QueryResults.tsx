import type { QueryResponse } from '../../api/query';
import { hrefFor } from '../../router';
export default function QueryResults({ data, query }: {
    data: QueryResponse;
    query: string;
}) {
    return <section className="query-output" aria-label="Hasil query"><h2>Hasil eksekusi</h2><p>{data.elapsed_ms} ms{data.query_type === 'SELECT' ? ` · ${data.returned_rows} baris dikembalikan` : ' · ASK'}</p>{data.truncated && <p role="status">Hasil dibatasi hingga 200 baris. Tambahkan filter untuk mempersempit hasil.</p>}<details><summary>Query yang dijalankan</summary><pre>{query}</pre></details>{data.query_type === 'ASK' ? <p className="query-boolean">{data.boolean ? 'Benar (true)' : 'Salah (false)'}</p> : data.rows.length === 0 ? <p>Query berhasil, tidak ada hasil.</p> : <div className="query-table-scroll"><table><thead><tr>{data.variables.map(v => <th key={v}>?{v}</th>)}</tr></thead><tbody>{data.rows.map((row, i) => <tr key={i}>{data.variables.map(v => { const b = row[v]; return <td key={v}>{!b ? <span aria-label="Tidak terikat">—</span> : <><span title={[b.value, b.datatype, b.language].filter(Boolean).join('\n')}>{b.explore_id ? <a href={hrefFor('explore', b.explore_id)}>{b.label ?? b.value}</a> : b.type === 'bnode' ? `_:${b.value}` : b.value}</span>{b.language && <small>@{b.language}</small>}{b.datatype && <small title={b.datatype}>{b.datatype.split('#').pop()}</small>}</>}</td>; })}</tr>)}</tbody></table></div>}</section>;
}
