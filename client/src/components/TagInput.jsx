import { useState } from 'react';
import { X } from 'lucide-react';

export function TagInput({ tags = [], onChange, disabled = false, error = '' }) {
  const [draft, setDraft] = useState('');

  const addTag = (raw) => {
    const clean = raw.trim().toLowerCase();
    if (!clean || clean.length > 50 || tags.length >= 20 || tags.includes(clean)) return;
    onChange([...tags, clean]);
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addTag(draft);
      setDraft('');
    } else if (event.key === 'Backspace' && !draft && tags.length > 0) {
      onChange(tags.slice(0, -1));
    }
  };

  const removeTag = (target) => {
    onChange(tags.filter((tag) => tag !== target));
  };

  return (
    <div>
      <div
        className={`flex flex-wrap items-center gap-1.5 rounded-lg border bg-white px-2.5 py-2 focus-within:ring-2 ${
          error
            ? 'border-rose-400 focus-within:border-rose-500 focus-within:ring-rose-200'
            : 'border-slate-300 focus-within:border-indigo-500 focus-within:ring-indigo-200'
        } ${disabled ? 'bg-slate-100' : ''}`}
      >
        {tags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 ring-1 ring-inset ring-indigo-200"
          >
            #{tag}
            {!disabled && (
              <button
                type="button"
                onClick={() => removeTag(tag)}
                aria-label={`Remove tag ${tag}`}
                className="text-indigo-500 hover:text-indigo-800"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </span>
        ))}
        <input
          type="text"
          value={draft}
          disabled={disabled || tags.length >= 20}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={handleKeyDown}
          onBlur={() => {
            if (draft.trim()) {
              addTag(draft);
              setDraft('');
            }
          }}
          placeholder={tags.length ? 'Add tag...' : 'Type a tag and press Enter'}
          className="min-w-[140px] flex-1 border-0 bg-transparent p-0.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed"
        />
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Press Enter or comma to add tags ({tags.length}/20).
      </p>
      {error && <p className="mt-1 text-xs text-rose-600">{error}</p>}
    </div>
  );
}

export default TagInput;
