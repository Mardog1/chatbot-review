/** Цонхны ард талын бүдгэрүүлсэн дэвсгэр. Гадна нь дарвал хаагдана; гарнаас "Болих" товчоор хаана. */
export function Overlay({ onClose, children }: { onClose?: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-ink/40 backdrop-blur-sm"
      />
      {children}
    </div>
  );
}
