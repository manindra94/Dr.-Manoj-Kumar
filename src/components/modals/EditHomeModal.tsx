import React, { useState, useEffect, useRef } from 'react';
import { X, Save, Layers, Check, AlertCircle, Plus, Trash2 } from 'lucide-react';
import { localDB, StorageState } from '../../lib/db';
import { TechnicalVertical } from '../../types';

interface EditHomeModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentState: StorageState;
}

export const EditHomeModal: React.FC<EditHomeModalProps> = ({
  isOpen,
  onClose,
  currentState
}) => {
  const [heroTagline, setHeroTagline] = useState(
    currentState.homepageContent?.heroTagline || currentState.profile.heroTagline
  );
  const [heroDescription, setHeroDescription] = useState(
    currentState.homepageContent?.heroDescription || currentState.profile.heroDescription
  );
  const [announcement, setAnnouncement] = useState(
    currentState.homepageContent?.announcement || ''
  );
  const [copyrightText, setCopyrightText] = useState(
    currentState.homepageContent?.copyrightText ||
      `${currentState.profile.name} | ${currentState.profile.institution}. All Rights Reserved.`
  );
  const [yearsExp, setYearsExp] = useState(currentState.profile.stats.yearsExperience);
  const [affiliation, setAffiliation] = useState(currentState.profile.stats.affiliation);
  const [patents, setPatents] = useState(currentState.profile.stats.patentsFiled);
  const [citations, setCitations] = useState(currentState.profile.stats.citations);
  const [verticals, setVerticals] = useState<TechnicalVertical[]>(
    currentState.technicalVerticals || []
  );

  const [newVertical, setNewVertical] = useState({
    category: '',
    title: '',
    description: '',
    methodsText: ''
  });

  const [isSaving, setIsSaving] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen && closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, [isOpen]);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setHeroTagline(currentState.homepageContent?.heroTagline || currentState.profile.heroTagline);
      setHeroDescription(
        currentState.homepageContent?.heroDescription || currentState.profile.heroDescription
      );
      setAnnouncement(currentState.homepageContent?.announcement || '');
      setCopyrightText(
        currentState.homepageContent?.copyrightText ||
          `${currentState.profile.name} | ${currentState.profile.institution}. All Rights Reserved.`
      );
      setYearsExp(currentState.profile.stats.yearsExperience);
      setAffiliation(currentState.profile.stats.affiliation);
      setPatents(currentState.profile.stats.patentsFiled);
      setCitations(currentState.profile.stats.citations);
      setVerticals(currentState.technicalVerticals || []);
      setErrorMessage(null);
      setSavedSuccess(false);
    }
  }, [isOpen, currentState]);

  if (!isOpen) return null;

  const handleAddVertical = () => {
    if (!newVertical.title.trim()) return;
    const methods = newVertical.methodsText
      .split(',')
      .map((m) => m.trim())
      .filter(Boolean);
    setVerticals([
      ...verticals,
      {
        category: newVertical.category.trim() || 'RESEARCH AREA',
        title: newVertical.title.trim(),
        description: newVertical.description.trim(),
        methods
      }
    ]);
    setNewVertical({ category: '', title: '', description: '', methodsText: '' });
  };

  const handleUpdateVerticalField = (
    idx: number,
    field: keyof TechnicalVertical,
    value: string | string[]
  ) => {
    setVerticals((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleDeleteVertical = (idx: number) => {
    setVerticals((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setErrorMessage(null);

    try {
      await localDB.updateHomePageContent({
        heroTagline,
        heroDescription,
        announcement,
        copyrightText
      });

      await localDB.updateTechnicalVerticals(verticals);

      await localDB.updateProfile({
        heroTagline,
        heroDescription,
        stats: {
          ...currentState.profile.stats,
          yearsExperience: yearsExp,
          affiliation,
          patentsFiled: patents,
          citations
        }
      });

      setSavedSuccess(true);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        setSavedSuccess(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to save homepage content.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl rounded-2xl bg-[#0d1c2d] border border-[#1c2b3c] shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#ffc640]/10 border border-[#ffc640]/30 flex items-center justify-center text-[#ffc640]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-serif font-bold text-[#d4e4fa]">
                Manage Home Page (Database CMS)
              </h2>
              <p className="text-xs font-mono text-[#c6c6cd]">
                Update hero headlines, banner, stats, technical verticals, and copyright in SQLite & Cloud
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1c2b3c] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/50 text-red-200 text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {savedSuccess && (
          <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/50 text-emerald-300 text-xs font-mono flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Homepage content successfully saved and synced!</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-mono text-[#ffc640] mb-1.5 font-bold">
              LIVE ANNOUNCEMENT BANNER
            </label>
            <input
              type="text"
              value={announcement}
              onChange={(e) => setAnnouncement(e.target.value)}
              placeholder="e.g. CSIR-IMMT Advanced Materials & Laser Cladding Facility: Open for Collaborations"
              className="w-full px-4 py-2.5 rounded-lg bg-[#122131] border border-[#1c2b3c] focus:border-[#ffc640] text-sm text-[#d4e4fa] font-mono outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-[#d4e4fa] mb-1.5 font-bold">
              HERO MAIN TAGLINE / HEADLINE
            </label>
            <input
              type="text"
              required
              value={heroTagline}
              onChange={(e) => setHeroTagline(e.target.value)}
              placeholder="e.g. Advancing Metal Additive Manufacturing"
              className="w-full px-4 py-2.5 rounded-lg bg-[#122131] border border-[#1c2b3c] focus:border-[#ffc640] text-sm text-[#d4e4fa] font-serif font-bold outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-mono text-[#d4e4fa] mb-1.5 font-bold">
              HERO SUBTITLE & SCIENTIFIC SUMMARY
            </label>
            <textarea
              rows={3}
              required
              value={heroDescription}
              onChange={(e) => setHeroDescription(e.target.value)}
              className="w-full px-4 py-2.5 rounded-lg bg-[#122131] border border-[#1c2b3c] focus:border-[#ffc640] text-sm text-[#d4e4fa] font-sans outline-none leading-relaxed"
            />
          </div>

          <div className="border-t border-[#1c2b3c] pt-4 space-y-3">
            <h3 className="text-xs font-mono text-[#2fd9f4] font-bold uppercase tracking-wider">
              Homepage Fast Metrics Counters
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-mono text-[#c6c6cd] mb-1">YEARS EXP.</label>
                <input
                  type="text"
                  value={yearsExp}
                  onChange={(e) => setYearsExp(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#122131] border border-[#1c2b3c] text-xs font-mono text-[#ffc640] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#c6c6cd] mb-1">AFFILIATION</label>
                <input
                  type="text"
                  value={affiliation}
                  onChange={(e) => setAffiliation(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#122131] border border-[#1c2b3c] text-xs font-mono text-[#d4e4fa] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#c6c6cd] mb-1">PATENTS</label>
                <input
                  type="text"
                  value={patents}
                  onChange={(e) => setPatents(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#122131] border border-[#1c2b3c] text-xs font-mono text-[#ffc640] outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono text-[#c6c6cd] mb-1">CITATIONS</label>
                <input
                  type="text"
                  value={citations}
                  onChange={(e) => setCitations(e.target.value)}
                  className="w-full px-3 py-2 rounded bg-[#122131] border border-[#1c2b3c] text-xs font-mono text-[#2fd9f4] outline-none"
                />
              </div>
            </div>
          </div>

          {/* Technical Verticals Editor */}
          <div className="border-t border-[#1c2b3c] pt-4 space-y-3 font-mono text-xs">
            <h3 className="text-xs font-mono text-[#ffc640] font-bold uppercase tracking-wider">
              Technical Verticals ({verticals.length})
            </h3>

            <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
              {verticals.map((v, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-[#122131] border border-[#273647] space-y-2 relative"
                >
                  <button
                    type="button"
                    onClick={() => handleDeleteVertical(idx)}
                    className="absolute top-2.5 right-2.5 p-1 rounded text-red-400 hover:bg-red-950/40"
                    title="Delete vertical"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pr-8">
                    <input
                      type="text"
                      value={v.category}
                      onChange={(e) => handleUpdateVerticalField(idx, 'category', e.target.value)}
                      placeholder="Category label"
                      className="px-2.5 py-1.5 rounded bg-[#051424] border border-[#1c2b3c] text-[#ffc640] outline-none"
                    />
                    <input
                      type="text"
                      value={v.title}
                      onChange={(e) => handleUpdateVerticalField(idx, 'title', e.target.value)}
                      placeholder="Vertical title"
                      className="px-2.5 py-1.5 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] font-bold outline-none"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={v.description}
                    onChange={(e) => handleUpdateVerticalField(idx, 'description', e.target.value)}
                    placeholder="Technical summary..."
                    className="w-full px-2.5 py-1.5 rounded bg-[#051424] border border-[#1c2b3c] text-[#c6c6cd] outline-none"
                  />
                  <input
                    type="text"
                    value={(v.methods || []).join(', ')}
                    onChange={(e) =>
                      handleUpdateVerticalField(
                        idx,
                        'methods',
                        e.target.value
                          .split(',')
                          .map((m) => m.trim())
                          .filter(Boolean)
                      )
                    }
                    placeholder="Methods (comma separated: DED, SLM, EBSD)"
                    className="w-full px-2.5 py-1.5 rounded bg-[#051424] border border-[#1c2b3c] text-[#2fd9f4] outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
              <div className="text-[11px] font-bold text-[#2fd9f4]">+ Add New Technical Vertical</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={newVertical.category}
                  onChange={(e) => setNewVertical({ ...newVertical, category: e.target.value })}
                  placeholder="Category (e.g. SURFACE ENGINEERING)"
                  className="px-2.5 py-1.5 rounded bg-[#122131] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
                <input
                  type="text"
                  value={newVertical.title}
                  onChange={(e) => setNewVertical({ ...newVertical, title: e.target.value })}
                  placeholder="Vertical Title"
                  className="px-2.5 py-1.5 rounded bg-[#122131] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
              </div>
              <input
                type="text"
                value={newVertical.description}
                onChange={(e) => setNewVertical({ ...newVertical, description: e.target.value })}
                placeholder="Brief description of focus area..."
                className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newVertical.methodsText}
                  onChange={(e) => setNewVertical({ ...newVertical, methodsText: e.target.value })}
                  placeholder="Methods (comma separated, e.g. HVOF, Plasma Spray, XRD)"
                  className="flex-1 px-2.5 py-1.5 rounded bg-[#122131] border border-[#1c2b3c] text-[#2fd9f4] outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddVertical}
                  className="px-3 py-1.5 rounded bg-[#2fd9f4] hover:bg-cyan-400 text-[#051424] font-bold flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono text-[#c6c6cd] mb-1.5 font-bold">
              FOOTER COPYRIGHT NOTICE
            </label>
            <input
              type="text"
              value={copyrightText}
              onChange={(e) => setCopyrightText(e.target.value)}
              placeholder="e.g. CSIR-IMMT Laboratory Portfolio. All rights reserved."
              className="w-full px-4 py-2 rounded-lg bg-[#122131] border border-[#1c2b3c] focus:border-[#2fd9f4] text-xs font-mono text-[#d4e4fa] outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1c2b3c]">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-lg text-slate-400 hover:text-white font-mono text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 py-2.5 rounded-lg bg-[#ffc640] hover:bg-[#e3aa00] text-[#051424] font-bold font-mono text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg transition-colors"
            >
              <Save className="w-4 h-4" />
              <span>{isSaving ? 'SAVING CHANGES...' : 'SAVE & PUBLISH'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
