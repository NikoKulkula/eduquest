import React from 'react';
import type { LucideIcon } from 'lucide-react';

interface PageHeaderProps {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Buttons or other controls shown on the right (below the title on phones) */
  actions?: React.ReactNode;
}

/** Title row shared by every page: icon badge, heading, one-line description, actions. */
const PageHeader: React.FC<PageHeaderProps> = ({ icon: Icon, title, description, actions }) => (
  <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-fade-up">
    <div className="flex items-start gap-4">
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-glow">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-1 max-w-2xl text-sm text-gray-500 dark:text-gray-400 sm:text-base">{description}</p>
        )}
      </div>
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
);

export default PageHeader;
