import { useEffect, useState } from 'react';
import HomeScreen from './components/HomeScreen.jsx';
import Navigation from './components/Navigation.jsx';
import LearnMode from './components/LearnMode.jsx';
import LinesManager from './components/LinesManager.jsx';
import { getLines, saveLines } from './utils/storage.js';
import { DEFAULT_LINES } from './data/defaultLines.js';
import { primeVoices } from './utils/speech.js';

export default function App() {
  const [screen, setScreen] = useState({ name: 'home' });

  useEffect(() => {
    primeVoices();
    // Seed default lines on first run
    const stored = getLines();
    if (!stored.length) {
      saveLines(DEFAULT_LINES);
    } else {
      // ensure default LS013 exists
      const hasLS013 = stored.some((l) => l.line === 'LS013');
      if (!hasLS013) saveLines([...stored, ...DEFAULT_LINES]);
    }
  }, []);

  const goHome = () => setScreen({ name: 'home' });

  return (
    <div className="h-full w-full overflow-hidden">
      {screen.name === 'home' && (
        <HomeScreen
          onNavigate={() => setScreen({ name: 'lines-pick', mode: 'navigate' })}
          onLearn={() => setScreen({ name: 'learn' })}
          onLines={() => setScreen({ name: 'lines' })}
        />
      )}
      {screen.name === 'lines-pick' && (
        <LinesManager
          mode="pick"
          onBack={goHome}
          onPick={(line, direction) => setScreen({ name: 'navigate', line, direction })}
        />
      )}
      {screen.name === 'lines' && <LinesManager mode="manage" onBack={goHome} />}
      {screen.name === 'navigate' && (
        <Navigation line={screen.line} direction={screen.direction} onExit={goHome} />
      )}
      {screen.name === 'learn' && <LearnMode onExit={goHome} />}
    </div>
  );
}
