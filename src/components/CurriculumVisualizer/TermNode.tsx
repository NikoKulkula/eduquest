import React from 'react';

interface TermNodeProps {
  data: {
    label: string;
    credits: number;
    count: number;
  };
}

/** Column header in the completed-courses view: semester name and its totals. */
const TermNode: React.FC<TermNodeProps> = ({ data }) => (
  <div className="w-[220px] rounded-xl bg-indigo-600 px-4 py-2.5 text-white shadow-soft dark:bg-indigo-500">
    <p className="font-display text-sm font-semibold">{data.label}</p>
    <p className="text-xs text-indigo-100">
      {data.count} {data.count === 1 ? 'course' : 'courses'} · {data.credits} ECTS
    </p>
  </div>
);

export default TermNode;
