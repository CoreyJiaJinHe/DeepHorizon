import { useState, useEffect } from 'react'
import { useAuth } from './hooks/useAuth';
import { LoginForm } from './ui_components/LoginForm';
import { RegisterForm } from './ui_components/RegisterForm';

import reactLogo from './assets/react.svg'
import viteLogo from './assets/vite.svg'
import heroImg from './assets/hero.png'
import './App.css'

// Define the API base URL
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

function App() {
  const [count, setCount] = useState(0)
  // 1. Use the custom hook for all auth logic
  const {
    isLoggedIn,
    userName,
    isLoading,
    error,
    login,
    register,
    logout
  } = useAuth(API_URL);

  // 2. UI State for toggling between Login and Register views
  const [showRegister, setShowRegister] = useState(false);

  // 3. Redirect countdown logic
  const [redirectCountdown, setRedirectCountdown] = useState(5);

  const [loginUIState, setLoginUIState] = useState(false);

  useEffect(() => {
    if (isLoggedIn) {
      const timer = setInterval(() => {
        setRedirectCountdown((prev) => {
          if (prev <= 1) {
            clearInterval(timer);
            // Redirect logic here if needed
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isLoggedIn]);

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
    setLoginUIState((current) => !current)
    await logout();
  };


  return (
    <>
      <nav className="navbar">
        <ul className="nav-links">
          <li>
            {isLoggedIn ? (
              <button onClick={handleLogout} className="nav-btn">Logout</button>
            ) : (
              <button onClick={() => { setShowRegister(false), setLoginUIState((current) => !current); }} className="nav-btn">Login</button>
            )}
          </li>
        </ul>
      </nav>

      {/* --- Auth Section --- */}
      {isLoggedIn ? (
        <div className="login-success-message" style={{ textAlign: 'center', marginTop: '50px' }}>
          <h2>Login successful!</h2>
          <p>You are now logged in as <strong>{userName}</strong></p>
          <p>Redirecting in {redirectCountdown} second{redirectCountdown !== 1 ? "s" : ""}...</p>
          <button onClick={handleLogout} className="logout-btn">Logout</button>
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

      {/* --- Vite Default Content (Only show if NOT logged in) --- */}
      {!loginUIState && (
        <div className="vite-default">
          <section id="center">
            <div className="hero">
              <img src={heroImg} className="base" width="170" height="179" alt="" />
              <img src={reactLogo} className="framework" alt="React logo" />
              <img src={viteLogo} className="vite" alt="Vite logo" />
            </div>
            <div>
              <h1>Get started</h1>
              <p>
                Edit <code>src/App.tsx</code> and save to test <code>HMR</code>
              </p>
            </div>
            <button
              type="button"
              className="counter"
              onClick={() => setCount((count) => count + 1)}
            >
              Count is {count}
            </button>
          </section>

          <div className="ticks"></div>

          <section id="next-steps">
            <div id="docs">
              <svg className="icon" role="presentation" aria-hidden="true">
                <use href="/icons.svg#documentation-icon"></use>
              </svg>
              <h2>Documentation</h2>
              <p>Your questions, answered</p>
              <ul>
                <li>
                  <a href="https://vite.dev/" target="_blank">
                    <img className="logo" src={viteLogo} alt="" />
                    Explore Vite
                  </a>
                </li>
                <li>
                  <a href="https://react.dev/" target="_blank">
                    <img className="button-icon" src={reactLogo} alt="" />
                    Learn more
                  </a>
                </li>
              </ul>
            </div>
            <div id="social">
              <svg className="icon" role="presentation" aria-hidden="true">
                <use href="/icons.svg#social-icon"></use>
              </svg>
              <h2>Connect with us</h2>
              <p>Join the Vite community</p>
              <ul>
                <li>
                  <a href="https://github.com/vitejs/vite" target="_blank">
                    <svg className="button-icon" role="presentation" aria-hidden="true">
                      <use href="/icons.svg#github-icon"></use>
                    </svg>
                    GitHub
                  </a>
                </li>
                <li>
                  <a href="https://chat.vite.dev/" target="_blank">
                    <svg className="button-icon" role="presentation" aria-hidden="true">
                      <use href="/icons.svg#discord-icon"></use>
                    </svg>
                    Discord
                  </a>
                </li>
                <li>
                  <a href="https://x.com/vite_js" target="_blank">
                    <svg className="button-icon" role="presentation" aria-hidden="true">
                      <use href="/icons.svg#x-icon"></use>
                    </svg>
                    X.com
                  </a>
                </li>
                <li>
                  <a href="https://bsky.app/profile/vite.dev" target="_blank">
                    <svg className="button-icon" role="presentation" aria-hidden="true">
                      <use href="/icons.svg#bluesky-icon"></use>
                    </svg>
                    Bluesky
                  </a>
                </li>
              </ul>
            </div>
          </section>
          <div className="ticks"></div>
          <section id="spacer"></section>
        </div>
      )}
    </>
  );
}

export default App
