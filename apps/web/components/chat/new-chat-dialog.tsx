/** Шинэ chat эхлэхэд одоогийнхыг хадгалах уу, устгах уу гэж асууна. */
export function NewChatDialog({ onStart, onCancel }: { onStart: (keep: boolean) => void; onCancel: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-chat-title"
    >
      <button
        type="button"
        aria-label="Болих"
        onClick={onCancel}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <div data-testid="new-chat-dialog" className="app-card relative w-full max-w-sm p-5 shadow-2xl">
        <h2 id="new-chat-title" className="text-lg font-semibold">
          Шинэ chat эхлүүлэх
        </h2>
        <p className="mt-1 text-sm text-zinc-500">
          Одоогийн chat-ыг устгах уу, эсвэл "Сүүлийн chat-ууд" хэсэгт хадгалах уу? Хадгалсан chat зөвхөн энэ төхөөрөмжид
          24 цаг үлдэнэ.
        </p>
        <div className="mt-4 grid gap-2">
          <button
            type="button"
            data-testid="new-chat-keep"
            onClick={() => onStart(true)}
            className="rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand"
          >
            Хадгалаад шинээр эхлэх
          </button>
          <button
            type="button"
            data-testid="new-chat-delete"
            onClick={() => onStart(false)}
            className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-semibold text-red-600"
          >
            Устгаад шинээр эхлэх
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-zinc-500 hover:text-brand"
          >
            Болих
          </button>
        </div>
      </div>
    </div>
  );
}
