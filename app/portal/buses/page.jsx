'use client';
import {useState,Fragment} from 'react';
import {supabase} from '../../../lib/supabase';
import {useAuth,useAsync,useToast,q} from '../../../lib/core';
import {useI18n} from '../../../lib/i18n';
import {Loading,Empty,Head,Only} from '../../../components/ui';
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
  },
  en: {
    title: 'Buses',
    sub: 'Bus routes and timings — no more asking or paper sheets.',
    addBus: 'Add bus', busName: 'Name', number: 'Number', capacity: 'Capacity', notes: 'Notes',
    addStop: 'Add stop', stop: 'Stop', morning: 'Morning', evening: 'Evening', seq: 'Order',
    route: 'Route', morningRun: 'Outbound', eveningRun: 'Return', seats: 'seats',
    added: 'Added', del: 'Delete', none: 'No buses yet', schedule: 'Timetable', outRun: 'Outbound', backRun: 'Return', addTime: 'Add time', timeOut: 'Departure', timeBack: 'Return time', timesNone: 'No times yet', timeReq: 'Departure time is required', stopReq: 'Stop name is required',
  },
  fr: {
    title: 'Bus',
    sub: 'Lignes et horaires des bus — plus besoin de demander ou de feuilles.',
    addBus: 'Ajouter un bus', busName: 'Nom', number: 'Numéro', capacity: 'Capacité', notes: 'Notes',
    addStop: 'Ajouter un arrêt', stop: 'Arrêt', morning: 'Matin', evening: 'Soir', seq: 'Ordre',
    route: 'Ligne', morningRun: 'Aller', eveningRun: 'Retour', seats: 'places',
    added: 'Ajouté', del: 'Supprimer', none: 'Aucun bus', schedule: 'Horaires', outRun: 'Aller', backRun: 'Retour', addTime: 'Ajouter un horaire', timeOut: "Heure d'aller", timeBack: "Heure de retour", timesNone: 'Aucun horaire', timeReq: "L'heure d'aller est requise", stopReq: 'Nom d’arrêt requis',
  },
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

      <Only roles={['admin', 'owner']}>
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
      </Only>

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
                <div className="bs-head"><Icon n="clock" s={14} /><b>{T.schedule}</b></div>
                {(bus.bus_times || []).length === 0 ? <p className="bs-none">{T.timesNone}</p> : (
                  <div className="bs-rows">
                    {(bus.bus_times || []).slice().sort((a, b2) => String(a.t_out).localeCompare(String(b2.t_out))).map(tt => (
                      <div key={tt.id} className="bs-row" title={staff ? T.del : undefined} onClick={staff ? () => delTime(tt.id) : undefined}>
                        <span className="bs-out">{String(tt.t_out).slice(0, 5)}</span>
                        <span className="bs-arrow" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg></span>
                        <span className="bs-back">{tt.t_back ? String(tt.t_back).slice(0, 5) : '—'}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
