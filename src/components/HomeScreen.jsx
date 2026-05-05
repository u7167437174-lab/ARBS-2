export default function HomeScreen({ onNavigate, onLearn, onLines }) {
  return (
    <div className="h-full w-full flex flex-col bg-gradient-to-b from-slate-900 to-slate-800 p-6">
      <header className="pt-8 pb-6 text-center">
        <div className="text-arriva-blue text-3xl font-black tracking-tight">ARRIVA</div>
        <div className="text-slate-400 text-sm mt-1">Brescia · Driver Companion</div>
      </header>

      <main className="flex-1 flex flex-col gap-4 justify-center max-w-md w-full mx-auto">
        <button
          onClick={onNavigate}
          className="bg-arriva-blue hover:bg-blue-600 active:scale-[0.98] transition rounded-2xl py-8 shadow-xl flex flex-col items-center"
        >
          <span className="text-4xl mb-2">🧭</span>
          <span className="text-2xl font-bold">NAVIGA</span>
          <span className="text-sm text-blue-100 mt-1">Avvia una linea esistente</span>
        </button>

        <button
          onClick={onLearn}
          className="bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] transition rounded-2xl py-8 shadow-xl flex flex-col items-center"
        >
          <span className="text-4xl mb-2">🎓</span>
          <span className="text-2xl font-bold">APPRENDI</span>
          <span className="text-sm text-emerald-100 mt-1">Registra un nuovo percorso</span>
        </button>

        <button
          onClick={onLines}
          className="bg-slate-700 hover:bg-slate-600 active:scale-[0.98] transition rounded-2xl py-8 shadow-xl flex flex-col items-center"
        >
          <span className="text-4xl mb-2">📋</span>
          <span className="text-2xl font-bold">LINEE</span>
          <span className="text-sm text-slate-300 mt-1">Gestisci linee salvate</span>
        </button>
      </main>

      <footer className="text-center text-slate-500 text-xs pt-4">
        v1.0 · funziona offline
      </footer>
    </div>
  );
}
