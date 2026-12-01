import React from 'react';
import { Check } from 'lucide-react';
import { useAIStore } from '../store';
import { Proposal } from '../types';
import { useT } from '../../../i18n';

// Buttons under a suggested calendar entry. Nothing is saved without a press.
export const ProposalActions: React.FC<{ index: number; proposal: Proposal }> = ({ index, proposal }) => {
  const { confirmProposal, cancelProposal } = useAIStore();
  const { t } = useT();

  const action = proposal.action ?? 'add';
  if (proposal.status === 'saved') {
    return (
      <p className="mt-2 flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
        <Check className="h-4 w-4" aria-hidden="true" />
        {t(action === 'move' ? 'assistant.moved' : action === 'delete' ? 'assistant.deleted' : 'assistant.added')}
      </p>
    );
  }
  if (proposal.status === 'cancelled') {
    return <p className="mt-2 text-gray-500 dark:text-gray-400">{t(action === 'add' ? 'assistant.notAdded' : 'assistant.notChanged')}</p>;
  }

  return (
    <div className="mt-3">
      {proposal.status === 'failed' && (
        <p className="mb-2 text-red-600 dark:text-red-400">{t('assistant.saveFailed')}</p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={action === 'delete' ? 'btn btn-danger' : 'btn btn-primary'}
          disabled={proposal.status === 'saving'}
          onClick={() => confirmProposal(index)}
        >
          {t(action === 'move' ? 'assistant.confirmMove' : action === 'delete' ? 'assistant.confirmDelete' : 'assistant.addToCalendar')}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={proposal.status === 'saving'}
          onClick={() => cancelProposal(index)}
        >
          {t('common.cancel')}
        </button>
      </div>
    </div>
  );
};
