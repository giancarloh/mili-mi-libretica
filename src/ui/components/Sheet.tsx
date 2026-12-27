import { useEffect, useId, useRef, type ReactNode } from 'react';
import { CloseIcon } from './Icons';

interface SheetProps {
  open: boolean;
  title: string;
  onClose: () => void;
  dismissOnBackdrop?: boolean;
  children: ReactNode;
}

export function Sheet({ open, title, onClose, dismissOnBackdrop = true, children }: SheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const pressedOutsideRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const closingProgrammaticallyRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      if (!dialog.open) {
        if (typeof dialog.showModal === 'function') {
          dialog.showModal();
        } else {
          dialog.setAttribute('open', '');
        }
        const preferred = dialog.querySelector<HTMLElement>('[data-autofocus]');
        preferred?.focus();
      }
    } else if (dialog.open) {
      closingProgrammaticallyRef.current = true;
      if (typeof dialog.close === 'function') {
        dialog.close();
      } else {
        dialog.removeAttribute('open');
      }
      closingProgrammaticallyRef.current = false;
    }
  }, [open]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      if (!closingProgrammaticallyRef.current) {
        onCloseRef.current();
      }
    };
    const handleCancel = (e: Event) => {
      e.preventDefault();
      onCloseRef.current();
    };
    const supportsClosedBy = 'closedBy' in HTMLDialogElement.prototype;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onPointerDown = (e: PointerEvent) => {
      if (dismissOnBackdrop && !supportsClosedBy) pressedOutsideRef.current = isOutside(e);
    };
    const onPointerUp = (e: PointerEvent) => {
      if (dismissOnBackdrop && !supportsClosedBy && pressedOutsideRef.current && isOutside(e)) {
        pressedOutsideRef.current = false;
        onCloseRef.current();
      }
    };
    const onPointerCancel = () => {
      pressedOutsideRef.current = false;
    };

    dialog.addEventListener('close', handleClose);
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    dialog.addEventListener('pointercancel', onPointerCancel);
    return () => {
      dialog.removeEventListener('close', handleClose);
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
      dialog.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [dismissOnBackdrop]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      {...({ closedby: dismissOnBackdrop ? 'any' : 'closerequest' } as Record<string, string>)}
    >
      <div className="sheet-header">
        <h2 id={titleId} className="sheet-title">
          {title}
        </h2>
        <button type="button" className="icon-btn" aria-label="Cerrar" onClick={onClose}>
          <CloseIcon />
        </button>
      </div>
      <div className="sheet-body">{open ? children : null}</div>
    </dialog>
  );
}
