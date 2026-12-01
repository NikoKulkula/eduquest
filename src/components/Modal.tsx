import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useT } from '../i18n';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'md' | 'xl' | 'wide';
}

const SIZES = { md: 'max-w-md', xl: 'max-w-3xl', wide: 'max-w-6xl' };

const Modal: React.FC<ModalProps> = ({ isOpen, onClose, title, children, size = 'md' }) => {
  const { t } = useT();
  // Close with Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4 backdrop-blur-sm">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`w-full ${SIZES[size]} max-h-[90vh] overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-lift animate-fade-up dark:border-gray-800 dark:bg-gray-900`}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h3 className="font-display text-lg font-semibold text-gray-900 dark:text-gray-50">{title}</h3>
          <button type="button" onClick={onClose} className="btn-icon -mr-2 -mt-1" aria-label={t('common.close')}>
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export default Modal;
