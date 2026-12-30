import { Plus, X } from 'lucide-react';

export interface BlockItem {
  id: string;
  label?: string;
  label_es?: string;
  value?: string;
  value_es?: string;
}

export type ItemsVariant = 'facts' | 'metrics';

const MAX_ITEMS = 12;
const inputCls = 'w-full rounded-[8px] border border-white/10 bg-white/5 px-2.5 py-1.5 text-[0.82rem] text-white/85 outline-none placeholder:text-white/30 focus:border-white/30';

export function createItem(label = '', label_es = ''): BlockItem {
  return { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), label, label_es, value: '', value_es: '' };
}

/** Project sheet (facts) and result figures (metrics). Expects localized items. */
export function ItemsBlock({ variant, items, color }: { variant: ItemsVariant; items: BlockItem[]; color: string }) {
  const filled = items.filter(item => item.value?.trim());
  if (!filled.length) return null;

  if (variant === 'metrics') {
    return (
      <dl className="grid grid-cols-1 gap-x-10 gap-y-7 sm:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]" style={{ color }}>
        {filled.map(item => (
          <div key={item.id} className="flex flex-col-reverse justify-end gap-1.5">
            <dt className="text-[1rem] leading-snug opacity-75">{item.label}</dt>
            <dd className="text-[2.6rem] font-semibold leading-none tracking-[-0.02em]">{item.value}</dd>
          </div>
        ))}
      </dl>
    );
  }

  return (
    <dl className="grid grid-cols-1 gap-x-10 gap-y-5 sm:grid-cols-2" style={{ color }}>
      {filled.map(item => (
        <div key={item.id}>
          <dt className="text-[0.85rem] leading-snug opacity-65">{item.label}</dt>
          <dd className="mt-0.5 text-[1.05rem] font-semibold leading-snug">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function ItemsBlockEditor({ variant, items, lang, onChange }: {
  variant: ItemsVariant;
  items: BlockItem[];
  lang: 'en' | 'es';
  onChange: (items: BlockItem[]) => void;
}) {
  const labelKey = lang === 'es' ? 'label_es' : 'label';
  const valueKey = lang === 'es' ? 'value_es' : 'value';
  const update = (id: string, patch: Partial<BlockItem>) =>
    onChange(items.map(item => item.id === id ? { ...item, ...patch } : item));

  return (
    <div className="flex flex-col gap-2 rounded-[12px] border border-white/10 bg-white/[0.02] p-3">
      <p className="text-[0.75rem] text-white/45">
        {variant === 'facts' ? 'Project facts' : 'Results'} · items without a value stay hidden
      </p>
      {items.map(item => (
        <div key={item.id} className="flex items-center gap-2">
          <input
            className={inputCls}
            value={item[labelKey] || ''}
            onChange={event => update(item.id, { [labelKey]: event.target.value })}
            placeholder={(lang === 'es' && item.label) || (variant === 'facts' ? 'Label, e.g. Role' : 'What it measures')}
            aria-label="Item label"
          />
          <input
            className={inputCls}
            value={item[valueKey] || ''}
            onChange={event => update(item.id, { [valueKey]: event.target.value })}
            placeholder={(lang === 'es' && item.value) || (variant === 'facts' ? 'Value' : 'Figure, e.g. 40%')}
            aria-label="Item value"
          />
          <button
            type="button"
            onClick={() => onChange(items.filter(current => current.id !== item.id))}
            aria-label="Remove item"
            className="flex size-7 shrink-0 items-center justify-center rounded-full text-white/40 transition-colors hover:bg-white/10 hover:text-[#d25d5f]"
          >
            <X size={12} />
          </button>
        </div>
      ))}
      {items.length < MAX_ITEMS && (
        <button
          type="button"
          onClick={() => onChange([...items, createItem()])}
          className="flex items-center gap-1 self-start rounded-[7px] bg-white/5 px-2.5 py-1 text-[0.75rem] text-white/55 transition-colors hover:bg-white/10 hover:text-white"
        >
          <Plus size={12} /> Add item
        </button>
      )}
    </div>
  );
}

/** One key decision or insight, set larger than the body text. */
export function CalloutBlock({ text, color }: { text: string; color: string }) {
  if (!text.trim()) return null;
  return (
    <p className="whitespace-pre-line text-balance py-2 text-[1.5rem] font-semibold leading-[1.3] tracking-[-0.01em] md:text-[1.8rem]" style={{ color }}>
      {text}
    </p>
  );
}

export function CalloutBlockEditor({ value, placeholder, onChange }: {
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <textarea
      rows={2}
      value={value}
      onChange={event => onChange(event.target.value)}
      placeholder={placeholder || 'The key decision or insight, in one sentence'}
      aria-label="Key idea"
      className={`${inputCls} resize-y !text-[1.2rem] !font-semibold`}
    />
  );
}
