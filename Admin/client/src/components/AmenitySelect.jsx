import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import { AMENITIES } from '../constants';

/** Searchable multi-select dropdown for hotel amenities */
export default function AmenitySelect({ value = [], onChange }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef();

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const toggle = (key) => onChange(value.includes(key) ? value.filter((k) => k !== key) : [...value, key]);
  const options = Object.entries(AMENITIES).filter(([, label]) => label.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="ms" ref={ref}>
      <div
        className={`ms__control ${open ? 'open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        role="combobox"
        aria-expanded={open}
        id="amenity-select"
      >
        {value.length === 0 && <span className="ms__placeholder">Select amenities…</span>}
        {value.map((k) => (
          <span className="ms__tag" key={k}>
            <Icon name={k} />
            {AMENITIES[k]}
            <button
              type="button"
              aria-label={`Remove ${AMENITIES[k]}`}
              onClick={(e) => {
                e.stopPropagation();
                toggle(k);
              }}
            >
              <Icon name="close" size={11} />
            </button>
          </span>
        ))}
        <Icon name="chevronDown" />
      </div>

      {open && (
        <div className="ms__menu">
          <div className="ms__search">
            <input
              className="input"
              autoFocus
              placeholder="Search amenities…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              id="amenity-search"
            />
          </div>
          <div className="ms__list">
            {options.map(([key, label]) => {
              const on = value.includes(key);
              return (
                <button type="button" key={key} className={`ms__opt ${on ? 'on' : ''}`} onClick={() => toggle(key)}>
                  <span className="ico">
                    <Icon name={key} />
                  </span>
                  {label}
                  <span className="check">{on && <Icon name="check" strokeWidth={3} />}</span>
                </button>
              );
            })}
            {options.length === 0 && <div style={{ padding: 14, color: '#949c98', fontSize: 12 }}>No match</div>}
          </div>
          <div className="ms__foot">
            <span>{value.length} selected</span>
            <div style={{ display: 'flex', gap: 14 }}>
              <button type="button" onClick={() => onChange(Object.keys(AMENITIES))}>
                Select all
              </button>
              <button type="button" onClick={() => onChange([])}>
                Clear
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
