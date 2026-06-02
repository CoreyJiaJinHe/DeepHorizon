import React, { useState } from 'react';

interface RegisterFormProps {
    onRegister: (username: string, password: string, confirmPassword: string) => Promise<boolean>;
    onSwitchToLogin: () => void;
    error: string | null;
    isLoading: boolean;
}

export const RegisterForm: React.FC<RegisterFormProps> = ({ onRegister, onSwitchToLogin, error, isLoading }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!username || !password && password != confirmPassword) return;

        const success = await onRegister(username, password, confirmPassword);
        if (success) {
            // Success is handled by the parent component via state change
        }
    };

    return (
        <div className="login-form-container">
            <h1>Create Account</h1>
            <p>Fill out the form to create a new account.</p>
            {error && <div className="error-message">{error}</div>}
            <form className="login-form" onSubmit={handleSubmit}>
                <div className="form-group">
                    <label htmlFor="reg-username">Username</label>
                    <input
                        id="reg-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="reg-password">Password</label>
                    <input
                        id="reg-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </div>
                <div className="form-group">
                    <label htmlFor="reg-confirm-password">Confirm Password</label>
                    <input
                        id="reg-confirm-password"
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        required
                    />
                </div>
                <button className="block mt-6 mx-auto" type="submit" disabled={isLoading}>
                    {isLoading ? 'Creating Account...' : 'Create Account'}
                </button>
            </form>
            <button type="button" onClick={onSwitchToLogin}>
                Back to Login
            </button>
        </div>
    );
};