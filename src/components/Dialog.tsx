"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconX } from "@tabler/icons-react";

export function Dialog({ title, onClose, children, busy = false }: { title: string; onClose: () => void; children: ReactNode; busy?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const modal = ref.current;
    modal?.showModal();
    return () => { modal?.close(); };
  }, []);
  return (
    <dialog className="pb-dialog" ref={ref} aria-label={title}
      onCancel={(e) => { e.preventDefault(); if (!busy) onClose(); }}
      onMouseDown={(e) => { if (!busy && e.target === ref.current) onClose(); }}>
      <div className="dialog-inner">
        <div className="dialog-top"><h2>{title}</h2><button type="button" aria-label="Fechar" disabled={busy} onClick={onClose} className="icon-button"><IconX size={20} /></button></div>
        {children}
      </div>
    </dialog>
  );
}
