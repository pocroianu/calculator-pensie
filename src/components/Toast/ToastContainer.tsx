import Preact from 'preact/compat';
import { useToast } from '../../contexts/ToastContext';
import Toast from './Toast';

const ToastContainer: Preact.FC = () => {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) {
    return null;
  }

  return (
    <div
      className="fixed top-4 right-4 z-[70] flex flex-col gap-2 pointer-events-none max-w-sm w-full sm:w-auto"
      aria-label="Notifications"
      role="region"
      data-testid="toast-container"
    >
      {toasts.map((toast) => (
        <div key={toast.id} className="pointer-events-auto">
          <Toast toast={toast} onDismiss={removeToast} />
        </div>
      ))}
    </div>
  );
};

export default ToastContainer;
