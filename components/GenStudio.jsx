'use client';
// Local generation studio — images, music and video on the user's GPU via
// diffusers.js (WebGPU). Fully inside the project: no external AI services.
// Weights stream once from the Hugging Face Hub and are cached in the browser.
import { useEffect, useRef, useState } from 'react';
import { MODELS, supportsWebGPU, checkModel, loadPipe, genImage, genVideo, genMusic, disposePipe } from '../lib/localgen';
import Icon from './Icon';

const ASPECTS = [
  ['1024x1024', '1:1'], ['1280x768', '5:3'], ['768x1280', '3:5'], ['896x1152', '3:4'], ['1152x896', '4:3'],
];
const VID_SIZES = [['480x832', '480×832'], ['256x416', '256×416']];
const VID_FRAMES = [[81, '≈5s'], [49, '≈3s'], [25, '≈1.5s']];
const MUSIC_LANGS = [['', 'Auto'], ['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español']];

export default function GenStudio({ t }) {
  const [mode, setMode] = useState('image');
  const [models, setModels] = useState(() => Object.fromEntries(Object.keys(MODELS).map((k) => [k, MODELS[k][0].id])));
  const [support, setSupport] = useState('checking'); // checking | ok | no

  const [prompt, setPrompt] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6));
  const [steps, setSteps] = useState(4);
  const [aspect, setAspect] = useState('1024x1024');
  const [vidSize, setVidSize] = useState('480x832');
  const [vidFrames, setVidFrames] = useState(81);
  const [fast, setFast] = useState(false);
  const [duration, setDuration] = useState(60);
  const [bpm, setBpm] = useState('');
  const [key, setKey] = useState('');
  const [lang, setLang] = useState('');
  const [memSaver, setMemSaver] = useState(false);

  const [phase, setPhase] = useState('idle'); // idle | loading | ready | gen | done | error
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null); // {url, name}
  const pipeRef = useRef(null);
  const pipeModeRef = useRef(null);
  const abortRef = useRef(null);

  useEffect(() => {
    let live = true;
    supportsWebGPU().then((ok) => live && setSupport(ok ? 'ok' : 'no'));
    return () => {
      live = false;
      if (result && result.url.startsWith('blob:')) URL.revokeObjectURL(result.url);
      disposePipe(pipeRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cur = MODELS[mode].find((m) => m.id === models[mode]) || MODELS[mode][0];
  const busy = phase === 'loading' || phase === 'gen';

  function abort() {
    if (abortRef.current) { try { abortRef.current.abort(); } catch {} }
    abortRef.current = null;
    setPhase(pipeRef.current ? 'ready' : 'idle');
    setStatus('');
  }

  async function load() {
    setErr('');
    setPhase('loading');
    setStatus(t('gen_loading'));
    abortRef.current = new AbortController();
    try {
      const { ok, reason } = await checkModel(cur.id);
      if (!ok) throw new Error(reason || t('gen_err'));
      if (pipeRef.current && pipeModeRef.current !== mode) {
        await disposePipe(pipeRef.current);
        pipeRef.current = null;
      }
      if (!pipeRef.current) {
        pipeRef.current = await loadPipe(cur.id, ({ component, pct }) => {
          setStatus(`${t('gen_loading')} — ${component || ''} ${pct}%`);
        }, { memorySaver: memSaver, signal: abortRef.current.signal });
        pipeModeRef.current = mode;
      }
      setPhase('ready');
      setStatus(t('gen_ready'));
    } catch (e) {
      setPhase('error');
      setErr(String((e && e.message) || e).slice(0, 240));
      setStatus('');
    }
    abortRef.current = null;
  }

  async function run() {
    setErr('');
    setPhase('gen');
    setStatus(`${t('gen_step')} …`);
    abortRef.current = new AbortController();
    const onStep = (step, total) => setStatus(`${t('gen_step')} ${step} ${t('gen_of')} ${total}`);
    try {
      let blob, name;
      const common = { prompt: prompt.trim(), seed, signal: abortRef.current.signal };
      if (mode === 'image') {
        const [w, h] = aspect.split('x').map(Number);
        blob = await genImage(pipeRef.current, { ...common, width: w, height: h, steps }, onStep);
        name = 'universai-image.png';
      } else if (mode === 'video') {
        const [w, h] = vidSize.split('x').map(Number);
        blob = await genVideo(pipeRef.current, {
          ...common, width: w, height: h, frames: vidFrames,
          steps: fast ? 4 : 30, guidance: fast ? 1 : 5, fast,
        }, onStep);
        name = 'universai-clip.mp4';
      } else {
        blob = await genMusic(pipeRef.current, {
          ...common, lyrics: lyrics.trim(), duration: Number(duration) || 60,
          bpm: bpm ? Number(bpm) : 0, keyscale: key.trim() || '', language: lang || '',
        }, onStep);
        name = 'universai-track.wav';
      }
      if (result && result.url.startsWith('blob:')) URL.revokeObjectURL(result.url);
      setResult({ url: URL.createObjectURL(blob), name });
      setPhase('done');
      setStatus(t('gen_ready'));
    } catch (e) {
      if (String((e && e.name) || '') === 'AbortError') {
        setPhase('ready');
        setStatus('');
      } else {
        setPhase('error');
        setErr(String((e && e.message) || e).slice(0, 240));
        setStatus('');
      }
    }
    abortRef.current = null;
  }

  async function unload() {
    await disposePipe(pipeRef.current);
    pipeRef.current = null;
    pipeModeRef.current = null;
    setPhase('idle');
    setStatus('');
  }

  if (support === 'checking') return <div className="tb-err">{t('gen_loading')}</div>;
  if (support === 'no') {
    return (
      <div className="tb-panel">
        <div className="tb-err">{t('gen_no_gpu')}</div>
        <button className="tb-btn" onClick={() => { location.hash = 'studio=image'; }}>{t('gen_go_cloud')}</button>
      </div>
    );
  }

  return (
    <div className="gs">
      <p className="gs-sub">{t('gen_sub')} <small>{t('gen_first_load')} {t('gen_cached')}.</small></p>

      <nav className="gs-modes">
        {[['image', t('gen_image')], ['music', t('gen_music')], ['video', t('gen_video')]].map(([k, l]) => (
          <button key={k} className={mode === k ? 'on' : ''} onClick={() => { if (!busy) { setMode(k); setPhase('idle'); setStatus(''); setErr(''); } }}>{l}</button>
        ))}
      </nav>

      <div className="gs-models">
        {MODELS[mode].map((m) => (
          <button
            key={m.id}
            className={`gs-chip ${models[mode] === m.id ? 'on' : ''}`}
            onClick={() => { if (!busy) { setModels((s) => ({ ...s, [mode]: m.id })); setPhase('idle'); setStatus(''); } }}
            title={m.id}
          >
            <b>{m.id.split('/')[1]}</b>
            <small>{[m.size, m.license].filter(Boolean).join(' · ')}{!m.commercial ? ` · ${t('gen_nc')}` : ''}</small>
          </button>
        ))}
      </div>

      <label className="tb-fld"><span>{t('gen_prompt')}</span>
        <textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder={t('tb_gen_hint')} />
      </label>

      {mode === 'music' && (
        <label className="tb-fld"><span>{t('gen_lyrics')}</span>
          <textarea rows={4} value={lyrics} onChange={(e) => setLyrics(e.target.value)} placeholder={'[Verse]\n…\n\n[Chorus]\n…'} />
        </label>
      )}

      <div className="gs-grid">
        {mode === 'image' && (
          <>
            <label className="tb-fld"><span>{t('gen_size')}</span>
              <select value={aspect} onChange={(e) => setAspect(e.target.value)}>
                {ASPECTS.map(([v, l]) => <option key={v} value={v}>{l} ({v})</option>)}
              </select>
            </label>
            <label className="tb-fld"><span>{t('gen_steps')}</span>
              <input type="number" min={1} max={50} value={steps} onChange={(e) => setSteps(Math.max(1, Math.min(50, Number(e.target.value) || 1)))} />
            </label>
          </>
        )}
        {mode === 'video' && (
          <>
            <label className="tb-fld"><span>{t('gen_size')}</span>
              <select value={vidSize} onChange={(e) => setVidSize(e.target.value)}>
                {VID_SIZES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <label className="tb-fld"><span>{t('gen_dur')}</span>
              <select value={vidFrames} onChange={(e) => setVidFrames(Number(e.target.value))}>
                {VID_FRAMES.map(([v, l]) => <option key={v} value={v}>{l} · {v}</option>)}
              </select>
            </label>
            <label className="tb-fld gs-check">
              <input type="checkbox" checked={fast} onChange={(e) => setFast(e.target.checked)} />
              <span>{t('gen_fast')}</span>
            </label>
          </>
        )}
        {mode === 'music' && (
          <>
            <label className="tb-fld"><span>{t('gen_dur')}</span>
              <input type="number" min={10} max={240} value={duration} onChange={(e) => setDuration(e.target.value)} />
            </label>
            <label className="tb-fld"><span>{t('gen_bpm')}</span>
              <input type="number" min={40} max={220} placeholder="auto" value={bpm} onChange={(e) => setBpm(e.target.value)} />
            </label>
            <label className="tb-fld"><span>{t('gen_key')}</span>
              <input placeholder="auto (D major…)" value={key} onChange={(e) => setKey(e.target.value)} />
            </label>
            <label className="tb-fld"><span>{t('gen_lang')}</span>
              <select value={lang} onChange={(e) => setLang(e.target.value)}>
                {MUSIC_LANGS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </>
        )}
        <label className="tb-fld"><span>{t('gen_seed')}</span>
          <div className="gs-seed">
            <input type="number" value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} />
            <button type="button" className="tb-btn ghost" onClick={() => setSeed(Math.floor(Math.random() * 1e6))}><Icon n="dice" s={15} /></button>
          </div>
        </label>
        <label className="tb-fld gs-check">
          <input type="checkbox" checked={memSaver} onChange={(e) => setMemSaver(e.target.checked)} disabled={busy || !!pipeRef.current} />
          <span>{t('gen_mem_save')}</span>
        </label>
      </div>

      <div className="gs-acts">
        {!pipeRef.current || pipeModeRef.current !== mode ? (
          <button className="tb-btn lime" onClick={load} disabled={busy || !prompt.trim()}>{t('gen_load')}</button>
        ) : (
          <>
            <button className="tb-btn lime" onClick={run} disabled={busy || phase === 'loading' || !prompt.trim()}>{t('gen_run')}</button>
            <button className="tb-btn ghost" onClick={unload} disabled={busy}>{t('gen_unload')}</button>
          </>
        )}
        {busy && <button className="tb-btn danger" onClick={abort}>{t('gen_cancel')}</button>}
      </div>

      {status && <div className="gs-status">{status}</div>}
      {err && <div className="tb-err">{err}</div>}

      {result && (
        <div className="gs-out">
          {mode === 'image' && <img src={result.url} alt={prompt} />}
          {mode === 'video' && <video src={result.url} controls />}
          {mode === 'music' && <audio src={result.url} controls />}
          <a className="tb-btn" href={result.url} download={result.name}>↓ {t('gen_download')}</a>
        </div>
      )}
    </div>
  );
}
