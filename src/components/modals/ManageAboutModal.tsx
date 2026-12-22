import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Plus,
  Trash2,
  Save,
  GraduationCap,
  Briefcase,
  Award,
  Check,
  Flame,
  Building,
  AlertCircle
} from 'lucide-react';
import { localDB, StorageState } from '../../lib/db';
import {
  CareerMilestone,
  AcademicDegree,
  AwardItem,
  ResearchExpertiseItem
} from '../../types';

interface ManageAboutModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentState: StorageState;
}

export const ManageAboutModal: React.FC<ManageAboutModalProps> = ({
  isOpen,
  onClose,
  currentState
}) => {
  const [activeTab, setActiveTab] = useState<
    'career' | 'academic' | 'awards' | 'expertise' | 'affiliations'
  >('career');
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

  // Career state
  const [career, setCareer] = useState<CareerMilestone[]>(currentState.careerJourney || []);
  const [newCareer, setNewCareer] = useState<CareerMilestone>({
    period: '',
    title: '',
    institution: '',
    description: '',
    isCurrent: false
  });

  // Academic state
  const [academic, setAcademic] = useState<AcademicDegree[]>(
    currentState.academicFoundation || []
  );
  const [newDegree, setNewDegree] = useState<AcademicDegree>({
    period: '',
    degree: '',
    institution: '',
    field: '',
    description: ''
  });

  // Awards state
  const [awards, setAwards] = useState<AwardItem[]>(currentState.awards || []);
  const [newAward, setNewAward] = useState<AwardItem>({
    year: '',
    title: '',
    description: ''
  });

  // Research Expertise state
  const [expertise, setExpertise] = useState<ResearchExpertiseItem[]>(
    currentState.profile.researchExpertise || []
  );
  const [newExpertise, setNewExpertise] = useState<ResearchExpertiseItem>({
    id: '',
    title: '',
    description: '',
    icon: 'flame'
  });

  // Affiliations state
  const [affiliations, setAffiliations] = useState<string[]>(
    currentState.profile.affiliations || []
  );
  const [newAffiliation, setNewAffiliation] = useState('');

  const [isSaving, setIsSaving] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setCareer(currentState.careerJourney || []);
      setAcademic(currentState.academicFoundation || []);
      setAwards(currentState.awards || []);
      setExpertise(currentState.profile.researchExpertise || []);
      setAffiliations(currentState.profile.affiliations || []);
      setErrorMsg(null);
      setSuccess(false);
    }
  }, [isOpen, currentState]);

  if (!isOpen) return null;

  const handleAddCareer = () => {
    if (!newCareer.title.trim() || !newCareer.institution.trim()) return;
    setCareer([newCareer, ...career]);
    setNewCareer({ period: '', title: '', institution: '', description: '', isCurrent: false });
  };

  const handleDeleteCareer = (index: number) => {
    setCareer(career.filter((_, i) => i !== index));
  };

  const handleAddDegree = () => {
    if (!newDegree.degree.trim() || !newDegree.institution.trim()) return;
    setAcademic([newDegree, ...academic]);
    setNewDegree({ period: '', degree: '', institution: '', field: '', description: '' });
  };

  const handleDeleteDegree = (index: number) => {
    setAcademic(academic.filter((_, i) => i !== index));
  };

  const handleAddAward = () => {
    if (!newAward.title.trim() || !newAward.year.trim()) return;
    setAwards([newAward, ...awards]);
    setNewAward({ year: '', title: '', description: '' });
  };

  const handleDeleteAward = (index: number) => {
    setAwards(awards.filter((_, i) => i !== index));
  };

  const handleAddExpertise = () => {
    if (!newExpertise.title.trim()) return;
    setExpertise([
      ...expertise,
      {
        ...newExpertise,
        id: `exp-${Date.now()}`
      }
    ]);
    setNewExpertise({ id: '', title: '', description: '', icon: 'flame' });
  };

  const handleDeleteExpertise = (index: number) => {
    setExpertise(expertise.filter((_, i) => i !== index));
  };

  const handleAddAffiliation = () => {
    if (!newAffiliation.trim()) return;
    setAffiliations([...affiliations, newAffiliation.trim()]);
    setNewAffiliation('');
  };

  const handleDeleteAffiliation = (index: number) => {
    setAffiliations(affiliations.filter((_, i) => i !== index));
  };

  const handleSaveAll = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await localDB.saveCareerMilestones(career);
      await localDB.saveAcademicFoundation(academic);
      await localDB.saveAwards(awards);
      await localDB.updateProfile({
        researchExpertise: expertise,
        affiliations
      });
      setSuccess(true);
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
      closeTimerRef.current = setTimeout(() => {
        setSuccess(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Error saving About section data.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl rounded-2xl bg-[#0d1c2d] border border-[#1c2b3c] shadow-2xl p-6 space-y-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-[#1c2b3c] pb-4">
          <div>
            <h2 className="text-lg font-serif font-bold text-[#d4e4fa]">
              Manage About Section (Database CMS)
            </h2>
            <p className="text-xs font-mono text-[#c6c6cd]">
              Update Career, Academics, Awards, Research Expertise & Affiliations
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-[#1c2b3c] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="flex flex-wrap gap-1 rounded-xl bg-[#122131] p-1 border border-[#1c2b3c]">
          <button
            type="button"
            onClick={() => setActiveTab('career')}
            className={`flex-1 min-w-[120px] py-2 px-2 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'career'
                ? 'bg-[#ffc640] text-[#051424] shadow'
                : 'text-[#c6c6cd] hover:text-white'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5" />
            <span>Career ({career.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('academic')}
            className={`flex-1 min-w-[120px] py-2 px-2 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'academic'
                ? 'bg-[#ffc640] text-[#051424] shadow'
                : 'text-[#c6c6cd] hover:text-white'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>Academic ({academic.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('awards')}
            className={`flex-1 min-w-[120px] py-2 px-2 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'awards'
                ? 'bg-[#ffc640] text-[#051424] shadow'
                : 'text-[#c6c6cd] hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Awards ({awards.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('expertise')}
            className={`flex-1 min-w-[120px] py-2 px-2 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'expertise'
                ? 'bg-[#2fd9f4] text-[#051424] shadow'
                : 'text-[#c6c6cd] hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>Expertise ({expertise.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('affiliations')}
            className={`flex-1 min-w-[120px] py-2 px-2 rounded-lg font-mono text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'affiliations'
                ? 'bg-[#2fd9f4] text-[#051424] shadow'
                : 'text-[#c6c6cd] hover:text-white'
            }`}
          >
            <Building className="w-3.5 h-3.5" />
            <span>Affiliations ({affiliations.length})</span>
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-950/50 border border-red-500/50 text-red-200 text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {success && (
          <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/50 text-emerald-300 text-xs font-mono flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>All About sections saved and synced to SQLite & Cloud!</span>
          </div>
        )}

        {/* Tab 1: Career Milestones */}
        {activeTab === 'career' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#122131] border border-[#1c2b3c] space-y-3 font-mono text-xs">
              <div className="text-xs font-bold text-[#ffc640] uppercase">+ Add New Career Milestone</div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Period (e.g. 2025 — PRESENT)"
                  value={newCareer.period}
                  onChange={(e) => setNewCareer({ ...newCareer, period: e.target.value })}
                  className="px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
                <input
                  type="text"
                  placeholder="Job Title (e.g. Senior Scientist)"
                  value={newCareer.title}
                  onChange={(e) => setNewCareer({ ...newCareer, title: e.target.value })}
                  className="px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Institution (e.g. CSIR-IMMT)"
                value={newCareer.institution}
                onChange={(e) => setNewCareer({ ...newCareer, institution: e.target.value })}
                className="w-full px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <textarea
                rows={2}
                placeholder="Description & Responsibilities"
                value={newCareer.description}
                onChange={(e) => setNewCareer({ ...newCareer, description: e.target.value })}
                className="w-full px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <button
                type="button"
                onClick={handleAddCareer}
                className="px-4 py-2 rounded bg-[#2fd9f4] hover:bg-[#20b8cf] text-[#051424] font-bold text-xs font-mono flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Milestone</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {career.map((item, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[#122131] border border-[#1c2b3c] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#d4e4fa] font-serif">{item.title} — {item.institution}</div>
                    <div className="text-[11px] font-mono text-[#2fd9f4]">{item.period}</div>
                    <div className="text-xs text-[#c6c6cd] mt-0.5 line-clamp-1">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCareer(idx)}
                    className="p-1.5 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Academic Degrees */}
        {activeTab === 'academic' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#122131] border border-[#1c2b3c] space-y-3 font-mono text-xs">
              <div className="text-xs font-bold text-[#ffc640] uppercase">+ Add New Academic Degree</div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Period (e.g. 2016 — 2021)"
                  value={newDegree.period}
                  onChange={(e) => setNewDegree({ ...newDegree, period: e.target.value })}
                  className="px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
                <input
                  type="text"
                  placeholder="Degree (e.g. Ph.D. in Metallurgy)"
                  value={newDegree.degree}
                  onChange={(e) => setNewDegree({ ...newDegree, degree: e.target.value })}
                  className="px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
              </div>
              <input
                type="text"
                placeholder="Institution (e.g. IIT Kharagpur)"
                value={newDegree.institution}
                onChange={(e) => setNewDegree({ ...newDegree, institution: e.target.value })}
                className="w-full px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <textarea
                rows={2}
                placeholder="Field & Research Description"
                value={newDegree.description}
                onChange={(e) => setNewDegree({ ...newDegree, description: e.target.value })}
                className="w-full px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <button
                type="button"
                onClick={handleAddDegree}
                className="px-4 py-2 rounded bg-[#2fd9f4] hover:bg-[#20b8cf] text-[#051424] font-bold text-xs font-mono flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Degree</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {academic.map((item, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[#122131] border border-[#1c2b3c] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#d4e4fa] font-serif">{item.degree} — {item.institution}</div>
                    <div className="text-[11px] font-mono text-[#2fd9f4]">{item.period}</div>
                    <div className="text-xs text-[#c6c6cd] mt-0.5 line-clamp-1">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteDegree(idx)}
                    className="p-1.5 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Awards */}
        {activeTab === 'awards' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#122131] border border-[#1c2b3c] space-y-3 font-mono text-xs">
              <div className="text-xs font-bold text-[#ffc640] uppercase">+ Add New Award / Honor</div>
              <div className="grid grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Year (e.g. 2023)"
                  value={newAward.year}
                  onChange={(e) => setNewAward({ ...newAward, year: e.target.value })}
                  className="px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
                <input
                  type="text"
                  placeholder="Award Title"
                  value={newAward.title}
                  onChange={(e) => setNewAward({ ...newAward, title: e.target.value })}
                  className="col-span-2 px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Description / Awarding Organization"
                value={newAward.description}
                onChange={(e) => setNewAward({ ...newAward, description: e.target.value })}
                className="w-full px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <button
                type="button"
                onClick={handleAddAward}
                className="px-4 py-2 rounded bg-[#2fd9f4] hover:bg-[#20b8cf] text-[#051424] font-bold text-xs font-mono flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Award</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {awards.map((item, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[#122131] border border-[#1c2b3c] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#d4e4fa] font-serif">{item.title} ({item.year})</div>
                    <div className="text-xs text-[#c6c6cd] mt-0.5 line-clamp-1">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAward(idx)}
                    className="p-1.5 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Research Expertise */}
        {activeTab === 'expertise' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#122131] border border-[#1c2b3c] space-y-3 font-mono text-xs">
              <div className="text-xs font-bold text-[#2fd9f4] uppercase">+ Add Research Expertise Domain</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder="Domain Title (e.g. Laser Processing)"
                  value={newExpertise.title}
                  onChange={(e) => setNewExpertise({ ...newExpertise, title: e.target.value })}
                  className="sm:col-span-2 px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
                <select
                  value={newExpertise.icon}
                  onChange={(e) => setNewExpertise({ ...newExpertise, icon: e.target.value })}
                  className="px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#ffc640] outline-none"
                >
                  <option value="flame">Icon: Flame / Thermal</option>
                  <option value="microscope">Icon: Microscope / SEM</option>
                  <option value="cpu">Icon: Laser / Process</option>
                  <option value="search">Icon: Analysis</option>
                  <option value="layers">Icon: Coatings / Layers</option>
                </select>
              </div>
              <textarea
                rows={2}
                placeholder="Technical description of expertise..."
                value={newExpertise.description}
                onChange={(e) => setNewExpertise({ ...newExpertise, description: e.target.value })}
                className="w-full px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
              />
              <button
                type="button"
                onClick={handleAddExpertise}
                className="px-4 py-2 rounded bg-[#2fd9f4] hover:bg-[#20b8cf] text-[#051424] font-bold text-xs font-mono flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Expertise</span>
              </button>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {expertise.map((item, idx) => (
                <div key={item.id || idx} className="p-3 rounded-lg bg-[#122131] border border-[#1c2b3c] flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-[#d4e4fa] font-serif">
                      {item.title} <span className="text-[10px] font-mono text-[#2fd9f4]">[{item.icon}]</span>
                    </div>
                    <div className="text-xs text-[#c6c6cd] mt-0.5 line-clamp-1">{item.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteExpertise(idx)}
                    className="p-1.5 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 5: Affiliations */}
        {activeTab === 'affiliations' && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-[#122131] border border-[#1c2b3c] space-y-3 font-mono text-xs">
              <div className="text-xs font-bold text-[#2fd9f4] uppercase">+ Add Institutional Affiliation / Credential</div>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="e.g. Indian Institute of Metals (IIM) Life Member"
                  value={newAffiliation}
                  onChange={(e) => setNewAffiliation(e.target.value)}
                  className="flex-1 px-3 py-2 rounded bg-[#051424] border border-[#1c2b3c] text-[#d4e4fa] outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddAffiliation}
                  className="px-4 py-2 rounded bg-[#2fd9f4] hover:bg-[#20b8cf] text-[#051424] font-bold text-xs font-mono flex items-center gap-1.5 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {affiliations.map((aff, idx) => (
                <div key={idx} className="p-3 rounded-lg bg-[#122131] border border-[#1c2b3c] flex items-center justify-between gap-3">
                  <div className="text-xs font-mono text-[#d4e4fa]">{aff}</div>
                  <button
                    type="button"
                    onClick={() => handleDeleteAffiliation(idx)}
                    className="p-1.5 rounded text-red-400 hover:bg-red-950/40 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#1c2b3c]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-slate-400 hover:text-white font-mono text-xs"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSaving}
            className="px-6 py-2.5 rounded-lg bg-[#ffc640] hover:bg-[#e3aa00] text-[#051424] font-bold font-mono text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg transition-colors"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'SAVING ALL SECTIONS...' : 'SAVE & SYNC ALL SECTIONS'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
