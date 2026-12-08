"use client";

import { useEffect, useRef } from "react";
import type { IModalProps } from "./modal.interface";

/** Accessible modal built on the native <dialog> element (focus trap and Esc for free). */
const Modal = (props: IModalProps) => {
  const { open, onClose, title, children } = props;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="modal-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-2xl border border-line bg-card p-0 text-ink shadow-xl"
    >
      {open && (
        <div className="p-6">
          <div className="mb-4 flex items-start justify-between gap-4">
            <h2 id="modal-title" className="text-lg font-semibold">
              {title}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rounded-md px-2 text-xl leading-none text-muted hover:text-ink"
            >
              ×
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
};

export default Modal;
