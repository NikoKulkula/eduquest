import React, { useState } from 'react';
import { AlertTriangle, ChevronDown, ChevronRight } from 'lucide-react';
import { useT } from '../../i18n';
import { translateServerMessage } from '../../i18n/apiErrors';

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
  const { t } = useT();

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
      <div className="lg:col-span-2 space-y-3">
        {imageUrl ? (
          <a href={imageUrl} target="_blank" rel="noreferrer" title={t('budget.review.openFull')}>
            <img src={imageUrl} alt={t('budget.review.photoAlt')}
              className="w-full max-h-[70vh] object-contain rounded-xl border border-gray-200 dark:border-gray-700 bg-white" />
          </a>
        ) : (
          <div className="h-40 flex items-center justify-center rounded-xl border border-dashed border-gray-300 dark:border-gray-700 text-sm text-gray-500">
            {t('budget.review.loadingPhoto')}
          </div>
        )}

        {ocrText !== undefined && (
          <div className="text-sm">
            <button type="button" onClick={() => setShowText(!showText)} aria-expanded={showText}
              className="flex items-center gap-1 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200">
              {showText ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              {t('budget.review.ocrText')}
            </button>
            {showText && (
              <pre className="card-muted mt-2 !p-3 max-h-60 overflow-auto font-mono text-xs whitespace-pre-wrap">
                {ocrText || t('budget.review.noText')}
              </pre>
            )}
          </div>
        )}
      </div>

      <div className="lg:col-span-3">
        {warning && (
          <p className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" /> {translateServerMessage(warning)}
          </p>
        )}
        {children}
      </div>
    </div>
  );
};

export default ReceiptReview;
