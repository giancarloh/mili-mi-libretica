import { CloseIcon } from './Icons';

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'ok' | 'error';
}

interface ToastProps {
  message: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ message, onDismiss }: ToastProps) {
  if (!message) return null;
  return (
    <div
      className="toast-region"
      role={message.tone === 'error' ? 'alert' : 'status'}
      aria-live={message.tone === 'error' ? 'assertive' : 'polite'}
    >
      <div className={`toast ${message.tone === 'error' ? 'toast-error' : 'toast-ok'}`}>
        <span>{message.text}</span>
        <button type="button" className="icon-btn" aria-label="Cerrar aviso" onClick={onDismiss}>
          <CloseIcon size={16} />
        </button>
      </div>
    </div>
  );
}
