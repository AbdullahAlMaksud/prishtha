import { useEffect, useRef } from "react";
import { X } from "lucide-react";

interface IPanelProps {
  title: string;
  sheet?: boolean;
  close: () => void;
  children: React.ReactNode;
}
export function Panel({ title, close, children, sheet }: IPanelProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className={sheet ? "draft-sheet" : undefined}
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section>
        <header>
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </header>
        {children}
      </section>
    </dialog>
  );
}
