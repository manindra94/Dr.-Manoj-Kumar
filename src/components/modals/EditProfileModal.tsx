import React, { useState, useEffect, useRef } from 'react';
import { X, Save, UserCheck, Upload, Camera, AlertCircle } from 'lucide-react';
import { localDB } from '../../lib/db';
import { validateImageFile } from '../../lib/url';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({ isOpen, onClose }) => {
  const initialProfile = localDB.getState().profile;

  const [name, setName] = useState(initialProfile.name);
  const [title, setTitle] = useState(initialProfile.title);
  const [department, setDepartment] = useState(initialProfile.department);
  const [institution, setInstitution] = useState(initialProfile.institution);
  const [appointmentPeriod, setAppointmentPeriod] = useState(initialProfile.appointmentPeriod);
  const [bioHeadline, setBioHeadline] = useState(initialProfile.bioHeadline);
  const [bioDescription, setBioDescription] = useState(initialProfile.bioDescription);
  const [heroTagline, setHeroTagline] = useState(initialProfile.heroTagline);
  const [heroDescription, setHeroDescription] = useState(initialProfile.heroDescription);
  const [avatarUrl, setAvatarUrl] = useState(initialProfile.avatarUrl);
  const [specializations, setSpecializations] = useState(
    Array.isArray(initialProfile.specializations) ? initialProfile.specializations.join(', ') : ''
  );
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Stats
  const [yearsExperience, setYearsExperience] = useState(initialProfile.stats.yearsExperience);
  const [affiliation, setAffiliation] = useState(initialProfile.stats.affiliation);
  const [patentsFiled, setPatentsFiled] = useState(initialProfile.stats.patentsFiled);
  const [citations, setCitations] = useState(initialProfile.stats.citations);

  // Contact Details
  const [address, setAddress] = useState(initialProfile.contact?.address || '');
  const [emailPrimary, setEmailPrimary] = useState(initialProfile.contact?.emailPrimary || '');
  const [emailSecondary, setEmailSecondary] = useState(initialProfile.contact?.emailSecondary || '');
  const [phone, setPhone] = useState(initialProfile.contact?.phone || '');
  const [phoneExt, setPhoneExt] = useState(initialProfile.contact?.phoneExt || '');
  const [labHours, setLabHours] = useState(initialProfile.contact?.labHours || '');
  const [instituteSubtitle, setInstituteSubtitle] = useState(initialProfile.contact?.instituteSubtitle || '');
  const [instituteDescription, setInstituteDescription] = useState(initialProfile.contact?.instituteDescription || '');

  // Scholar Links
  const [orcid, setOrcid] = useState(initialProfile.links?.orcid || '');
  const [googleScholar, setGoogleScholar] = useState(initialProfile.links?.googleScholar || '');
  const [researchGate, setResearchGate] = useState(initialProfile.links?.researchGate || '');
  const [csirProfile, setCsirProfile] = useState(initialProfile.links?.csirProfile || '');
  const [linkedIn, setLinkedIn] = useState(initialProfile.links?.linkedIn || '');

  useEffect(() => {
    if (isOpen) {
      const p = localDB.getState().profile;
      setName(p.name);
      setTitle(p.title);
      setDepartment(p.department);
      setInstitution(p.institution);
      setAppointmentPeriod(p.appointmentPeriod);
      setBioHeadline(p.bioHeadline);
      setBioDescription(p.bioDescription);
      setHeroTagline(p.heroTagline);
      setHeroDescription(p.heroDescription);
      setAvatarUrl(p.avatarUrl);
      setSpecializations(Array.isArray(p.specializations) ? p.specializations.join(', ') : '');
      setYearsExperience(p.stats.yearsExperience);
      setAffiliation(p.stats.affiliation);
      setPatentsFiled(p.stats.patentsFiled);
      setCitations(p.stats.citations);
      setAddress(p.contact?.address || '');
      setEmailPrimary(p.contact?.emailPrimary || '');
      setEmailSecondary(p.contact?.emailSecondary || '');
      setPhone(p.contact?.phone || '');
      setPhoneExt(p.contact?.phoneExt || '');
      setLabHours(p.contact?.labHours || '');
      setInstituteSubtitle(p.contact?.instituteSubtitle || '');
      setInstituteDescription(p.contact?.instituteDescription || '');
      setOrcid(p.links?.orcid || '');
      setGoogleScholar(p.links?.googleScholar || '');
      setResearchGate(p.links?.researchGate || '');
      setCsirProfile(p.links?.csirProfile || '');
      setLinkedIn(p.links?.linkedIn || '');
      setUploadError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFileUpload = (file: File) => {
    setUploadError(null);
    const errMsg = validateImageFile(file);
    if (errMsg) {
      setUploadError(errMsg);
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = typeof e.target?.result === 'string' ? e.target.result : '';
      if (result) {
        setAvatarUrl(result);
      }
    };
    reader.onerror = () => {
      setUploadError('Failed to read image file. Please try again.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileUpload(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setUploadError(null);
    try {
      const currentProfile = localDB.getState().profile;
      await localDB.updateProfile({
        name,
        title,
        department,
        institution,
        appointmentPeriod,
        bioHeadline,
        bioDescription,
        heroTagline,
        heroDescription,
        avatarUrl,
        specializations: specializations.split(',').map((s) => s.trim()).filter(Boolean),
        stats: {
          ...currentProfile.stats,
          yearsExperience,
          affiliation,
          patentsFiled,
          citations
        },
        links: {
          orcid,
          googleScholar,
          researchGate,
          csirProfile,
          linkedIn
        },
        contact: {
          address,
          emailPrimary,
          emailSecondary,
          phone,
          phoneExt,
          labHours,
          instituteSubtitle,
          instituteDescription
        }
      });
      onClose();
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#051424]/90 backdrop-blur-md p-4 flex items-center justify-center animate-in fade-in overflow-y-auto">
      <div className="max-w-3xl w-full bg-[#122131] border border-[#273647] rounded-2xl p-6 space-y-5 relative shadow-2xl my-8 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg bg-[#051424] text-slate-300 hover:text-white border border-[#273647]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#1c2b3c] text-[#ffc640] font-mono text-xs font-bold uppercase">
            <UserCheck className="w-3.5 h-3.5" />
            DYNAMIC PROFILE &amp; CONTACT EDITOR
          </div>
          <h2 className="text-2xl font-bold font-serif text-[#d4e4fa]">Edit Researcher Profile &amp; Contact Details</h2>
          <p className="text-xs text-[#c6c6cd]">
            Update credentials, bio, headline taglines, laboratory contact info, and scholar URLs in SQLite &amp; Cloud.
          </p>
        </div>

        {uploadError && (
          <div className="p-3 rounded-lg bg-red-950/60 border border-red-500/50 text-red-200 text-xs font-mono flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{uploadError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 font-mono text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#c6c6cd] block mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#d4e4fa] focus:border-[#ffc640] outline-none"
              />
            </div>

            <div>
              <label className="text-[#c6c6cd] block mb-1">Title / Role</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#ffc640] focus:border-[#ffc640] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#c6c6cd] block mb-1">Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#d4e4fa] focus:border-[#ffc640] outline-none"
              />
            </div>

            <div>
              <label className="text-[#c6c6cd] block mb-1">Institution</label>
              <input
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#2fd9f4] focus:border-[#ffc640] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-[#c6c6cd] block mb-1">Appointment Period</label>
              <input
                type="text"
                value={appointmentPeriod}
                onChange={(e) => setAppointmentPeriod(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#d4e4fa] focus:border-[#ffc640] outline-none"
              />
            </div>

            <div>
              <label className="text-[#c6c6cd] block mb-1">Avatar Image (Upload or URL)</label>
              <input
                type="text"
                required
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                placeholder="Paste image URL or upload below..."
                className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#2fd9f4] focus:border-[#ffc640] outline-none text-[11px]"
              />
            </div>
          </div>

          {/* Profile Photo Uploader & Live Preview */}
          <div className="p-3.5 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[#ffc640] font-bold text-[11px] uppercase flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5" />
                Profile Photo Upload &amp; Preview
              </span>
              <span className="text-[10px] text-[#c6c6cd]">Supports PNG, JPG, WebP</span>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-16 h-20 rounded-lg overflow-hidden border-2 border-[#ffc640] bg-[#122131] shrink-0 relative shadow-md">
                <img
                  src={avatarUrl}
                  alt="Avatar Preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>

              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex-1 p-3 rounded-lg border-2 border-dashed transition-all flex flex-col sm:flex-row items-center justify-between gap-2 ${
                  isDragging
                    ? 'border-[#ffc640] bg-[#1a2f44]'
                    : 'border-[#273647] hover:border-[#ffc640]/50 bg-[#122131]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileInputChange}
                />
                <div className="text-center sm:text-left">
                  <div className="text-xs font-bold text-[#d4e4fa]">Choose local photo or drag here</div>
                  <div className="text-[10px] text-[#c6c6cd]">Will be encoded and saved to database</div>
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-md bg-[#1c2b3c] hover:bg-[#273647] text-[#2fd9f4] border border-[#273647] text-xs font-bold flex items-center gap-1.5 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5 text-[#ffc640]" />
                  <span>Browse Device</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="text-[#c6c6cd] block mb-1">Hero Tagline</label>
            <input
              type="text"
              value={heroTagline}
              onChange={(e) => setHeroTagline(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#ffc640] font-bold focus:border-[#ffc640] outline-none"
            />
          </div>

          <div>
            <label className="text-[#c6c6cd] block mb-1">Hero Description</label>
            <textarea
              rows={2}
              value={heroDescription}
              onChange={(e) => setHeroDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#d4e4fa] focus:border-[#ffc640] outline-none"
            />
          </div>

          <div>
            <label className="text-[#c6c6cd] block mb-1">Bio Description</label>
            <textarea
              rows={3}
              value={bioDescription}
              onChange={(e) => setBioDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#d4e4fa] focus:border-[#ffc640] outline-none"
            />
          </div>

          <div>
            <label className="text-[#c6c6cd] block mb-1">Specializations (comma separated)</label>
            <input
              type="text"
              value={specializations}
              onChange={(e) => setSpecializations(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-[#051424] border border-[#273647] text-[#2fd9f4] focus:border-[#ffc640] outline-none"
            />
          </div>

          {/* Quick Stats Grid */}
          <div className="p-3 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
            <h3 className="text-[#ffc640] font-bold uppercase text-[11px]">Key Metric Stats</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <label className="text-[#c6c6cd] text-[10px]">Years Exp.</label>
                <input
                  type="text"
                  value={yearsExperience}
                  onChange={(e) => setYearsExperience(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
                />
              </div>
              <div>
                <label className="text-[#c6c6cd] text-[10px]">Affiliation</label>
                <input
                  type="text"
                  value={affiliation}
                  onChange={(e) => setAffiliation(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
                />
              </div>
              <div>
                <label className="text-[#c6c6cd] text-[10px]">Patents Filed</label>
                <input
                  type="text"
                  value={patentsFiled}
                  onChange={(e) => setPatentsFiled(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-[#122131] border border-[#273647] text-[#ffc640]"
                />
              </div>
              <div>
                <label className="text-[#c6c6cd] text-[10px]">Citations</label>
                <input
                  type="text"
                  value={citations}
                  onChange={(e) => setCitations(e.target.value)}
                  className="w-full px-2 py-1 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
                />
              </div>
            </div>
          </div>

          {/* Laboratory Contact & Footer Details */}
          <div className="p-3.5 rounded-xl bg-[#051424] border border-[#273647] space-y-3">
            <h3 className="text-[#2fd9f4] font-bold uppercase text-[11px]">Laboratory Contact &amp; Footer Information</h3>
            <div>
              <label className="text-[#c6c6cd] text-[10px] block mb-1">Laboratory Address</label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <label className="text-[#c6c6cd] text-[10px] block mb-1">Primary Email</label>
                <input
                  type="email"
                  value={emailPrimary}
                  onChange={(e) => setEmailPrimary(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
                />
              </div>
              <div>
                <label className="text-[#c6c6cd] text-[10px] block mb-1">Secondary Email</label>
                <input
                  type="email"
                  value={emailSecondary}
                  onChange={(e) => setEmailSecondary(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div>
                <label className="text-[#c6c6cd] text-[10px] block mb-1">Phone</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
                />
              </div>
              <div>
                <label className="text-[#c6c6cd] text-[10px] block mb-1">Extension</label>
                <input
                  type="text"
                  value={phoneExt}
                  onChange={(e) => setPhoneExt(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
                />
              </div>
              <div>
                <label className="text-[#c6c6cd] text-[10px] block mb-1">Lab Hours</label>
                <input
                  type="text"
                  value={labHours}
                  onChange={(e) => setLabHours(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
                />
              </div>
            </div>
            <div>
              <label className="text-[#c6c6cd] text-[10px] block mb-1">Institute Subtitle</label>
              <input
                type="text"
                value={instituteSubtitle}
                onChange={(e) => setInstituteSubtitle(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
              />
            </div>
            <div>
              <label className="text-[#c6c6cd] text-[10px] block mb-1">Institute Footer Description</label>
              <textarea
                rows={2}
                value={instituteDescription}
                onChange={(e) => setInstituteDescription(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#d4e4fa]"
              />
            </div>
          </div>

          {/* Academic & Scholar Profile URLs */}
          <div className="p-3.5 rounded-xl bg-[#051424] border border-[#273647] space-y-2">
            <h3 className="text-[#ffc640] font-bold uppercase text-[11px]">Academic &amp; Scholar Links</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="ORCID URL"
                value={orcid}
                onChange={(e) => setOrcid(e.target.value)}
                className="px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
              />
              <input
                type="text"
                placeholder="Google Scholar URL"
                value={googleScholar}
                onChange={(e) => setGoogleScholar(e.target.value)}
                className="px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
              />
              <input
                type="text"
                placeholder="ResearchGate URL"
                value={researchGate}
                onChange={(e) => setResearchGate(e.target.value)}
                className="px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
              />
              <input
                type="text"
                placeholder="CSIR-IMMT Profile URL"
                value={csirProfile}
                onChange={(e) => setCsirProfile(e.target.value)}
                className="px-2.5 py-1.5 rounded bg-[#122131] border border-[#273647] text-[#2fd9f4]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full py-3 rounded-lg bg-[#ffc640] hover:bg-[#e3aa00] text-[#051424] font-bold text-xs uppercase font-mono tracking-wider transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ? 'Saving Changes...' : 'Save Profile Changes'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
