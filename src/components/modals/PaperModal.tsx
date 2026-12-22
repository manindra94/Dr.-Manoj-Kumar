import React, { useState, useEffect } from 'react';
import { X, ExternalLink, Bookmark } from 'lucide-react';
import { Publication } from '../../types';
import { localDB, StorageState } from '../../lib/db';
import { getSafeExternalUrl } from '../../lib/url';

interface PaperModalProps {
  publication: Publication | null;
  onClose: () => void;
}

export const PaperModal: React.FC<PaperModalProps> = ({ publication, onClose }) => {
  const [dbState, setDbState] = useState<StorageState>(localDB.getState());

  useEffect(() => {
    return localDB.subscribe(setDbState);
  }, []);

  if (!publication) return null;

  const livePub = dbState.publications.find((p) => p.id === publication.id) || publication;

  return (
    <div className="fixed inset-0 z-50 bg-[#051424]/90 backdrop-blur-md p-4 flex items-center justify-center animate-in fade-in">
      <div className="max-w-2xl w-full bg-[#122131] border border-[#273647] rounded-2xl p-6 space-y-5 relative shadow-2xl max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg bg-[#051424] text-slate-300 hover:text-white border border-[#273647]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[#2fd9f4]">
            <span className="px-2 py-0.5 rounded bg-[#1c2b3c] text-[#ffc640] font-bold">
              {livePub.type}
            </span>
            <span>{livePub.journal} ({livePub.year})</span>
            {(livePub.doi || livePub.patentNo || livePub.confProc) && (
              <span className="text-slate-400">• {livePub.doi || livePub.patentNo || livePub.confProc}</span>
            )}
          </div>

          <h2 className="text-2xl font-bold font-serif text-[#d4e4fa]">
            {livePub.title}
          </h2>

          <div className="text-xs font-mono text-[#ffc640]">
            Authors: {livePub.authors}
          </div>
        </div>

        <div className="space-y-2 p-4 rounded-xl bg-[#051424] border border-[#273647]">
          <h3 className="text-xs font-mono text-[#2fd9f4] font-bold uppercase">Abstract</h3>
          <p className="text-xs text-[#c6c6cd] leading-relaxed">
            {livePub.abstract}
          </p>
        </div>

        {livePub.userNotes && (
          <div className="p-3 rounded-xl bg-[#051424] border border-[#2fd9f4]/30 text-xs font-mono text-[#2fd9f4]">
            <div className="text-[10px] text-[#ffc640] font-bold uppercase mb-1">Research Annotation</div>
            <p className="text-slate-300 italic">{livePub.userNotes}</p>
          </div>
        )}

        <div className="flex flex-wrap gap-2 font-mono text-xs">
          {(livePub.tags || []).map((t, idx) => (
            <span key={idx} className="px-2.5 py-1 rounded bg-[#1c2b3c] text-[#2fd9f4] border border-[#273647]">
              {t}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#273647] font-mono text-xs">
          <button
            onClick={() => localDB.toggleOfflinePublication(livePub.id)}
            className={`px-4 py-2 rounded border flex items-center gap-1.5 transition-all ${
              livePub.isSavedOffline
                ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300'
                : 'bg-[#051424] border-[#273647] text-[#d4e4fa] hover:border-[#ffc640]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${livePub.isSavedOffline ? 'text-emerald-400 fill-emerald-400' : 'text-[#ffc640]'}`} />
            <span>{livePub.isSavedOffline ? 'Bookmarked in Library' : 'Bookmark to Library'}</span>
          </button>

          {getSafeExternalUrl(livePub.url) && (
            <a
              href={getSafeExternalUrl(livePub.url)}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-2 rounded bg-[#ffc640] text-[#051424] font-bold hover:bg-[#e3aa00] flex items-center gap-1.5"
            >
              <span>Open Publication</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
};
