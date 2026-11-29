import React from 'react';
import { Check } from 'lucide-react';
import { useAIStore } from '../store';
import { Proposal } from '../types';

// Buttons under a suggested calendar entry. Nothing is saved without a press.
export const ProposalActions: React.FC<{ index: number; proposal: Proposal }> = ({ index, proposal }) => {
  const { confirmProposal, cancelProposal } = useAIStore();

  if (proposal.status === 'saved') {
    return (
      <p className="mt-2 flex items-center gap-1.5 font-medium text-emerald-700 dark:text-emerald-400">
        <Check className="h-4 w-4" aria-hidden="true" /> Added to your calendar
      </p>
    );
  }
  if (proposal.status === 'cancelled') {
    return <p className="mt-2 text-gray-500 dark:text-gray-400">Not added</p>;
  }

  return (
    <div className="mt-3">
      {proposal.status === 'failed' && (
        <p className="mb-2 text-red-600 dark:text-red-400">Could not save the entry. Try again.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="btn btn-primary"
          disabled={proposal.status === 'saving'}
          onClick={() => confirmProposal(index)}
        >
          Add to calendar
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={proposal.status === 'saving'}
          onClick={() => cancelProposal(index)}
        >
          Cancel
        </button>
      </div>
    </div>
  );
};
