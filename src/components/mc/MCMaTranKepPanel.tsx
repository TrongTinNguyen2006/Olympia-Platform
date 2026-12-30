import React from 'react';
import { MatchDbModel, MatchState } from '../../types.js';
import { RoundLogoRenderer } from '../common/RoundLogoAssets.js';
import { getMCMaTranKepVisibility } from '../../utils/mcDisplay.js';

interface MCMaTranKepPanelProps {
  matchState: MatchState;
  matchQuestions: MatchDbModel | null;
  roundLabel: string;
  roundLogo?: string;
}

export default function MCMaTranKepPanel({
  matchState,
  matchQuestions,
  roundLabel,
  roundLogo,
}: MCMaTranKepPanelProps) {
  const { isActiveOrDone, questions, visibleQuestions } = getMCMaTranKepVisibility(
    matchState,
    matchQuestions
  );

  if (!isActiveOrDone) {
    return (
      <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl flex flex-col items-center justify-center text-center p-6 gap-4">
        {roundLogo && roundLogo !== 'none' && (
          <div className="w-24 h-24 rounded-2xl bg-slate-950 border border-emerald-500/30 p-3 flex items-center justify-center">
            <RoundLogoRenderer logoIdOrUrl={roundLogo} className="w-full h-full object-contain" />
          </div>
        )}
        <h2 className="text-3xl lg:text-5xl font-black uppercase tracking-wider text-teal-200">
          {roundLabel}
        </h2>
        <p className="text-sm text-slate-400">Chờ bắt đầu vòng thi để hiển thị câu hỏi.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col overflow-hidden">
      <div className="shrink-0 flex items-center justify-between pb-2 mb-2 border-b border-slate-800">
        <span className="text-xs font-semibold text-slate-300">Câu hỏi đã mở</span>
        <span className="text-xs font-mono font-bold text-teal-300 tabular-nums">
          {visibleQuestions.length}/{questions.length}
        </span>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto rounded-lg border border-slate-800 bg-slate-950">
        <table className="w-full text-left border-collapse text-xs lg:text-sm">
          <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-slate-400 font-semibold z-10">
            <tr>
              <th className="px-3 py-2 w-12 text-center">#</th>
              <th className="px-3 py-2">Câu hỏi</th>
              <th className="px-3 py-2 text-emerald-400 w-32">Đáp án 1</th>
              <th className="px-3 py-2 text-emerald-400 w-32">Đáp án 2</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {visibleQuestions.length === 0 ? (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500 text-xs">
                  Chưa có câu hỏi nào được mở.
                </td>
              </tr>
            ) : (
              visibleQuestions.map((q, idx) => (
                <tr key={q.id || idx} className="hover:bg-slate-900/60 transition-colors">
                  <td className="px-3 py-2 text-center font-mono font-bold text-teal-300 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2 font-medium text-slate-100 leading-snug">
                    {q.noi_dung}
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-emerald-300">
                    {q.dap_an_1}
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-emerald-300">
                    {q.dap_an_2}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
