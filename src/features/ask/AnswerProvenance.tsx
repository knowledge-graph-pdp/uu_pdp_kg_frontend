import type { AskResponse } from '../../types';
function sourceLink(raw?: string | null) {
  try { const u=new URL(raw ?? ''); return u.protocol==='https:' ? u.href : null; } catch { return null; }
}
export default function AnswerProvenance({data}: {data: Pick<AskResponse,'generation_mode'|'verification_status'|'source_evidence'>}) {
  const mode = data.generation_mode==='llm'?'Disusun dengan LLM':data.generation_mode==='fallback'?'LLM tidak berhasil; memakai ekstraksi dari graph':data.generation_mode==='extractive'?'Ekstraksi dari graph':'Mode jawaban tidak tersedia';
  const status=data.verification_status==='source_grounded'?'Teks sumber resmi tersedia; penerapan dan relasi tetap perlu ditinjau':'Berdasarkan anotasi graph; sumber atau relasi belum terverifikasi penuh';
  return <section className="answer-provenance" aria-label="Mode jawaban dan sumber"><p><strong>{mode}</strong></p><p>{status}</p>{!!data.source_evidence?.length&&<details><summary>Periksa sumber jawaban ({data.source_evidence.length})</summary><ul>{data.source_evidence.map(item=>{const href=sourceLink(item.source_url);return <li key={item.id}><h3>{item.label}</h3><p>{item.verified?'Status review sumber: terverifikasi':'Status review hukum: belum terverifikasi'}</p>{item.source_text?<blockquote>{item.source_text}</blockquote>:<p>Teks resmi unit ini belum tersedia.</p>}{!!item.source_pages?.length&&<p>{item.page_scope==='containing_article'?'Rentang halaman PDF untuk pasal induk: ':'Halaman PDF: '}{item.source_pages.join('–')}</p>}{sourceLink(item.page_evidence_url)&&<a href={sourceLink(item.page_evidence_url)!} target="_blank" rel="noopener noreferrer">Buka PDF pendamping</a>}{href&&<a href={href} target="_blank" rel="noopener noreferrer">Buka dokumen sumber</a>}</li>;})}</ul></details>}</section>;
}
