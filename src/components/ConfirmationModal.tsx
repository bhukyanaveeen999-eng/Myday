import React, { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle } from 'lucide-react';
import { AnimatedModal, SPRING_SNAPPY } from './MotionPrimitives';

interface ConfirmationModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  isDangerous?: boolean;
  isLoading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  isOpen,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  isDangerous = true,
  isLoading = false,
  onConfirm,
  onCancel,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusable = () =>
      dialog?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      ) ?? [];
    const timer = window.setTimeout(() => focusable()[0]?.focus(), 40);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLoading) {
        event.preventDefault();
        onCancel();
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (!items.length) return;
      if (event.shiftKey && document.activeElement === items[0]) {
        event.preventDefault();
        items[items.length - 1].focus();
      } else if (!event.shiftKey && document.activeElement === items[items.length - 1]) {
        event.preventDefault();
        items[0].focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', onKeyDown);
      previousFocus?.focus();
    };
  }, [isOpen, isLoading, onCancel]);

  return (
    <AnimatedModal
      isOpen={isOpen}
      onClose={onCancel}
      disabled={isLoading}
      maxWidth={420}
      role="alertdialog"
      ariaLabelledBy="confirmation-title"
      ariaDescribedBy="confirmation-message"
    >
      <div ref={dialogRef} className="grid gap-4">
        <div className="flex items-start gap-3">
          {isDangerous && (
            <motion.div
              className="p-2 bg-red-50 text-red-600 rounded-lg shrink-0 border border-red-100"
              initial={{ scale: 0.7, rotate: -12 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={SPRING_SNAPPY}
            >
              <AlertTriangle className="w-5 h-5" />
            </motion.div>
          )}
          <div className="flex-1">
            <h3 id="confirmation-title" className="text-base font-semibold text-gray-900 m-0">
              {title}
            </h3>
            <p id="confirmation-message" className="mt-1.5 text-sm text-gray-600 mb-0">
              {message}
            </p>
          </div>
        </div>

        <div className="editor-actions">
          <motion.button
            type="button"
            disabled={isLoading}
            onClick={onCancel}
            className="button-secondary"
            whileTap={{ scale: 0.96 }}
          >
            {cancelLabel}
          </motion.button>
          <motion.button
            type="button"
            disabled={isLoading}
            onClick={onConfirm}
            whileTap={{ scale: 0.96 }}
            className={
              isDangerous
                ? 'inline-flex min-h-[38px] items-center justify-center px-3.5 rounded-lg text-[13px] font-semibold text-white bg-red-600 hover:bg-red-700 border border-red-600 disabled:opacity-50'
                : 'button-primary'
            }
          >
            {isLoading ? 'Please wait…' : confirmLabel}
          </motion.button>
        </div>
      </div>
    </AnimatedModal>
  );
};
