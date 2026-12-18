import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Ruler, Plus, Calendar, TrendingDown, TrendingUp, Sparkles, Trash2 } from 'lucide-react';
import { cmToInches, inchesToCm } from '../utils/helpers';
import ConfirmDialog from './ConfirmDialog';

export default function BodyMeasurementsView({ 
  measurements, 
  setMeasurements, 
  unitSystem,
  onRecordActivity
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'cm' : 'in';

  const [showLogModal, setShowLogModal] = useState(false);
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [activeHighlight, setActiveHighlight] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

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

    if (onRecordActivity) {
      const filled = Object.entries(formFields).filter(([, v]) => v).map(([k, v]) => `${k} ${v} ${unitLabel}`);
      onRecordActivity({
        type: 'measurement',
        date: formDate,
        title: 'Logged Body Measurements',
        description: filled.length > 0 ? filled.slice(0, 3).join(' • ') : `Entry saved for ${formDate}`,
        icon: 'Sparkles',
        badgeColor: 'purple'
      });
    }

    setShowLogModal(false);
  };

  const handleDelete = (id) => {
    setPendingDeleteId(id);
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
          <h1 className="text-3xl sm:text-4xl font-condensed font-black text-[#16151a] tracking-wider uppercase flex items-center gap-2.5">
            <Ruler className="w-8 h-8 text-[#ff5a1f]" />
            Body Circumference & Measurements
          </h1>
          <p className="text-xs text-[#8a8578] mt-0.5 font-sans">
            Track muscular expansion and waist reduction with precise circumference metrics.
          </p>
        </div>

        <button
          onClick={() => setShowLogModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#ff5a1f]/25 transition-all hover:scale-[1.02]"
        >
          <Plus className="w-4 h-4 stroke-[3]" /> Log Measurements
        </button>
      </div>

      {/* Main Grid: Body Map + Measurement Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Interactive Anatomical SVG Body Map */}
        <div className="lg:col-span-1 p-5 rounded-3xl bg-white border border-[#efe8dc] shadow-xl flex flex-col items-center justify-center">
          <h3 className="text-sm font-condensed font-black text-[#16151a] mb-1 uppercase tracking-wider">
            Anatomical Target Zones
          </h3>
          <p className="text-[11px] text-[#8a8578] mb-4 text-center font-mono">
            Hover over body parts or metrics below to locate measurement sites.
          </p>

          <div className="w-48 h-80 relative flex items-center justify-center">
            <svg viewBox="0 0 200 360" className="w-full h-full drop-shadow-xl select-none">
              {/* Head / Neck */}
              <circle cx="100" cy="35" r="22" fill="#faf5ee" stroke="#d8cfc0" strokeWidth="2" />
              <rect 
                x="92" y="56" width="16" height="15" rx="3"
                fill={activeHighlight === 'neck' ? '#ff5a1f' : '#e8e0d2'}
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('neck')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Shoulders */}
              <path 
                d="M50 82 Q100 68 150 82 L160 105 L40 105 Z" 
                fill={activeHighlight === 'shoulders' ? '#ff5a1f' : '#faf5ee'} 
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('shoulders')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Chest */}
              <rect 
                x="60" y="102" width="80" height="40" rx="6"
                fill={activeHighlight === 'chest' ? '#ff5a1f' : '#e8e0d2'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('chest')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Biceps / Arms */}
              <rect 
                x="32" y="105" width="22" height="55" rx="8"
                fill={activeHighlight === 'arms' ? '#ff5a1f' : '#faf5ee'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('arms')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
              <rect 
                x="146" y="105" width="22" height="55" rx="8"
                fill={activeHighlight === 'arms' ? '#ff5a1f' : '#faf5ee'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('arms')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Waist */}
              <rect 
                x="68" y="146" width="64" height="26" rx="4"
                fill={activeHighlight === 'waist' ? '#ff5a1f' : '#faf5ee'}
                stroke="#ff5a1f"
                strokeWidth="1.5"
                strokeDasharray="4 2"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('waist')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Hips */}
              <path 
                d="M65 174 Q100 178 135 174 L142 205 Q100 215 58 205 Z"
                fill={activeHighlight === 'hips' ? '#ff5a1f' : '#e8e0d2'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('hips')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Thighs */}
              <rect 
                x="64" y="210" width="32" height="75" rx="8"
                fill={activeHighlight === 'thighs' ? '#ff5a1f' : '#faf5ee'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('thighs')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
              <rect 
                x="104" y="210" width="32" height="75" rx="8"
                fill={activeHighlight === 'thighs' ? '#ff5a1f' : '#faf5ee'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('thighs')}
                onMouseLeave={() => setActiveHighlight(null)}
              />

              {/* Calves */}
              <rect 
                x="68" y="290" width="26" height="55" rx="6"
                fill={activeHighlight === 'calves' ? '#ff5a1f' : '#e8e0d2'}
                stroke="#d8cfc0"
                className="transition-colors cursor-pointer"
                onMouseEnter={() => setActiveHighlight('calves')}
                onMouseLeave={() => setActiveHighlight(null)}
              />
              <rect 
                x="106" y="290" width="26" height="55" rx="6"
                fill={activeHighlight === 'calves' ? '#ff5a1f' : '#e8e0d2'}
                stroke="#d8cfc0"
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
                className={`p-4 rounded-2xl bg-white border transition-all ${activeHighlight === m.partId ? 'border-[#ff5a1f] shadow-[#ff5a1f]/10 shadow-lg' : 'border-[#efe8dc]'}`}
              >
                <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-[#8a8578] mb-1">{m.label}</div>
                <div className="flex items-baseline gap-1">
                  <span className="text-3xl font-condensed font-black text-[#16151a]">{getDisplayVal(m.current)}</span>
                  <span className="text-xs font-bold text-[#8a8578]">{unitLabel}</span>
                </div>
                {delta && (
                  <div className={`mt-2 text-xs font-bold flex items-center gap-1 ${isGood ? 'text-[#ff5a1f]' : 'text-[#8a8578]'}`}>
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
      <div className="rounded-3xl bg-white border border-[#efe8dc] overflow-hidden shadow-xl">
        <div className="p-4 sm:p-5 border-b border-[#efe8dc] flex items-center justify-between">
          <h3 className="font-condensed font-black uppercase text-[#16151a] tracking-wider text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#ff5a1f]" />
            Measurement History Log
          </h3>
          <span className="text-xs text-[#8a8578] font-semibold">{measurements.length} Records</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#4a463d]">
            <thead className="bg-white font-mono font-bold text-[#8a8578] uppercase tracking-wider border-b border-[#efe8dc]">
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
            <tbody className="divide-y divide-[#efe8dc] font-mono">
              {sortedMeas.reverse().map((entry) => (
                <tr key={entry.id} className="hover:bg-[#faf5ee] transition-colors">
                  <td className="py-3 px-3 font-bold text-[#16151a]">{entry.date}</td>
                  <td className="py-3 px-3 text-[#ff5a1f] font-bold">{getDisplayVal(entry.chestCm)}</td>
                  <td className="py-3 px-3 text-[#16151a]">{getDisplayVal(entry.waistCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.hipsCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.armsLeftCm)} / {getDisplayVal(entry.armsRightCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.thighRightCm)}</td>
                  <td className="py-3 px-3">{getDisplayVal(entry.shouldersCm)}</td>
                  <td className="py-3 px-3 text-right">
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="text-[#8a8578] hover:text-rose-400 transition-colors"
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
      {showLogModal && (typeof document !== 'undefined' ? createPortal(
        <div
          onClick={() => setShowLogModal(false)}
          className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-[#16151a]/70 backdrop-blur-sm animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-white border border-[#efe8dc] rounded-3xl p-6 shadow-2xl max-h-[85dvh] overflow-y-auto no-scrollbar"
          >
            <h2 className="text-xl font-condensed font-black uppercase text-[#16151a] tracking-wider mb-4 flex items-center gap-2">
              <Ruler className="w-5 h-5 text-[#ff5a1f] font-bold" /> Log Body Circumference ({unitLabel})
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase text-[#8a8578] mb-1">Date</label>
                <input
                  type="date"
                  value={formDate}
                  onChange={(e) => setFormDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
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
                    <label className="block text-xs font-bold text-[#8a8578] mb-1">{item.label} ({unitLabel})</label>
                    <input
                      type="number"
                      step="0.1"
                      placeholder="0.0"
                      value={formFields[item.id]}
                      onChange={(e) => handleFieldChange(item.id, e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#efe8dc] text-[#16151a] font-mono text-sm focus:border-[#ff5a1f] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#efe8dc]">
                <button
                  type="button"
                  onClick={() => setShowLogModal(false)}
                  className="px-4 py-2 rounded-xl bg-white hover:bg-[#faf5ee] border border-[#efe8dc] text-[#4a463d] font-semibold text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#ff5a1f] hover:bg-[#e84b12] text-white font-condensed font-black uppercase tracking-wider text-sm shadow-md shadow-[#ff5a1f]/25 transition-all"
                >
                  Save Measurements
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      ) : null)}

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteId)}
        title="Delete Measurement Log?"
        message="This will permanently remove this body measurement snapshot."
        confirmText="Delete"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          setMeasurements(measurements.filter(m => m.id !== pendingDeleteId));
          setPendingDeleteId(null);
        }}
      />

    </div>
  );
}
