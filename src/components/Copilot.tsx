import { Send, X } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { answer, askLlm, type LlmConfig, type Provider, type Snapshot } from '../lib/copilot';

interface Props { snapshot: Snapshot; onClose: () => void; onSim: (kp: number | null) => void; onSelect: (id: string) => void; hidden: boolean; page: boolean; }
interface Message { from: 'you' | 'ai'; text: string; }

const DEFAULTS: Record<Provider, { model: string; baseUrl: string }> = {
  anthropic: { model: 'claude-sonnet-5-5', baseUrl: '' },
  openai: { model: '', baseUrl: 'https://api.openai.com/v1' },
};
const SUGGESTIONS = ['Summarize high-risk assets', 'Which satellites are in the SAA?', 'Simulate G4 storm Kp=8'];

export default function Copilot({ snapshot, onClose, onSim, onSelect, hidden, page }: Props) {
  const [messages, setMessages] = useState<Message[]>([{ from: 'ai', text: 'Ask about the live picture. Built-in rules work offline; add a key for free-form answers.' }]);
  const [input, setInput] = useState('');
  const [useLlm, setUseLlm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cfg, setCfg] = useState<LlmConfig>({ provider: 'anthropic', key: '', ...DEFAULTS.anthropic });
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [messages, hidden]);

  const ask = async (q: string) => {
    if (!q.trim() || busy) return;
    setInput('');
    setMessages((m) => [...m, { from: 'you', text: q }]);
    const reply = (text: string) => setMessages((m) => [...m, { from: 'ai', text }]);
    // commands that change app state are always handled locally
    const local = answer(q, snapshot);
    if (local.simKp !== undefined) { onSim(local.simKp); reply(local.text); return; }
    if (!useLlm || !cfg.key || !cfg.model) {
      if (local.selectId) onSelect(local.selectId);
      reply(local.text);
      return;
    }
    setBusy(true);
    try { reply(await askLlm(cfg, q, snapshot)); }
    catch (e) { reply(`LLM request failed (${e instanceof Error ? e.message : e}).\n\nBuilt-in answer:\n${local.text}`); }
    finally { setBusy(false); }
  };
  const submit = (e: FormEvent) => { e.preventDefault(); void ask(input); };

  return (
    <aside className={`glass flex-col gap-2 p-3 ${page ? 'relative mx-auto h-[calc(100vh-13rem)] min-h-[24rem] w-full max-w-4xl' : 'absolute bottom-32 right-3 top-24 z-30 w-96'} ${hidden ? 'hidden' : 'flex'}`}>
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-bold text-cyan-300">AEGIS-Orbital AI Analyst</h2>
        {!page && <button className="btn" onClick={onClose} aria-label="Close copilot"><X size={12} /></button>}
      </div>
      <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={useLlm} onChange={(e) => setUseLlm(e.target.checked)} /> Use my own LLM API key</label>
      {useLlm && (
        <div className="space-y-1">
          <select className="field" value={cfg.provider} onChange={(e) => { const provider = e.target.value as Provider; setCfg({ provider, key: '', ...DEFAULTS[provider] }); }}>
            <option value="anthropic">Anthropic</option>
            <option value="openai">OpenAI-compatible</option>
          </select>
          <input className="field" type="password" placeholder="API key (kept in memory only)" value={cfg.key} onChange={(e) => setCfg({ ...cfg, key: e.target.value })} />
          <input className="field" placeholder="Model ID" value={cfg.model} onChange={(e) => setCfg({ ...cfg, model: e.target.value })} />
          {cfg.provider === 'openai' && <input className="field" placeholder="Base URL" value={cfg.baseUrl} onChange={(e) => setCfg({ ...cfg, baseUrl: e.target.value })} />}
        </div>
      )}
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto text-xs">
        {messages.map((m, i) => <div key={i} className={`whitespace-pre-wrap rounded-lg p-2 ${m.from === 'you' ? 'ml-8 bg-cyan-900/60' : 'mr-4 bg-white/10'}`}>{m.text}</div>)}
        {busy && <div className="text-slate-400">Thinking…</div>}
        <div ref={end} />
      </div>
      <div className="flex flex-wrap gap-1">{SUGGESTIONS.map((s) => <button key={s} className="btn !text-[10px]" onClick={() => void ask(s)}>{s}</button>)}</div>
      <form onSubmit={submit} className="flex gap-1">
        <input className="field" placeholder="Ask about your fleet…" value={input} onChange={(e) => setInput(e.target.value)} />
        <button className="btn" type="submit" aria-label="Send"><Send size={12} /></button>
      </form>
    </aside>
  );
}
