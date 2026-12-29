import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Bell,
  TrendingUp,
  TrendingDown,
  UserPlus,
  UserMinus,
  AlertTriangle,
  Info,
  X,
} from 'lucide-react';
import { ControllerToast, ControllerToastType } from '../../utils/toastQueue.js';

interface NotificationToastStackProps {
  toasts: ControllerToast[];
  onDismiss: (id: string) => void;
  onHover: (id: string) => void;
}

const STYLE_MAP: Record<
  ControllerToastType,
  {
    container: string;
    iconWrap: string;
    title: string;
    bar: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  BUZZ: {
    container: 'bg-slate-950/95 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.3)]',
    iconWrap: 'bg-amber-400 text-slate-950',
    title: 'text-amber-300',
    bar: 'bg-amber-400',
    Icon: Bell,
  },
  SCORE_UP: {
    container: 'bg-slate-950/95 border-emerald-500/70 shadow-emerald-950/50',
    iconWrap: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
    title: 'text-emerald-300',
    bar: 'bg-emerald-400',
    Icon: TrendingUp,
  },
  SCORE_DOWN: {
    container: 'bg-slate-950/95 border-rose-500/70 shadow-rose-950/50',
    iconWrap: 'bg-rose-500/20 text-rose-400 border border-rose-500/40',
    title: 'text-rose-300',
    bar: 'bg-rose-400',
    Icon: TrendingDown,
  },
  CONNECT: {
    container: 'bg-slate-950/95 border-teal-500/70 shadow-teal-950/50',
    iconWrap: 'bg-teal-500/20 text-teal-300 border border-teal-500/40',
    title: 'text-teal-300',
    bar: 'bg-teal-400',
    Icon: UserPlus,
  },
  DISCONNECT: {
    container: 'bg-slate-950/95 border-orange-500/70 shadow-orange-950/50',
    iconWrap: 'bg-orange-500/20 text-orange-300 border border-orange-500/40',
    title: 'text-orange-300',
    bar: 'bg-orange-400',
    Icon: UserMinus,
  },
  ERROR: {
    container: 'bg-slate-950/95 border-red-500/80 shadow-red-950/60',
    iconWrap: 'bg-red-500/20 text-red-400 border border-red-500/40',
    title: 'text-red-300',
    bar: 'bg-red-500',
    Icon: AlertTriangle,
  },
  INFO: {
    container: 'bg-slate-950/95 border-sky-500/70 shadow-sky-950/50',
    iconWrap: 'bg-sky-500/20 text-sky-300 border border-sky-500/40',
    title: 'text-sky-300',
    bar: 'bg-sky-400',
    Icon: Info,
  },
};

interface ToastItemProps {
  toast: ControllerToast;
  onDismiss: (id: string) => void;
  onHover: (id: string) => void;
}

const ToastItem: React.FC<ToastItemProps> = ({
  toast,
  onDismiss,
  onHover,
}) => {
  const style = STYLE_MAP[toast.type];
  const Icon = style.Icon;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, toast.durationMs);
    return () => window.clearTimeout(timer);
  }, [toast.id, toast.durationMs, toast.timerKey, onDismiss]);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 40, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1 }}
      exit={{ opacity: 0, x: 40, scale: 0.94 }}
      transition={{ duration: 0.2 }}
      onMouseEnter={() => onHover(toast.id)}
      className={`pointer-events-auto relative overflow-hidden rounded-xl border backdrop-blur-md shadow-2xl ${style.container}`}
    >
      <div className="px-3.5 py-2.5 flex items-start gap-2.5">
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${style.iconWrap}`}>
          <Icon className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className={`text-[11px] font-black uppercase tracking-wide leading-tight ${style.title}`}>
            {toast.title}
          </div>
          <p className="text-xs font-semibold text-slate-100 leading-snug mt-0.5 break-words">
            {toast.message}
          </p>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          className="text-slate-500 hover:text-white p-0.5 rounded transition-colors cursor-pointer shrink-0"
          aria-label="Đóng thông báo"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Simple shrinking countdown bar (10s default, 3s when hovered) */}
      <div className="h-1 w-full bg-slate-800/80 overflow-hidden">
        <motion.div
          key={`${toast.id}-${toast.timerKey}`}
          initial={{ scaleX: 1 }}
          animate={{ scaleX: 0 }}
          transition={{ duration: toast.durationMs / 1000, ease: 'linear' }}
          style={{ transformOrigin: 'left center' }}
          className={`h-full w-full ${style.bar}`}
        />
      </div>
    </motion.div>
  );
}

export default function NotificationToastStack({
  toasts,
  onDismiss,
  onHover,
}: NotificationToastStackProps) {
  return (
    <div
      className="fixed top-4 right-4 z-[9999] w-[320px] max-w-[calc(100vw-2rem)] flex flex-col gap-2 pointer-events-none"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => (
          <ToastItem
            key={toast.id}
            toast={toast}
            onDismiss={onDismiss}
            onHover={onHover}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
