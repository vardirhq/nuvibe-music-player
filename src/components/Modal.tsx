import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  showCloseButton?: boolean;
  panelClassName?: string;
  contentClassName?: string;
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  showCloseButton = true,
  panelClassName = '',
  contentClassName = '',
}: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      const handleEscape = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      document.addEventListener('keydown', handleEscape);
      document.body.style.overflow = 'hidden';
      
      return () => {
        document.removeEventListener('keydown', handleEscape);
        document.body.style.overflow = '';
      };
    }
  }, [isOpen, onClose]);

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center theme-scrim backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.9, opacity: 0, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className={`theme-modal-surface rounded-xl shadow-2xl max-w-md w-full mx-4 max-h-[90vh] overflow-auto ${panelClassName}`}
            onClick={(e) => e.stopPropagation()}
          >
        {(title || showCloseButton) && (
          <div className="flex items-center justify-between p-6 theme-divider border-b">
            {title && (
              <h2 className="text-xl font-semibold theme-text-primary">{title}</h2>
            )}
            {showCloseButton && (
              <button
                onClick={onClose}
                className="p-2 rounded-lg theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface transition-all duration-200"
              >
                <X size={20} />
              </button>
            )}
          </div>
        )}
        <div className={`p-6 ${contentClassName}`}>
          {children}
          </div>
        </motion.div>
      </motion.div>
      )}
    </AnimatePresence>
  , document.body);
}
