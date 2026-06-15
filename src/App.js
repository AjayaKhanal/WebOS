import { useEffect, useState } from 'react';
import './App.css';
import FirstLoad from './Components/Loading/FirstLoad';
import BinaryWelcome from './Components/BinaryWelcome/BinaryWelcome';
import Desktop from './Pages/Desktop/Desktop';

function App() {
  // Only play the binary welcome + boot loader on the first open.
  // On reload (same session) skip straight to the desktop.
  const [stage, setStage] = useState(() =>
    sessionStorage.getItem("introSeen") ? "desktop" : "binary"
  );

  useEffect(() => {
    if (stage === "desktop") {
      sessionStorage.setItem("introSeen", "true");
    }
  }, [stage]);

  return (
    <div>
      {stage === "binary" && (
        <BinaryWelcome onFinish={() => setStage("boot")} />
      )}

      {stage === "boot" && (
        <FirstLoad onFinish={() => setStage("desktop")} />
      )}
      {stage === "desktop" && <Desktop />}
    </div>
  );
}


export default App;
