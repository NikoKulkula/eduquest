import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';

interface ReceiptReviewProps {
  imageUrl: string | null;
  ocrText?: string;
  warning?: string | null;
  children: React.ReactNode; // the receipt form
}

/**
 * Photo next to the form so the user can check every line against the
 * original receipt. The raw OCR text is there too, for when recognition missed something.
 */
const ReceiptReview: React.FC<ReceiptReviewProps> = ({ imageUrl, ocrText, warning, children }) => {
  const [showText, setShowText] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-2 space-y-3">
        {imageUrl ? (
          <a href={imageUrl} target="_blank" rel="noreferrer" title="Open full size">
            <img src={imageUrl} alt="Receipt photo"
              className="w-full max-h-[70vh] object-contain rounded-md border border-gray-200 dark:border-gray-700 bg-white" />
          </a>
        ) : (
          <div className="h-40 flex items-center justify-center rounded-md border border-dashed text-sm text-gray-500">
            Loading photo...
          </div>
        )}

        {ocrText !== undefined && (
          <div className="text-sm">
            <button type="button" onClick={() => setShowText(!showText)} aria-expanded={showText}
              className="flex items-center gap-1 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200">
              {showText ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              Recognised text
            </button>
            {showText && (
              <pre className="mt-2 p-2 max-h-60 overflow-auto rounded bg-gray-50 dark:bg-gray-900 text-xs whitespace-pre-wrap">
                {ocrText || '(no text found)'}
              </pre>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-3">
        {warning && (
          <p className="mb-4 flex items-start gap-2 p-3 rounded-md text-sm bg-amber-50 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {warning}
          </p>
        )}
        {children}
      </div>
    </div>
  );
};

export default ReceiptReview;
