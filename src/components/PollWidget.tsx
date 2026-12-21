import React, { useState } from 'react';
import { BarChart3, CheckCircle2, Vote, Users } from 'lucide-react';
import {
  type AnnouncementPoll,
  type AnnouncementPollOption,
  type AnnouncementPollVote,
  type Employee,
  supabase,
} from '@/lib/supabase';
import { useI18n } from '@/lib/i18n';

interface PollWidgetProps {
  poll: AnnouncementPoll;
  currentEmployee: Employee | null;
  onVoteChanged?: () => void;
}

export function PollWidget({ poll, currentEmployee, onVoteChanged }: PollWidgetProps) {
  const { t } = useI18n();
  const [submittingVote, setSubmittingVote] = useState(false);

  const options: AnnouncementPollOption[] = poll.options || [];
  const votes: AnnouncementPollVote[] = poll.votes || [];

  const totalVotes = votes.length;

  // Group votes by option_id
  const votesByOption: Record<string, number> = {};
  options.forEach((opt) => {
    votesByOption[opt.id] = 0;
  });
  votes.forEach((v) => {
    votesByOption[v.option_id] = (votesByOption[v.option_id] || 0) + 1;
  });

  // User's current votes
  const userVotedOptionIds = votes
    .filter((v) => v.employee_id === currentEmployee?.id)
    .map((v) => v.option_id);

  const hasVoted = userVotedOptionIds.length > 0;

  const handleVote = async (optionId: string) => {
    if (!currentEmployee || submittingVote) return;
    setSubmittingVote(true);

    try {
      if (poll.multiple_choice) {
        // Toggle vote for multiple choice
        if (userVotedOptionIds.includes(optionId)) {
          // Remove vote
          await supabase
            .from('announcement_poll_votes')
            .delete()
            .eq('poll_id', poll.id)
            .eq('employee_id', currentEmployee.id)
            .eq('option_id', optionId);
        } else {
          // Add vote
          await supabase.from('announcement_poll_votes').insert({
            poll_id: poll.id,
            option_id: optionId,
            employee_id: currentEmployee.id,
          });
        }
      } else {
        // Single choice
        if (userVotedOptionIds.includes(optionId)) {
          // Remove vote if clicked again
          await supabase
            .from('announcement_poll_votes')
            .delete()
            .eq('poll_id', poll.id)
            .eq('employee_id', currentEmployee.id);
        } else {
          // Delete existing vote first, then insert new
          await supabase
            .from('announcement_poll_votes')
            .delete()
            .eq('poll_id', poll.id)
            .eq('employee_id', currentEmployee.id);

          await supabase.from('announcement_poll_votes').insert({
            poll_id: poll.id,
            option_id: optionId,
            employee_id: currentEmployee.id,
          });
        }
      }

      if (onVoteChanged) {
        onVoteChanged();
      }
    } catch (err) {
      console.error('Erro ao registrar voto na enquete:', err);
    } finally {
      setSubmittingVote(false);
    }
  };

  return (
    <div className="bg-[#070d1e] rounded-2xl border border-[#1e2d54] p-4 my-3 shadow-lg space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-[#172545]">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/30">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-400">
              {poll.multiple_choice ? t('announcements.poll.multipleAllowed') : t('announcements.poll.singleChoice')}
            </span>
            <h4 className="text-sm font-bold text-white leading-tight">{poll.question}</h4>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Users className="w-3.5 h-3.5 text-slate-500" />
          <span>
            {t('announcements.poll.totalVotes', { count: totalVotes })}
          </span>
          {hasVoted && (
            <span className="flex items-center gap-1 text-emerald-400 bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-800/40 text-[10px] font-semibold">
              <CheckCircle2 className="w-3 h-3" />
              {t('announcements.poll.youVoted')}
            </span>
          )}
        </div>
      </div>

      {/* Options List */}
      <div className="space-y-2">
        {options.map((opt) => {
          const optVotes = votesByOption[opt.id] || 0;
          const percentage = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
          const isSelected = userVotedOptionIds.includes(opt.id);

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleVote(opt.id)}
              disabled={submittingVote || !currentEmployee}
              className={`w-full relative overflow-hidden rounded-xl border p-3 text-left transition-all group ${
                isSelected
                  ? 'border-indigo-500/80 bg-indigo-950/30 shadow-md shadow-indigo-950/40 ring-1 ring-indigo-500/40'
                  : 'border-[#1e2d54] bg-[#0b1428]/80 hover:border-indigo-500/40 hover:bg-[#101e3d]'
              }`}
            >
              {/* Progress Bar Background */}
              <div
                className={`absolute left-0 top-0 bottom-0 transition-all duration-500 ${
                  isSelected
                    ? 'bg-gradient-to-r from-indigo-600/30 to-blue-600/30'
                    : 'bg-slate-700/20'
                }`}
                style={{ width: `${percentage}%` }}
              />

              {/* Option Content */}
              <div className="relative z-10 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                      isSelected
                        ? 'border-indigo-400 bg-indigo-600 text-white'
                        : 'border-slate-500 bg-transparent group-hover:border-indigo-400'
                    }`}
                  >
                    {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                  </div>
                  <span className={`font-semibold truncate ${isSelected ? 'text-white' : 'text-slate-200'}`}>
                    {opt.option_text}
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-400 text-[11px]">
                    {t('announcements.poll.totalVotes', { count: optVotes })}
                  </span>
                  <span
                    className={`font-extrabold text-xs px-2 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-indigo-500/30 text-indigo-200 border border-indigo-400/40'
                        : 'bg-[#152449] text-slate-300'
                    }`}
                  >
                    {percentage}%
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1">
        <span>{hasVoted ? t('announcements.poll.clickToVote') : t('announcements.poll.clickToVote')}</span>
        <div className="flex items-center gap-1">
          <Vote className="w-3 h-3 text-indigo-400" />
          <span className="text-indigo-400 font-medium">{t('announcements.poll.badge')}</span>
        </div>
      </div>
    </div>
  );
}
