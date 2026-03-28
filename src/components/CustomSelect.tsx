import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Check } from 'lucide-react';
import { createPortal } from 'react-dom';

interface CustomSelectOption {
  value: string;
  label: string;
}

interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  className?: string;
  buttonClassName?: string;
  menuClassName?: string;
  placeholder?: string;
  minimal?: boolean;
}

export default function CustomSelect({
  value,
  onChange,
  options,
  className = '',
  buttonClassName = '',
  menuClassName = '',
  placeholder,
  minimal = false,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ left: 0, top: 0, width: 0 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value) ?? null,
    [options, value]
  );

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const updatePosition = () => {
      if (!triggerRef.current) {
        return;
      }

      const rect = triggerRef.current.getBoundingClientRect();
      setMenuPosition({
        left: rect.left,
        top: rect.bottom + 8,
        width: rect.width,
      });
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        menuRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const menu = typeof document !== 'undefined' ? createPortal(
    <AnimatePresence>
      {isOpen ? (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, y: -6, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.98 }}
          transition={{ duration: 0.14 }}
          className={`fixed z-[70] overflow-hidden rounded-2xl theme-modal-surface p-1.5 shadow-2xl ${menuClassName}`}
          style={{
            left: menuPosition.left,
            top: menuPosition.top,
            width: menuPosition.width,
          }}
        >
          <div className="space-y-1">
            {options.map((option) => {
              const isSelected = option.value === value;
              return (
                <button
                  key={option.value}
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setIsOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                    isSelected
                      ? 'theme-text-primary'
                      : 'theme-text-secondary hover:text-[color:var(--text-primary)] theme-hover-surface'
                  }`}
                  style={isSelected ? {
                    backgroundColor: 'var(--panel-elevated)',
                  } : undefined}
                >
                  <span>{option.label}</span>
                  {isSelected ? <Check size={15} style={{ color: 'var(--accent-color)' }} /> : null}
                </button>
              );
            })}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  ) : null;

  return (
    <div className={className}>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((current) => !current)}
        className={`flex w-full items-center justify-between gap-3 text-left outline-none transition-colors ${
          minimal
            ? 'rounded-none border-0 bg-transparent px-0 py-0'
            : 'rounded-xl theme-input px-4 py-3'
        } ${buttonClassName}`}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className={selectedOption ? 'theme-text-primary' : 'theme-text-tertiary'}>
          {selectedOption?.label ?? placeholder ?? 'Select'}
        </span>
        <ChevronDown
          size={16}
          className={`theme-text-tertiary transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {menu}
    </div>
  );
}
