'use client';
import {useState,Fragment} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head} from '../../../components/ui';
import Icon from '../../../components/Icon';
import Select from '../../../components/Select';

const TX = {
  ar: {
    title: 'الحافلات',
    sub: 'مسارات الحافلات وأوقاتها — لا حاجة للسؤال أو للورق.',
    addBus: 'إضافة حافلة', busName: 'الاسم', number: 'الرقم', capacity: 'السعة', notes: 'ملاحظات',
    addStop: 'إضافة محطة', stop: 'المحطة', morning: 'الصباح', evening: 'المساء', seq: 'الترتيب',
    route: 'المسار', morningRun: 'الذهاب', eveningRun: 'العودة', seats: 'مقعد',
    added: 'تمت الإضافة', del: 'حذف', none: 'لا توجد حافلات بعد', schedule: 'جدول المواعيد', outRun: 'الذهاب', backRun: 'العودة', addTime: 'إضافة موعد', timeOut: 'وقت الذهاب', timeBack: 'وقت العودة', timesNone: 'لا توجد أوقات بعد', timeReq: 'وقت الذهاب مطلوب', stopReq: 'اسم المحطة مطلوب',
    estBack: 'العودة المتوقعة', departures: 'مواعيد الانطلاق', delTime: 'حذف الموعد',
  },
  en: {
    title: 'Buses',
    sub: 'Bus routes and timings — no more asking or paper sheets.',
    addBus: 'Add bus', busName: 'Name', number: 'Number', capacity: 'Capacity', notes: 'Notes',
    addStop: 'Add stop', stop: 'Stop', morning: 'Morning', evening: 'Evening', seq: 'Order',
    route: 'Route', morningRun: 'Outbound', eveningRun: 'Return', seats: 'seats',
    added: 'Added', del: 'Delete', none: 'No buses yet', schedule: 'Timetable', outRun: 'Outbound', backRun: 'Return', addTime: 'Add time', timeOut: 'Departure', timeBack: 'Return time', timesNone: 'No times yet', timeReq: 'Departure time is required', stopReq: 'Stop name is required',
    estBack: 'Estimated back', departures: 'Departures', delTime: 'Delete time',
  },
  fr: {
    title: 'Bus',
    sub: 'Lignes et horaires des bus — plus besoin de demander ou de feuilles.',
    addBus: 'Ajouter un bus', busName: 'Nom', number: 'Numéro', capacity: 'Capacité', notes: 'Notes',
    addStop: 'Ajouter un arrêt', stop: 'Arrêt', morning: 'Matin', evening: 'Soir', seq: 'Ordre',
    route: 'Ligne', morningRun: 'Aller', eveningRun: 'Retour', seats: 'places',
    added: 'Ajouté', del: 'Supprimer', none: 'Aucun bus', schedule: 'Horaires', outRun: 'Aller', backRun: 'Retour', addTime: 'Ajouter un horaire', timeOut: "Heure d'aller", timeBack: "Heure de retour", timesNone: 'Aucun horaire', timeReq: "L'heure d'aller est requise", stopReq: 'Nom d’arrêt requis',
    estBack: 'Retour estimé', departures: 'Départs', delTime: 'Supprimer l’horaire',
  },
};

// --- schedule rendering: morning/evening leg bullets (stop → stop) + estimated back ---
const legsOf = (stops, k) => {
  const out = [];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i][k], b = stops[i + 1][k];
    if (a && b) out.push([String(a).slice(0, 5), String(b).slice(0, 5)]);
  }
  return out;
};
const fmtBacks = (times) => {
  const b = [...new Set(times.map(x => x.t_back ? String(x.t_back).slice(0, 5) : null).filter(Boolean))];
  if (!b.length) return null;
  return b.length <= 3 ? b.join(' · ') : b[0] + ' – ' + b[b.length - 1];
};

export default function BusesPage() {
  const {lang} = useI18n();
  const L=(v,en,fr)=>lang==='en'?(en||v):lang==='fr'?(fr||v):v;
  const T = TX[lang] || TX.en;
  const {profile} = useAuth();
  const toast = useToast();
  const staff = ['admin', 'owner'].includes(profile?.role);
  const [b, setB] = useState({name: '', number: '', capacity: '', notes: ''});
  const [s, setS] = useState({bus: '', stop: '', morning: '', evening: ''});
  const [busy, setBusy] = useState(false);

  const d = useAsync(() => q(supabase.from('buses')
    .select('*,name_en,name_fr,bus_stops(seq,stop_name,stop_name_en,stop_name_fr,t_morning,t_evening),bus_times(id,t_out,t_back)')
    .order('created_at', {ascending: false})), []);

  const addBus = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      await q(supabase.from('buses').insert({name: b.name.trim(), number: b.number.trim() || null, capacity: b.capacity ? +b.capacity : null, notes: b.notes.trim() || null}));
      setB({name: '', number: '', capacity: '', notes: ''}); toast(T.added); d.reload();
    } catch (x) { toast(x.message); }
    setBusy(false);
  };
  const addStop = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      if (!s.stop.trim()) throw new Error(T.stopReq);
      const bus = d.data?.find(x => x.id === s.bus) || d.data?.[0];
      if (!bus) throw new Error(T.none);
      const seq = (bus.bus_stops?.length || 0) + 1;
      await q(supabase.from('bus_stops').insert({bus_id: bus.id, seq, stop_name: s.stop.trim(), t_morning: s.morning || null, t_evening: s.evening || null}));
      setS({...s, stop: '', morning: '', evening: ''}); toast(T.added); d.reload();
    } catch (x) { toast(x.message); }
    setBusy(false);
  };
  const [bt, setBt] = useState({ bus: '', out: '', back: '' });
  const addTime = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const bus = d.data?.find(x => x.id === bt.bus) || d.data?.[0];
      if (!bus) throw new Error(T.none);
      if (!bt.out) throw new Error(T.timeReq);
      await q(supabase.from('bus_times').insert({ bus_id: bus.id, t_out: bt.out, t_back: bt.back || null }));
      setBt({ ...bt, out: '', back: '' }); toast(T.added); d.reload();
    } catch (x) { toast(x.message); }
    setBusy(false);
  };
  const delTime = async (id) => {
    if (!confirm(t('confirm_delete'))) return;
    try { await q(supabase.from('bus_times').delete().eq('id', id)); d.reload(); } catch (x) { toast(x.message); }
  };
  const delBus = async (id) => {
    if (!confirm(t('confirm_delete'))) return;
    try { await q(supabase.from('buses').delete().eq('id', id)); d.reload(); } catch (x) { toast(x.message); }
  };
  const delStop = async (id) => {
    try { await q(supabase.from('bus_stops').delete().eq('id', id)); d.reload(); } catch (x) { toast(x.message); }
  };

  if (d.loading && !d.data) return <Loading />;
  if (d.error) return <Empty title={t('failed')} text={d.error.message} />;

  return (
    <>
      <Head title={T.title} sub={T.sub} />

      {staff && <>
        <div className="grid" style={{marginBottom: 12}}>
          <form className="card form" onSubmit={addBus}>
            <div className="ct"><span className="ic"><Icon n="bus" s={16} /></span>{T.addBus}</div>
            <label className="fld"><span>{T.busName}</span><input required value={b.name} onChange={e => setB({...b, name: e.target.value})} /></label>
            <label className="fld"><span>{T.number}</span><input value={b.number} onChange={e => setB({...b, number: e.target.value})} placeholder="B-04" /></label>
            <label className="fld"><span>{T.capacity}</span><input type="number" min="1" value={b.capacity} onChange={e => setB({...b, capacity: e.target.value})} /></label>
            <label className="fld"><span>{T.notes}</span><input value={b.notes} onChange={e => setB({...b, notes: e.target.value})} /></label>
            <div className="full"><button className="btn lime sm" disabled={busy}><Icon n="plus" s={15} /> {T.addBus}</button></div>
          </form>
          <form className="card form" onSubmit={addStop}>
            <div className="ct"><span className="ic"><Icon n="pin" s={16} /></span>{T.addStop}</div>
            <label className="fld"><span>{T.route}</span>
              <Select value={s.bus || (d.data && d.data[0]?.id) || ''} onChange={e => setS({...s, bus: e.target.value})}>
                {(d.data || []).map(x => <option key={x.id} value={x.id}>{L(x.name,x.name_en,x.name_fr)} {x.number ? `(${x.number})` : ''}</option>)}
              </Select>
            </label>
            <label className="fld"><span>{T.stop}</span><input required value={s.stop} onChange={e => setS({...s, stop: e.target.value})} /></label>
            <label className="fld"><span>{T.morning}</span><input type="time" value={s.morning} onChange={e => setS({...s, morning: e.target.value})} /></label>
            <label className="fld"><span>{T.evening}</span><input type="time" value={s.evening} onChange={e => setS({...s, evening: e.target.value})} /></label>
            <div className="full"><button className="btn lime sm" disabled={busy}><Icon n="plus" s={15} /> {T.addStop}</button></div>
          </form>
          <form className="card form" onSubmit={addTime}>
            <div className="ct"><span className="ic"><Icon n="clock" s={16} /></span>{T.addTime}</div>
            <label className="fld"><span>{T.route}</span>
              <Select value={bt.bus || (d.data && d.data[0]?.id) || ''} onChange={e => setBt({...bt, bus: e.target.value})}>
                {(d.data || []).map(x => <option key={x.id} value={x.id}>{L(x.name,x.name_en,x.name_fr)} {x.number ? `(${x.number})` : ''}</option>)}
              </Select>
            </label>
            <label className="fld"><span>{T.timeOut}</span><input type="time" required value={bt.out} onChange={e => setBt({...bt, out: e.target.value})} /></label>
            <label className="fld"><span>{T.timeBack}</span><input type="time" value={bt.back} onChange={e => setBt({...bt, back: e.target.value})} /></label>
            <div className="full"><button className="btn lime sm" disabled={busy}><Icon n="plus" s={15} /> {T.addTime}</button></div>
          </form>
        </div>
      </>}

      {!d.data?.length ? <Empty title={T.none} /> : (
        <div className="grid">
          {d.data.map(bus => (
            <div className="card" key={bus.id}>
              <div className="ct">
                <span className="ic"><Icon n="bus" s={16} /></span>
                <b>{L(bus.name,bus.name_en,bus.name_fr)}</b>
                {bus.number && <span className="badge">{bus.number}</span>}
                {bus.capacity && <small style={{opacity: .65}}>{bus.capacity} {T.seats}</small>}
                {staff && <button className="btn red sm" style={{marginInlineStart: 'auto'}} onClick={() => delBus(bus.id)}>{T.del}</button>}
              </div>
              {bus.notes && <p style={{fontSize: 13, opacity: .7, margin: '4px 0 0'}}>{bus.notes}</p>}
              <div className="bus-route">
                {(bus.bus_stops || []).sort((a, b2) => a.seq - b2.seq).map((st, i, arr) => (
                  <div className="bus-stop" key={st.id || i}>
                    <div className="bus-rail">
                      <span className="bus-dot" data-first={i === 0} data-last={i === arr.length - 1} />
                      {i < arr.length - 1 && <span className="bus-line" />}
                    </div>
                    <div className="bus-info">
                      <b>{L(st.stop_name,st.stop_name_en,st.stop_name_fr)}</b>
                      <div className="bus-times">
                        {st.t_morning && <span className="bus-pill"><Icon n="clock" s={12} /> {st.t_morning}</span>}
                        {st.t_evening && <span className="bus-pill eve"><Icon n="clock" s={12} /> {st.t_evening}</span>}
                      </div>
                    </div>
                    {staff && <button className="btn red sm" onClick={() => delStop(st.id)} aria-label={T.del}>✕</button>}
                  </div>
                ))}
              </div>
              <div className="bus-sched">
                {(() => {
                  const sts = (bus.bus_stops || []).slice().sort((a, b2) => a.seq - b2.seq);
                  const mLegs = legsOf(sts, 't_morning');
                  const eLegs = legsOf(sts, 't_evening');
                  const times = (bus.bus_times || []).slice().sort((a, b2) => String(a.t_out).localeCompare(String(b2.t_out)));
                  const back = fmtBacks(times);
                  const lastEv = sts.length && sts[sts.length - 1].t_evening ? String(sts[sts.length - 1].t_evening).slice(0, 5) : null;
                  const eBack = lastEv || back;
                  const outs = [...new Set(times.map(x => String(x.t_out).slice(0, 5)))];
                  return (
                    <>
                      <div className="bs-periods">
                        <div className="bs-period">
                          <div className="bs-head am"><span className="bs-sun" aria-hidden="true">☀</span><b>{T.morning}</b></div>
                          {mLegs.length ? (
                            <ul className="bs-legs">{mLegs.map(([a, b2], i) => (
                              <li key={i}><span>{a}</span><i aria-hidden="true">→</i><span>{b2}</span></li>
                            ))}</ul>
                          ) : <p className="bs-none">{T.timesNone}</p>}
                          {back && <div className="bs-back"><span aria-hidden="true">↩</span> {T.estBack}: <b>{back}</b></div>}
                        </div>
                        <div className="bs-period">
                          <div className="bs-head eve"><span className="bs-moon" aria-hidden="true">☾</span><b>{T.evening}</b></div>
                          {eLegs.length ? (
                            <ul className="bs-legs">{eLegs.map(([a, b2], i) => (
                              <li key={i}><span>{a}</span><i aria-hidden="true">→</i><span>{b2}</span></li>
                            ))}</ul>
                          ) : <p className="bs-none">{T.timesNone}</p>}
                          {eBack && <div className="bs-back"><span aria-hidden="true">↩</span> {T.estBack}: <b>{eBack}</b></div>}
                        </div>
                      </div>
                      {outs.length > 0 && (
                        <div className="bs-outs">
                          <span className="bs-outs-t">{T.departures}</span>
                          {outs.map(o => (
                            <span className="bs-chip" key={o} title={staff ? T.delTime : undefined}
                              onClick={staff ? () => { const row = times.find(x => String(x.t_out).slice(0, 5) === o); if (row) delTime(row.id); } : undefined}>
                              {o}{staff && <i aria-hidden="true">✕</i>}
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
