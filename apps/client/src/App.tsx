import { useState, useEffect } from 'react';
// import { useAuth } from './hooks/useAuth';
import { LoginForm } from './ui_components/LoginForm';
import { RegisterForm } from './ui_components/RegisterForm';
import { StartGame } from './ui_components/StartGame'; // Imported StartGame component
import { DeepHorizonFrame } from './ui_components/DeepHorizonFrame';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// Create a single QueryClient instance outside the render tree
const queryClient = new QueryClient({
    defaultOptions: {
        queries: {
            refetchOnWindowFocus: false,
            retry: 1,
        },
    },
});


import { DeveloperFrame } from './ui_components/dev-panel/DeveloperFrame';

import { useGameExitSync } from './hooks/useGameExitSync';
import { useUser } from './context/UserContext'; // <-- ADD THIS

import './App.css'
import { InventoryDataProvider } from './context/InventoryDataContext';

// Define the API base URL
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

function App() {
  // 1. Use the custom hook for all auth logic
  const {
    isLoggedIn,
    userName,
    isLoading,
    error,
    login,
    register,
    logout
  } = useUser();

  // 2. UI State for toggling between Login and Register views
  const [showRegister, setShowRegister] = useState(false);
  const [redirectCountdown, setRedirectCountdown] = useState(5);
  const [loginUIState, setLoginUIState] = useState(false);

  // 3. Redirect countdown logic
  const [isRedirected, setIsRedirected] = useState(false);

  // --- NEW: Game Lifecycle States ---
  const [isPlaying, setIsPlaying] = useState(false);
  const [playerData, setPlayerData] = useState<any>(null);
  const [gameLoading, setGameLoading] = useState(false);
  const [gameError, setGameError] = useState<string | null>(null);

  // --- NEW: Developer State Switch ---
  const [isDevMode, setIsDevMode] = useState(false);

  // Redirect countdown logic
  useEffect(() => {
    if (isLoggedIn) {
      // Reset states just in case logging back in
      setIsRedirected(false);
      setRedirectCountdown(0.1);

      const timer = setInterval(() => {
        setRedirectCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            setIsRedirected(true); // Trigger the blank/redirected state
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isLoggedIn]);
  //Window/Game close hook to update gameSessions
  useGameExitSync({ isPlaying, apiUrl: API_URL });


  // Handlers passed to components
  const handleLogin = async (username: string, password: string) => {
    return await login(username, password);
    // If login succeeds, useAuth updates isLoggedIn. 
    // We can optionally switch views here if needed.
  };

  const handleRegister = async (username: string, password: string, confirmPassword: string) => {
    return await register(username, password, confirmPassword);
    // If register succeeds, useAuth updates isLoggedIn.
  };


  const handleLogout = async () => {
    // If user log out, we need to explicitly notify the backend to close the gameplay session cleanly
    if (isPlaying) {
      try {
        await fetch(`${API_URL}/api/player/exit`, {
          method: "POST",
          credentials: "include"
        }); // Assuming credentials/cookies travel automatically
      } catch (err) {
        console.error("Failed to notify backend of explicit game session exit", err);
      }
    }

    await logout();
    setIsRedirected(false);
    setLoginUIState(false); // Drop them back to the hero page
    setIsPlaying(false);
    setPlayerData(null);
  };

  // --- NEW: OnStart Handler triggered by the StartGame button ---
  const handleStartGame = async () => {
    setGameLoading(true);
    setGameError(null);
    console.log("Contacting gateway server to initialize game session...");

    try {
      // Ensure credentials/cookies pass through if your fastify backend uses session cookies
      const response = await fetch(`${API_URL}/api/player/play`, {
        method: "POST",
        credentials: "include"
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to initialize game state.");
      }

      console.log("Game state synchronized cleanly:", result.data);

      // 1. Destructure the tuple array into its explicit database sub-parts
      const [playerProfile, playerResources] = result.data;

      // 2. Flatten them completely into a unified object shape
      const flattenedPlayerData = {
        ...playerProfile,
        ...playerResources
      };
      // Save your resources/base configurations into main state context
      setPlayerData(flattenedPlayerData);

      // Swap out the component wrapper to render the main game frame
      setIsPlaying(true);

    } catch (err: any) {
      console.error(err);
      setGameError(err.message || "An unexpected error occurred launching Deep Horizon.");
    } finally {
      setGameLoading(false);
    }
  };


  useEffect(() => {
    const rootEl = document.getElementById('root');
    if (!rootEl) return;

    if (isLoggedIn && isRedirected && isPlaying) {
      rootEl.style.width = '100vw';
      rootEl.style.maxWidth = '100%';
      rootEl.style.margin = '0';
      rootEl.style.borderInline = 'none';
    } else {
      // Revert completely back to original App.css values when not playing
      rootEl.style.width = '';
      rootEl.style.maxWidth = '';
      rootEl.style.margin = '';
      rootEl.style.borderInline = '';
    }
  }, [isLoggedIn, isRedirected, isPlaying]);

  return (
    <>
      {/* --- Fixed Navbar Layout --- */}
      <nav className="navbar" style={{}}>
        <div className="nav-logo" onClick={() => setLoginUIState(false)}>MyApp</div>
        <ul className="nav-links">
          {/* --- NEW: Developer Toggle Entry Point --- */}
          {isLoggedIn && isRedirected && !isPlaying && (
            <li>
              <button
                onClick={() => setIsDevMode(prev => !prev)}
                className="nav-btn"
                style={{ background: '#f4a261', color: '#000' }}
              >
                {isDevMode ? "Exit Dev View" : "Dev Database Panel"}
              </button>
            </li>
          )}
          <li>
            {isLoggedIn ? (
              <button onClick={handleLogout} className="nav-btn logout-variant">Logout</button>
            ) : (
              <button
                onClick={() => {
                  setShowRegister(false);
                  setLoginUIState((current) => !current);
                }}
                className="nav-btn"
              >
                {loginUIState ? "Home" : "Login"}
              </button>
            )}
          </li>
        </ul>
      </nav>
      {/* --- Main View Router Section --- */}

      {/* --- Auth Section --- */}
      {isLoggedIn && isRedirected ? (
        isDevMode ? (
          // --- NEW: RENDER DEVELOPER OVERRIDE VIEW --- 
          /* --- Main View Router Section --- */
          <div className="game-frame-placeholder" style={{
            position: 'fixed', left: 0, right: 0, bottom: 0, top: '60px', width: '100vw', zIndex: 10
          }}>
            <DeveloperFrame apiUrl={API_URL} onClose={() => setIsDevMode(false)} />
          </div>
        ) : isPlaying ? (
          // --- MAIN GAME FRAME WORKSPACE ---
          /* Position fixed breaks out of the 1126px global #root container constraints completely */
          <div className="game-frame-placeholder" style={{
            position: 'fixed',
            left: 0,
            right: 0,
            bottom: 0,
            top: '60px', /* Matches the height of your navbar */
            width: '100vw',
            margin: 0,
            padding: 0,
            zIndex: 10
          }}>
            <QueryClientProvider client={queryClient}>
            <InventoryDataProvider apiUrl={API_URL}>
              <DeepHorizonFrame
                initialPlayerData={playerData}
                apiUrl={API_URL}
                userName={userName}
                onClose={() => setIsPlaying(false)}
                onLogout={handleLogout} />
            </InventoryDataProvider>
            </QueryClientProvider>
          </div>
        ) : (
          // --- START GAME LAUNCHPAD SCREEN ---
          <div className="empty-page-container">
            <div style={{ textAlign: 'center' }}>
              {gameError && <p className="error-message" style={{ color: 'red' }}>{gameError}</p>}
              <StartGame onStart={handleStartGame} />
              {gameLoading && <p>Loading fleet protocols and calculating offline passive generation...</p>}
            </div>
          </div>
        )
      ) : (
        <>
          {isLoggedIn ? (
            <div className="login-success-message" style={{ textAlign: 'center', marginTop: '100px' }}>
              <h1>Login successful!</h1>
              <p>You are now logged in as <strong>{userName}</strong></p>
              <p>Redirecting in {redirectCountdown} second{redirectCountdown !== 1 ? "s" : ""}...</p>
              <button onClick={handleLogout} className="nav-btn logout-variant" style={{ marginTop: '20px' }}>Cancel / Logout</button>
            </div>
          ) : (
            loginUIState && (
              <div className="login-container">
                {showRegister ? (
                  <RegisterForm
                    onRegister={handleRegister}
                    onSwitchToLogin={() => setShowRegister(false)}
                    error={error}
                    isLoading={isLoading}
                  />
                ) : (
                  <LoginForm
                    onLogin={handleLogin}
                    onSwitchToRegister={() => setShowRegister(true)}
                    error={error}
                    isLoading={isLoading}
                  />
                )}
              </div>
            )
          )}
        </>
      )}
    </>
  );
}

export default App;