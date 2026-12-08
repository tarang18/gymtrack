import React, { useState, useRef } from 'react';
import { 
  Camera, 
  Sparkles, 
  Calendar, 
  Scale, 
  Trash2, 
  Sliders, 
  Grid, 
  Columns, 
  Maximize2, 
  Plus, 
  Upload, 
  X,
  ChevronLeft,
  ChevronRight,
  TrendingDown
} from 'lucide-react';
import { processUploadedImage, kgToLbs } from '../utils/helpers';
import ConfirmDialog from './ConfirmDialog';

export default function BodyImageView({ 
  photos, 
  setPhotos, 
  weightLogs, 
  unitSystem,
  onRecordActivity
}) {
  const isMetric = unitSystem === 'metric';
  const unitLabel = isMetric ? 'kg' : 'lbs';

  const [activeTab, setActiveTab] = useState('compare'); // 'compare' or 'gallery'
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [filterPose, setFilterPose] = useState('all');
  const [selectedPhotoForZoom, setSelectedPhotoForZoom] = useState(null);
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  // Before & After comparison state
  const [beforeIndex, setBeforeIndex] = useState(0);
  const [afterIndex, setAfterIndex] = useState(photos.length > 1 ? photos.length - 1 : 0);
  const [sliderPos, setSliderPos] = useState(50); // 0 to 100%
  const [compareMode, setCompareMode] = useState('slider'); // 'slider' or 'sideBySide'
  const sliderContainerRef = useRef(null);

  // Upload Form state
  const [uploadDate, setUploadDate] = useState(new Date().toISOString().split('T')[0]);
  const [uploadWeight, setUploadWeight] = useState('');
  const [uploadPose, setUploadPose] = useState('Front Relaxed');
  const [uploadNotes, setUploadNotes] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [uploadError, setUploadError] = useState('');

  // Poses list
  const poseOptions = [
    'Front Relaxed',
    'Front Flexed',
    'Side Profile',
    'Back Spread',
    'Back Flexed',
    'Legs / Calves'
  ];

  // Handle file selection and local compression
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setUploadError('Please select a valid image file');
      return;
    }

    try {
      setUploadError('');
      const compressedDataUrl = await processUploadedImage(file, 900, 0.85);
      setImagePreview(compressedDataUrl);

      // Auto-fill weight from weightLogs if exists for that date
      const matchedWeight = weightLogs.find(w => w.date === uploadDate);
      if (matchedWeight && !uploadWeight) {
        setUploadWeight(isMetric ? matchedWeight.weightKg : kgToLbs(matchedWeight.weightKg));
      }
    } catch (err) {
      setUploadError('Failed to process image. Please try another.');
    }
  };

  const handleSavePhoto = (e) => {
    e.preventDefault();
    if (!imagePreview) {
      setUploadError('Please select or snap a photo.');
      return;
    }

    const weightKg = uploadWeight ? (isMetric ? parseFloat(uploadWeight) : parseFloat(uploadWeight) / 2.20462) : 0;

    const newPhoto = {
      id: `photo_${Date.now()}`,
      date: uploadDate,
      weightKg: Number(weightKg.toFixed(1)),
      pose: uploadPose,
      notes: uploadNotes,
      imageUrl: imagePreview
    };

    const updated = [...photos, newPhoto].sort((a, b) => new Date(a.date) - new Date(b.date));
    setPhotos(updated);

    if (onRecordActivity) {
      onRecordActivity({
        type: 'photo',
        date: uploadDate,
        title: `Added Progress Photo (${uploadPose})`,
        description: weightKg > 0 ? `${isMetric ? `${newPhoto.weightKg} kg` : `${kgToLbs(newPhoto.weightKg)} lbs`}` : `Check-in on ${uploadDate}`,
        icon: 'Sparkles',
        badgeColor: 'purple'
      });
    }

    // Update after index to point to newest
    setAfterIndex(updated.length - 1);

    // Reset
    setImagePreview(null);
    setUploadNotes('');
    setUploadWeight('');
    setShowUploadModal(false);
  };

  const handleDeletePhoto = (id) => {
    setPendingDeleteId(id);
  };

  // Slider dragging logic
  const handleSliderMove = (clientX) => {
    if (!sliderContainerRef.current) return;
    const rect = sliderContainerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const pct = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setSliderPos(pct);
  };

  const handleTouchMove = (e) => {
    if (e.touches && e.touches[0]) {
      handleSliderMove(e.touches[0].clientX);
    }
  };

  const handleMouseMove = (e) => {
    if (e.buttons === 1) { // Left click held
      handleSliderMove(e.clientX);
    }
  };

  const safeBeforeIdx = photos.length > 0 ? Math.min(beforeIndex, photos.length - 1) : 0;
  const safeAfterIdx = photos.length > 0 ? Math.min(afterIndex, photos.length - 1) : 0;
  const beforePhoto = photos[safeBeforeIdx] || photos[0] || null;
  const afterPhoto = photos[safeAfterIdx] || photos[photos.length - 1] || null;

  // Compare diff stats
  const daysDiff = beforePhoto && afterPhoto 
    ? Math.round(Math.abs(new Date(afterPhoto.date) - new Date(beforePhoto.date)) / (1000 * 60 * 60 * 24))
    : 0;

  const weightDeltaKg = beforePhoto && afterPhoto ? afterPhoto.weightKg - beforePhoto.weightKg : 0;
  const weightDeltaDisplay = isMetric ? weightDeltaKg.toFixed(1) : (weightDeltaKg * 2.20462).toFixed(1);

  const filteredPhotos = filterPose === 'all' 
    ? photos 
    : photos.filter(p => p.pose === filterPose);

  return (
    <div className="space-y-6 pb-12 select-none">
      
      {/* Header and Action Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-4xl font-condensed font-black text-white tracking-wider uppercase flex items-center gap-2.5">
            <Camera className="w-8 h-8 text-[#ccff00]" />
            Body Image & Visual Progress
          </h1>
          <p className="text-xs text-[#8e95a5] mt-0.5 font-sans">
            Capture check-in photos, compare physical changes with the interactive before/after slider, and document your physique evolution.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Mode Switcher */}
          <div className="flex bg-[#14161f] p-1 rounded-2xl border border-[#232734] gap-1">
            <button
              onClick={() => setActiveTab('compare')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-all ${
                activeTab === 'compare'
                  ? 'bg-[#ccff00] text-black shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-[#1a1e2b]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5" /> Compare
            </button>
            <button
              onClick={() => setActiveTab('gallery')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-condensed font-black uppercase tracking-wider transition-all ${
                activeTab === 'gallery'
                  ? 'bg-[#ccff00] text-black shadow-md'
                  : 'text-slate-400 hover:text-white hover:bg-[#1a1e2b]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" /> Gallery ({photos.length})
            </button>
          </div>

          <button
            onClick={() => setShowUploadModal(true)}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] text-black font-condensed font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-[#ccff00]/25 transition-all hover:scale-[1.02]"
          >
            <Plus className="w-4 h-4 stroke-[3]" /> Add Check-In Photo
          </button>
        </div>
      </div>

      {photos.length === 0 ? (
        <div className="p-12 text-center rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl">
          <Camera className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
          <h3 className="text-lg font-condensed font-black text-white uppercase tracking-wider">No progress photos logged yet</h3>
          <p className="text-[#8e95a5] text-xs max-w-md mx-auto mt-1 mb-4">
            Upload your first physique check-in photo to start tracking physical visual transformations!
          </p>
          <button
            onClick={() => setShowUploadModal(true)}
            className="px-5 py-2.5 bg-[#ccff00] hover:bg-[#bcf000] text-black rounded-xl font-condensed font-black uppercase tracking-wider text-xs shadow-md shadow-[#ccff00]/25 transition-all"
          >
            Add First Photo
          </button>
        </div>
      ) : activeTab === 'compare' ? (
        
        /* BEFORE & AFTER COMPARISON VIEW */
        <div className="space-y-6">
          
          {/* Comparison Selector Controls Bar */}
          <div className="p-4 rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
            
            {/* Before selector */}
            <div className="w-full md:w-auto flex items-center gap-3">
              <span className="px-2.5 py-1 rounded-lg bg-rose-500/20 text-rose-400 border border-rose-500/30 text-xs font-mono font-bold uppercase">
                Before
              </span>
              <select
                value={beforeIndex}
                onChange={(e) => setBeforeIndex(Number(e.target.value))}
                className="px-3.5 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white text-xs font-mono font-semibold focus:border-[#ccff00] focus:outline-none"
              >
                {photos.map((p, idx) => (
                  <option key={p.id} value={idx}>
                    {p.date} • {isMetric ? p.weightKg : kgToLbs(p.weightKg)} {unitLabel} • {p.pose}
                  </option>
                ))}
              </select>
            </div>

            {/* Difference KPI Pill */}
            <div className="flex items-center gap-4 text-xs font-mono font-bold px-4 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-slate-300">
              <span className="flex items-center gap-1.5 text-slate-400">
                <Calendar className="w-3.5 h-3.5 text-[#ccff00]" /> {daysDiff} Days Apart
              </span>
              <span className="text-[#232734]">|</span>
              <span className="flex items-center gap-1.5">
                <Scale className="w-3.5 h-3.5 text-[#ccff00]" />
                <span className={weightDeltaKg <= 0 ? 'text-[#ccff00]' : 'text-rose-400'}>
                  {weightDeltaKg > 0 ? `+${weightDeltaDisplay}` : weightDeltaDisplay} {unitLabel}
                </span>
              </span>
            </div>

            {/* After selector & View mode */}
            <div className="w-full md:w-auto flex items-center justify-between md:justify-end gap-3">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#ccff00]/15 text-[#ccff00] border border-[#ccff00]/40 text-xs font-mono font-bold uppercase">
                  After
                </span>
                <select
                  value={afterIndex}
                  onChange={(e) => setAfterIndex(Number(e.target.value))}
                  className="px-3.5 py-2 rounded-xl bg-[#14161f] border border-[#232734] text-white text-xs font-mono font-semibold focus:border-[#ccff00] focus:outline-none"
                >
                  {photos.map((p, idx) => (
                    <option key={p.id} value={idx}>
                      {p.date} • {isMetric ? p.weightKg : kgToLbs(p.weightKg)} {unitLabel} • {p.pose}
                    </option>
                  ))}
                </select>
              </div>

              {/* Slider vs Side-by-Side toggle */}
              <button
                onClick={() => setCompareMode(compareMode === 'slider' ? 'sideBySide' : 'slider')}
                className="p-2 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] text-slate-300 border border-[#232734] text-xs font-bold transition-colors"
                title="Toggle Split-Slider / Side-by-Side view"
              >
                {compareMode === 'slider' ? <Columns className="w-4 h-4 text-[#ccff00]" /> : <Sliders className="w-4 h-4 text-[#ccff00]" />}
              </button>
            </div>

          </div>

          {/* COMPARE DISPLAY CONTAINER */}
          {compareMode === 'slider' && beforePhoto && afterPhoto ? (
            
            /* SPLIT SLIDER VIEW */
            <div className="p-4 sm:p-6 rounded-3xl bg-[#0c0d12] border border-[#1a1d26] shadow-xl flex flex-col items-center">
              <div 
                ref={sliderContainerRef}
                onMouseDown={handleMouseMove}
                onMouseMove={handleMouseMove}
                onTouchMove={handleTouchMove}
                className="relative w-full max-w-xl aspect-[4/5] rounded-2xl overflow-hidden shadow-2xl border border-[#232734] cursor-ew-resize select-none bg-black"
              >
                {/* AFTER PHOTO (Base Layer - 100% width) */}
                <img 
                  src={afterPhoto.imageUrl} 
                  alt="After" 
                  className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                />

                {/* AFTER BADGE */}
                <div className="absolute top-4 right-4 z-10 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md border border-[#ccff00]/40 text-xs font-mono font-bold text-[#ccff00] shadow-lg pointer-events-none">
                  AFTER: {afterPhoto.date} ({isMetric ? afterPhoto.weightKg : kgToLbs(afterPhoto.weightKg)} {unitLabel})
                </div>

                {/* BEFORE PHOTO (Clipped Layer - width = sliderPos %) */}
                <div 
                  className="absolute inset-0 overflow-hidden pointer-events-none"
                  style={{ width: `${sliderPos}%` }}
                >
                  <img 
                    src={beforePhoto.imageUrl} 
                    alt="Before" 
                    className="absolute inset-0 w-full h-full object-cover max-w-none"
                    style={{ width: sliderContainerRef.current ? `${sliderContainerRef.current.clientWidth}px` : '100%' }}
                  />
                  {/* BEFORE BADGE */}
                  <div className="absolute top-4 left-4 z-10 px-3 py-1.5 rounded-xl bg-black/80 backdrop-blur-md border border-rose-500/40 text-xs font-mono font-bold text-rose-300 shadow-lg">
                    BEFORE: {beforePhoto.date} ({isMetric ? beforePhoto.weightKg : kgToLbs(beforePhoto.weightKg)} {unitLabel})
                  </div>
                </div>

                {/* SLIDER DIVIDER LINE & HANDLE */}
                <div 
                  className="absolute top-0 bottom-0 w-0.5 bg-white shadow-2xl z-20 pointer-events-none"
                  style={{ left: `${sliderPos}%` }}
                >
                  <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#ccff00] text-black flex items-center justify-center shadow-xl font-bold text-xs border-2 border-black">
                    ↔
                  </div>
                </div>
              </div>

              {/* Slider Scrubbing Range Bar */}
              <div className="w-full max-w-xl mt-4 flex items-center gap-3">
                <span className="text-xs font-mono font-bold text-rose-400 uppercase">Before</span>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={sliderPos}
                  onChange={(e) => setSliderPos(Number(e.target.value))}
                  className="flex-1 accent-[#ccff00] h-2 bg-[#14161f] border border-[#232734] rounded-lg cursor-pointer"
                />
                <span className="text-xs font-mono font-bold text-[#ccff00] uppercase">After</span>
              </div>
            </div>

          ) : (

            /* SIDE BY SIDE VIEW */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Before Card */}
              <div className="rounded-3xl bg-[#0c0d12] border border-[#1a1d26] overflow-hidden shadow-xl p-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#1a1d26] mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-rose-500/20 text-rose-400 text-xs font-mono font-bold uppercase">Before</span>
                    <span className="font-mono text-sm font-bold text-white">{beforePhoto?.date}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-slate-400">
                    {isMetric ? beforePhoto?.weightKg : kgToLbs(beforePhoto?.weightKg || 0)} {unitLabel}
                  </span>
                </div>
                <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-black relative border border-[#232734]">
                  <img src={beforePhoto?.imageUrl} alt="Before" className="w-full h-full object-cover" />
                </div>
                <p className="text-xs text-[#8e95a5] italic mt-3">{beforePhoto?.notes || 'No notes'}</p>
              </div>

              {/* After Card */}
              <div className="rounded-3xl bg-[#0c0d12] border border-[#1a1d26] overflow-hidden shadow-xl p-4">
                <div className="flex items-center justify-between pb-3 border-b border-[#1a1d26] mb-3">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#ccff00]/15 text-[#ccff00] text-xs font-mono font-bold uppercase">After</span>
                    <span className="font-mono text-sm font-bold text-white">{afterPhoto?.date}</span>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#ccff00]">
                    {isMetric ? afterPhoto?.weightKg : kgToLbs(afterPhoto?.weightKg || 0)} {unitLabel}
                  </span>
                </div>
                <div className="aspect-[4/5] rounded-2xl overflow-hidden bg-black relative border border-[#232734]">
                  <img src={afterPhoto?.imageUrl} alt="After" className="w-full h-full object-cover" />
                </div>
                <p className="text-xs text-[#8e95a5] italic mt-3">{afterPhoto?.notes || 'No notes'}</p>
              </div>
            </div>

          )}

        </div>

      ) : (

        /* GALLERY GRID VIEW */
        <div className="space-y-4">
          
          {/* Pose Category Filter */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            {['all', ...poseOptions].map((pose) => (
              <button
                key={pose}
                onClick={() => setFilterPose(pose)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-condensed font-black uppercase tracking-wider whitespace-nowrap transition-all ${
                  filterPose === pose
                    ? 'bg-[#ccff00] text-black shadow-md'
                    : 'bg-[#14161f] text-slate-400 hover:text-white hover:bg-[#1a1e2b] border border-[#232734]'
                }`}
              >
                {pose === 'all' ? 'All Poses' : pose}
              </button>
            ))}
          </div>

          {/* Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredPhotos.map((photo) => (
              <div 
                key={photo.id}
                className="group rounded-3xl bg-[#0c0d12] border border-[#1a1d26] overflow-hidden shadow-xl hover:border-[#ccff00]/40 transition-all"
              >
                <div className="relative aspect-[4/5] overflow-hidden bg-black cursor-pointer" onClick={() => setSelectedPhotoForZoom(photo)}>
                  <img 
                    src={photo.imageUrl} 
                    alt={photo.pose} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/40 opacity-80 group-hover:opacity-90 transition-opacity"></div>
                  
                  {/* Top badges */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-lg bg-black/70 backdrop-blur-md text-[11px] font-mono font-bold text-white border border-white/10">
                      {photo.date}
                    </span>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleDeletePhoto(photo.id); }}
                      className="p-1 rounded-lg bg-black/70 hover:bg-rose-500/80 text-slate-300 hover:text-white transition-colors"
                      title="Delete photo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Bottom info */}
                  <div className="absolute bottom-2.5 left-2.5 right-2.5">
                    <div className="flex items-center justify-between text-xs font-bold font-mono">
                      <span className="text-white font-condensed font-black uppercase text-sm">{photo.pose}</span>
                      <span className="text-[#ccff00] font-mono">
                        {isMetric ? photo.weightKg : kgToLbs(photo.weightKg)} {unitLabel}
                      </span>
                    </div>
                    {photo.notes && (
                      <p className="text-[11px] text-[#8e95a5] truncate mt-0.5">{photo.notes}</p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

        </div>

      )}

      {/* Lightbox Zoom Modal */}
      {selectedPhotoForZoom && (
        <div 
          onClick={() => setSelectedPhotoForZoom(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md animate-fade-in"
        >
          <div 
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-[#0c0d12] border border-[#232734] rounded-3xl overflow-hidden shadow-2xl"
          >
            <div className="p-4 border-b border-[#1a1d26] flex items-center justify-between">
              <div>
                <h3 className="font-condensed font-black text-white text-lg uppercase tracking-wider">{selectedPhotoForZoom.pose}</h3>
                <p className="text-xs text-[#8e95a5] font-mono">
                  {selectedPhotoForZoom.date} • {isMetric ? selectedPhotoForZoom.weightKg : kgToLbs(selectedPhotoForZoom.weightKg)} {unitLabel}
                </p>
              </div>
              <button 
                onClick={() => setSelectedPhotoForZoom(null)}
                className="p-1.5 rounded-xl bg-[#14161f] border border-[#232734] text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[70vh] flex items-center justify-center p-2 bg-black">
              <img 
                src={selectedPhotoForZoom.imageUrl} 
                alt="Enlarged" 
                className="max-h-[68vh] object-contain rounded-2xl"
              />
            </div>
            {selectedPhotoForZoom.notes && (
              <div className="p-4 bg-[#14161f] text-xs text-slate-300 border-t border-[#1a1d26]">
                "{selectedPhotoForZoom.notes}"
              </div>
            )}
          </div>
        </div>
      )}

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md rounded-3xl bg-[#0c0d12] border border-[#232734] p-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <h2 className="text-xl font-condensed font-black text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Camera className="w-5 h-5 text-[#ccff00]" /> Log Progress Photo
            </h2>

            {uploadError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 text-xs font-semibold">
                {uploadError}
              </div>
            )}

            <form onSubmit={handleSavePhoto} className="space-y-4">
              
              {/* Photo Input Area */}
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">
                  Photo File / Camera Capture
                </label>
                <label className="flex flex-col items-center justify-center border-2 border-dashed border-[#232734] hover:border-[#ccff00]/60 rounded-2xl p-4 cursor-pointer bg-[#14161f] hover:bg-[#1a1e2b] transition-all">
                  {imagePreview ? (
                    <div className="relative w-full aspect-[4/5] rounded-xl overflow-hidden">
                      <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-xs font-bold text-white opacity-0 hover:opacity-100 transition-opacity">
                        Click to change photo
                      </div>
                    </div>
                  ) : (
                    <div className="py-6 text-center">
                      <Upload className="w-8 h-8 text-[#ccff00] mx-auto mb-2" />
                      <span className="text-sm font-condensed font-black text-white uppercase tracking-wider block">Choose Photo or Snap Camera</span>
                      <span className="text-xs text-[#8e95a5] font-mono mt-1 block">JPG, PNG, WEBP auto-optimized</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Date */}
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">Check-In Date</label>
                <input
                  type="date"
                  value={uploadDate}
                  onChange={(e) => setUploadDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                  required
                />
              </div>

              {/* Pose Category */}
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">Pose Category</label>
                <select
                  value={uploadPose}
                  onChange={(e) => setUploadPose(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white text-sm focus:border-[#ccff00] focus:outline-none"
                >
                  {poseOptions.map(p => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>

              {/* Weight at Check-in */}
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">
                  Weight at Check-in ({unitLabel})
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder={isMetric ? "e.g. 78.5" : "e.g. 173.0"}
                  value={uploadWeight}
                  onChange={(e) => setUploadWeight(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white font-mono text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-[#8e95a5] mb-1">Notes</label>
                <input
                  type="text"
                  placeholder="e.g. Morning lighting, end of week 4, abs definition"
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#14161f] border border-[#232734] text-white text-sm focus:border-[#ccff00] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#1a1d26]">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-xl bg-[#14161f] hover:bg-[#1a1e2b] border border-[#232734] text-slate-300 font-semibold text-sm transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!imagePreview}
                  className="px-5 py-2.5 rounded-xl bg-[#ccff00] hover:bg-[#bcf000] disabled:opacity-50 text-black font-condensed font-black uppercase tracking-wider text-sm shadow-lg shadow-[#ccff00]/25 transition-all"
                >
                  Save Photo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(pendingDeleteId)}
        title="Delete Progress Photo?"
        message="Remove this transformation photo from your gallery?"
        confirmText="Delete Photo"
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          const updated = photos.filter(p => p.id !== pendingDeleteId);
          setPhotos(updated);
          setBeforeIndex(0);
          setAfterIndex(Math.max(0, updated.length - 1));
          if (selectedPhotoForZoom?.id === pendingDeleteId) setSelectedPhotoForZoom(null);
          setPendingDeleteId(null);
        }}
      />

    </div>
  );
}
