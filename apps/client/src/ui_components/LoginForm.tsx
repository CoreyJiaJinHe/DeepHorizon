import React, { useState } from 'react';

interface LoginFormProps {
    onLogin: (username: string, password: string) => Promise<boolean>;
    onSwitchToRegister: () => void;
    error: string | null;
    isLoading: boolean;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onLogin, onSwitchToRegister, error, isLoading }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!username || !password) return;

        const success = await onLogin(username, password);
        if (success) {
            // Success is handled by the parent component via state change
        }
    };

    return (
        <div className="login-form-container">
            <h1>Login</h1>
            {error && <div className="error-message">{error}</div>}
            <form className="login-form" onSubmit={handleSubmit}>
                <div className="form-group">
                    <label htmlFor="username">Username</label>
                    <input
                        id="username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="password">Password</label>
                    <input
                        id="password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </div>
                <button className="block mt-6 mx-auto" type="submit" disabled={isLoading}>
                    {isLoading ? 'Logging in...' : 'Login'}
                </button>
            </form>
            <button type="button" onClick={onSwitchToRegister}>
                Create Account
            </button>
        </div>
    );
};