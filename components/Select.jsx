'use client';
// Select — modern custom dropdown that replaces native <select>.
// Drop-in: same props as a native select (value, onChange, children as
// <option> elements) — children are parsed so callers keep their markup.
import {useEffect, useRef, useState} from 'react';
import Icon from './Icon';

export default function Select({value, onChange, children, className = '', ...rest}) {
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(-1);
  const box = useRef(null);

  const opts = [];
  const walk = (kids) => {
    (Array.isArray(kids) ? kids : [kids]).forEach((c) => {
      if (!c) return;
      if (Array.isArray(c)) return walk(c);
      if (c.type === 'option') opts.push({v: String(c.props.value ?? ''), l: c.props.children});
    });
  };
  walk(children);

  const cur = opts.find((o) => String(o.v) === String(value)) || opts[0];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const pick = (v) => {
    onChange?.({target: {value: v}});
    setOpen(false);
  };

  const onKey = (e) => {
    if (!open && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); setOpen(true); setHi(0); return; }
    if (!open) return;
    if (e.key === 'Escape') setOpen(false);
    else if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, opts.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (opts[hi]) pick(opts[hi].v); }
  };

  return (
    <div className={`sel ${className}`} ref={box}>
      <button type="button" className="sel-t" aria-haspopup="listbox" aria-expanded={open}
        onClick={() => setOpen((o) => !o)} onKeyDown={onKey} {...rest}>
        <span className="sel-v">{cur ? cur.l : ''}</span>
        <Icon n="chevron" s={15} className={'sel-c' + (open ? ' up' : '')} />
      </button>
      <div className={'sel-pop' + (open ? ' on' : '')} role="listbox" aria-hidden={!open} inert={!open}>
        {opts.map((o, i) => (
          <button key={o.v + i} type="button" role="option" aria-selected={String(o.v) === String(value)}
            className={'sel-o' + (String(o.v) === String(value) ? ' on' : '') + (i === hi ? ' hi' : '')}
            onMouseEnter={() => setHi(i)} onClick={() => pick(o.v)}>
            <span>{o.l}</span>
            {String(o.v) === String(value) && <Icon n="check" s={14} />}
          </button>
        ))}
        {!opts.length && <div className="sel-o muted">—</div>}
      </div>
      <select className="sel-sr" value={value} onChange={onChange} tabIndex={-1} aria-hidden="true" {...rest}>
        {children}
      </select>
    </div>
  );
}
