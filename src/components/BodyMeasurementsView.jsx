import React, { useState } from 'react';
import { Ruler, Plus, Calendar, TrendingDown, TrendingUp, Sparkles, Trash2 } from 'lucide-react';
import { cmToInches, inchesToCm } from '../utils/helpers';

export default function BodyMeasurementsView({ 
  measurements, 
  setMeasurements, 
  unitSystem 
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'cm' : 'in';

  const [showLogModal, setShowLogModal] = useState(false);
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [activeHighlight, setActiveHighlight] = useState(null);

  // Form fields (in current display unit)
  const [formFields, setFormFields] = useState({
    chest: '',
    shoulders: '',
    waist: '',
    hips: '',
    armsLeft: '',
    armsRight: '',
    thighLeft: '',
    thighRight: '',
    calves: '',
    neck: ''
  });

  const sortedMeas = [...measurements].sort((a, b) => new Date(a.date) - new Date(b.date));
  const latest = sortedMeas[sortedMeas.length - 1] || {};
  const baseline = sortedMeas[0] || {};

  const handleFieldChange = (key, val) => {
    setFormFields({ ...formFields, [key]: val });
  };

  const handleSave = (e) => {
    e.preventDefault();
    const toCm = (val) => val ? (isMetric ? parseFloat(val) : inchesToCm(parseFloat(val))) : undefined;

    const newEntry = {
      id: `meas_${Date.now()}`,
      date: formDate,
      chestCm: toCm(formFields.chest),
      shouldersCm: toCm(formFields.shoulders),
      waistCm: toCm(formFields.waist),
      hipsCm: toCm(formFields.hips),
      armsLeftCm: toCm(formFields.armsLeft),
      armsRightCm: toCm(formFields.armsRight),
      thighLeftCm: toCm(formFields.thighLeft),
      thighRightCm: toCm(formFields.thighRight),
      calvesCm: toCm(formFields.calves),
      neckCm: toCm(formFields.neck)
    };

    const updated = [...measurements.filter(m => m.date !== formDate), newEntry];
    setMeasurements(updated);
    setShowLogModal(false);
  };

  const handleDelete = (id) => {
    if (confirm('Delete this measurement log?')) {
      setMeasurements(measurements.filter(m => m.id !== id));
    }
  };

  const getDisplayVal = (cmVal) => {
    if (cmVal === undefined || cmVal === null) return '-';
    return isMetric ? cmVal : cmToInches(cmVal);
  };

  const getDelta = (latestVal, baseVal) => {
    if (!latestVal || !baseVal) return null;
    const diff = latestVal - baseVal;
    if (Math.abs(diff) < 0.1) return '0';
    const displayDiff = isMetric ? diff.toFixed(1) : (diff / 2.54).toFixed(1);
    return diff > 0 ? `+${displayDiff}` : `${displayDiff}`;
  };

  const measurementMetrics = [
    { key: 'chestCm', label: 'Chest', current: latest.chestCm, base: baseline.chestCm, partId: 'chest' },
    { key: 'shouldersCm', label: 'Shoulders', current: latest.shouldersCm, base: baseline.shouldersCm, partId: 'shoulders' },
    { key: 'waistCm', label: 'Waist', current: latest.waistCm, base: baseline.waistCm, partId: 'waist' },
    { key: 'hipsCm', label: 'Hips', current: latest.hipsCm, base: baseline.hipsCm, partId: 'hips' },
    { key: 'armsRightCm', label: 'Biceps (Right)', current: latest.armsRightCm, base: baseline.armsRightCm, partId: 'arms' },
    { key: 'armsLeftCm', label: 'Biceps (Left)', current: latest.armsLeftCm, base: baseline.armsLeftCm, partId: 'arms' },
    { key: 'thighRightCm', label: 'Thigh (Right)', current: latest.thighRightCm, base: baseline.thighRightCm, partId: 'thighs' },
    { key: 'calvesCm', label: 'Calves', current: latest.calvesCm, base: baseline.calvesCm, partId: 'calves' },
    { key: 'neckCm', label: 'Neck', current: latest.neckCm, base: baseline.neckCm, partId: 'neck' },
  ];

  return (
    <div className="space-y-6 pb-12">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <Ruler className="w-8 h-8 text-emerald-400" />
            Body Circumference & Measurements
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track muscular expansion and waist reduction with precise circumference metrics.
          </p>
        </div>

        <button
          onClick={() => setShowLogModal(true)}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-extrabold text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4 stroke-[3]" /> Log Measurements
        </button>
      </div>

      {/* Main Grid: Body Map + Measurement Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Interactive Anatomical SVG Body Map */}
        <div className="lg:col-span-1 p-5 rounded-2xl bg-slate-900/90 border border-slate-800 shadow-xl flex flex-col items-center justify-center">
          <h3 className="text-sm font-extrabold text-white mb-2 uppercase tracking-wider">
            Anatomical Target Zones
          </h3>
          <p className="text-[11px] text-slate-400 mb-4 text-center">
            Hover over body parts or metrics below to locate measurement sites.
          </p>

          <div className="w-48 h-80 relative flex items-center justify-center">
            <svg viewBox="0 0 200 360" className="w-full h-full drop-shadow-xl select-none">
              {/* Head / Neck */}
              <circle cx="100" cy="35" r="22" fill="#1e293b" stroke="#334155" strokeWidth="2" />
              <rect 
                x="92" y="56" width="16" height="15" rx="3"
                fill={activeHighlight === 'neck' ? '#10b981' : '#334155'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('neck')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Shoulders */}
              <path 
                d="M50 82 Q100 68 150 82 L160 105 L40 105 Z" 
                fill={activeHighlight === 'shoulders' ? '#10b981' : '#1e293b'} 
                stroke="#334155"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('shoulders')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Chest */}
              <rect 
                x="60" y="102" width="80" height="40" rx="6"
                fill={activeHighlight === 'chest' ? '#10b981' : '#334155'}
                stroke="#475569"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('chest')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Biceps / Arms */}
              <rect 
                x="32" y="105" width="22" height="55" rx="8"
                fill={activeHighlight === 'arms' ? '#10b981' : '#1e293b'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('arms')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
              <rect 
                x="146" y="105" width="22" height="55" rx="8"
                fill={activeHighlight === 'arms' ? '#10b981' : '#1e293b'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('arms')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Waist */}
              <rect 
                x="68" y="146" width="64" height="26" rx="4"
                fill={activeHighlight === 'waist' ? '#10b981' : '#1e293b'}
                stroke="#38bdf8"
                strokeWidth="1.5"
                strokeDasharray="4 2"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('waist')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Hips */}
              <path 
                d="M65 174 Q100 178 135 174 L142 205 Q100 215 58 205 Z"
                fill={activeHighlight === 'hips' ? '#10b981' : '#334155'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('hips')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Thighs */}
              <rect 
                x="64" y="210" width="32" height="75" rx="8"
                fill={activeHighlight === 'thighs' ? '#10b981' : '#1e293b'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('thighs')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
              <rect 
                x="104" y="210" width="32" height="75" rx="8"
                fill={activeHighlight === 'thighs' ? '#10b981' : '#1e293b'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('thighs')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Calves */}
              <rect 
                x="68" y="290" width="26" height="55" rx="6"
                fill={activeHighlight === 'calves' ? '#10b981' : '#334155'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('calves')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
              <rect 
                x="106" y="290" width="26" height="55" rx="6"
                fill={activeHighlight === 'calves' ? '#10b981' : '#334155'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('calves')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
            </svg>
          </div>
        </div>

        {/* Current Measurements Cards */}
        <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-3 gap-3">
          {measurementMetrics.map(m => {
            const delta = getDelta(m.current, m.base);
            const isWaist = m.key === 'waistCm';
            // For waist: negative is good. For chest/arms: positive is good.
            const isGood = isWaist ? (parseFloat(delta) < 0) : (parseFloat(delta) > 0);

            return (
              <div 
                key={m.key}
                onMouseEnter={() => setActiveHighlight(m.partId)}
                onMouseLeave={() => setActiveHighlight(null)}
                className={`p-4 rounded-2xl bg-slate-900 border transition-all ${
                  activeHighlight === m.partId ? 'border-emerald-500 shadow-emerald-500/10 shadow-lg' : 'border-slate-800'
                }`}
              >
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1">{m.label}</div>
                <div className="flex items-baseline gap-1">
                  <span className="text-2xl font-black text-white font-mono">{getDisplayVal(m.current)}</span>
                  <span className="text-xs font-bold text-slate-400">{unitLabel}</span>
                </div>
                {delta && (
                  <div className={`mt-2 text-xs font-bold flex items-center gap-1 ${isGood ? 'text-emerald-400' : 'text-slate-400'}`}>
                    {delta > 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                    <span>{delta} {unitLabel} from start</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

      </div>

      {/* Measurement History Table */}
      <div className="rounded-2xl bg-slate-900/80 border border-slate-800 overflow-hidden shadow-lg">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="font-extrabold text-white text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-emerald-400" />
            Measurement History Log
          </h3>
          <span className="text-xs text-slate-400 font-semibold">{measurements.length} Records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-300">
            <thead className="bg-slate-950/60 font-bold text-slate-400 uppercase tracking-wider border-b border-slate-800">
              <tr>
                <th className="py-3 px-3">Date</th>
                <th className="py-3 px-3">Chest</th>
                <th className="py-3 px-3">Waist</th>
                <th className="py-3 px-3">Hips</th>
                <th className="py-3 px-3">Arms (L/R)</th>
                <th className="py-3 px-3">Thighs</th>
                <th className="py-3 px-3">Shoulders</th>
                <th className="py-3 px-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 font-mono">
              {sortedMeas.reverse().map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-800/40 transition-colors">
                  <td className="py-3 px-3 font-bold text-white">{entry.date}</td>
                  <td className="py-3 px-3 text-emerald-400">{getDisplayVal(entry.chestCm)}</td>
                  <td className="py-3 px-3 text-cyan-400">{getDisplayVal(entry.waistCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.hipsCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.armsLeftCm)} / {getDisplayVal(entry.armsRightCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.thighRightCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.shouldersCm)}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="text-slate-500 hover:text-rose-400 transition-colors"
                      title="Delete record"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Log Measurement Modal */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-lg bg-slate-900 border border-slate-700 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-extrabold text-white mb-4 flex items-center gap-2">
              <Ruler className="w-5 h-5 text-emerald-400" /> Log Body Circumference ({unitLabel})
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-slate-400 mb-1">Date</label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'chest', label: 'Chest' },
                  { id: 'waist', label: 'Waist' },
                  { id: 'shoulders', label: 'Shoulders' },
                  { id: 'hips', label: 'Hips' },
                  { id: 'armsRight', label: 'Right Bicep' },
                  { id: 'armsLeft', label: 'Left Bicep' },
                  { id: 'thighRight', label: 'Right Thigh' },
                  { id: 'calves', label: 'Calves' },
                  { id: 'neck', label: 'Neck' }
                ].map(item => (
                  <div key={item.id}>
                    <label className="block text-xs font-bold text-slate-400 mb-1">{item.label} ({unitLabel})</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="0.0"
                      value={formFields[item.id]}
                      onChange={(e) => handleFieldChange(item.id, e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-slate-700 text-white font-mono text-sm focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-semibold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-extrabold text-sm shadow-md"
                >
                  Save Measurements
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
