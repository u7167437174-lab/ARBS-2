const OPTIONS = [
  { id: 'traffico', label: 'Traffico', emoji: '🚗' },
  { id: 'deviazione', label: 'Deviazione', emoji: '🚧' },
  { id: 'fermata_bloccata', label: 'Fermata bloccata', emoji: '🛑' },
  { id: 'ritardo_esterno', label: 'Ritardo esterno', emoji: '⏰' },
  { id: 'altro', label: 'Altro', emoji: '⚠️' }
];

export default function ReportModal({ onClose, onSelect }) {
  return (
    <div
      className="fixed inset-0 bg-black/70 z-[2000] flex items-end sm:items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-800 rounded-2xl w-full max-w-md p-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="text-lg font-bold mb-3 text-white">Segnala un problema</div>
        <div className="grid gap-2">
          {OPTIONS.map((o) => (
            <button
              key={o.id}
              onClick={() => onSelect(o)}
              className="bg-slate-700 hover:bg-slate-600 active:scale-[0.98] transition rounded-xl py-4 px-4 text-left flex items-center gap-3 text-white"
            >
              <span className="text-2xl">{o.emoji}</span>
              <span className="font-semibold">{o.label}</span>
            </button>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-3 w-full py-3 rounded-xl bg-slate-900 text-slate-300 font-semibold"
        >
          Annulla
        </button>
      </div>
    </div>
  );
}
