import React, { useEffect, useId, useRef, type ComponentType, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import * as FocusTrapReact from 'focus-trap-react';
import { CloseIcon } from './Icons';

interface FocusTrapProps {
  focusTrapOptions?: {
    escapeDeactivates?: () => boolean;
    allowOutsideClick?: boolean;
    fallbackFocus?: () => HTMLElement;
    tabbableOptions?: { displayCheck: 'full' | 'none' };
  };
  children?: ReactNode;
}

// focus-trap-react ships CommonJS; depending on the bundler the component is
// either the module itself or its default export.
const FocusTrap: ComponentType<FocusTrapProps> =
  (FocusTrapReact as { default?: ComponentType<FocusTrapProps> }).default ||
  (FocusTrapReact as unknown as ComponentType<FocusTrapProps>);

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  /** Widest the dialog may grow, as a Tailwind max-w class. */
  width?: string;
}

/**
 * The one dialog shell. It renders into <body> so that a transformed or
 * clipped ancestor (the sticky header, for one) cannot trap it.
 */
const Modal: React.FC<ModalProps> = ({ title, onClose, children, footer, width = 'max-w-lg' }) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return createPortal(
    <FocusTrap
      focusTrapOptions={{
        // Closing belongs to the parent, which unmounts the trap; the trap
        // itself never deactivates on Escape.
        escapeDeactivates: () => {
          onClose();
          return false;
        },
        allowOutsideClick: true,
        fallbackFocus: () => dialogRef.current ?? document.body,
        tabbableOptions: { displayCheck: import.meta.env.MODE === 'test' ? 'none' : 'full' },
      }}
    >
      <div className="house fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
        <div className="absolute inset-0 bg-black/70" onClick={onClose} aria-hidden="true" />
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          className={`enter relative flex max-h-[calc(100dvh-2rem)] w-full flex-col border border-rule-strong outline-none ${width}`}
          style={{ background: 'var(--panel-solid)' }}
        >
          <div className="flex items-center justify-between gap-4 border-b border-rule py-3 pl-6 pr-3">
            <h2 id={titleId} className="text-2xl">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="icon-btn" aria-label="Close" title="Close">
              <CloseIcon />
            </button>
          </div>
          <div className="overflow-y-auto px-6 py-5">{children}</div>
          {footer && <div className="border-t border-rule px-6 py-4">{footer}</div>}
        </div>
      </div>
    </FocusTrap>,
    document.body
  );
};

export default Modal;
