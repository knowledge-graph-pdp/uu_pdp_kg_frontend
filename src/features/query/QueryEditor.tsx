import { useRef } from 'react';
interface Props {
    value: string;
    busy: boolean;
    onChange: (value: string) => void;
    onRun: () => void;
}
export default function QueryEditor({ value, busy, onChange, onRun }: Props) {
    const gutter = useRef<HTMLDivElement>(null);
    return <div className="query-editor"><div ref={gutter} className="query-lines" aria-hidden="true">{value.split('\n').map((_, i) => <div key={i}>{i + 1}</div>)}</div><textarea aria-label="Editor SPARQL" spellCheck={false} wrap="off" maxLength={20000} value={value} disabled={busy} onChange={e => onChange(e.target.value)} onScroll={e => { if (gutter.current)
        gutter.current.scrollTop = e.currentTarget.scrollTop; }} onKeyDown={e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        onRun();
    } }}/></div>;
}
