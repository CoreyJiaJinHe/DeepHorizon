import React, { useState } from 'react';
import styles from './LoginForm.module.css'; // Import CSS Module

interface LoginFormProps {
    onLogin: (username: string, password: string) => Promise<boolean>;
    onSwitchToRegister: () => void;
    error: string | null;
    isLoading: boolean;
}

export const LoginForm: React.FC<LoginFormProps> = ({ onLogin, onSwitchToRegister, error, isLoading }) => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!username || !password) return;

        await onLogin(username, password);
    };

    return (
        <div className={styles.authFormContainer}>
            <h1>Login</h1>
            
            {error && <div className={styles.errorMessage}>{error}</div>}
            
            <form className={styles.authForm} onSubmit={handleSubmit}>
                <div className={styles.formGroup}>
                    <label htmlFor="username">Username</label>
                    <input
                        id="username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />
                </div>
                
                <div className={styles.formGroup}>
                    <label htmlFor="password">Password</label>
                    <div className={styles.passwordInputWrapper}>
                        <input
                            id="password"
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                        <button
                            type="button"
                            className={styles.togglePasswordBtn}
                            onClick={() => setShowPassword(!showPassword)}
                        >
                            {showPassword ? 'Hide' : 'Show'}
                        </button>
                    </div>
                </div>
                
                <button className={styles.submitBtn} type="submit" disabled={isLoading}>
                    {isLoading ? 'Logging in...' : 'Login'}
                </button>
            </form>
            
            <hr className={styles.divider} />
            
            <button type="button" className={styles.switchFormBtn} onClick={onSwitchToRegister}>
                Create Account
            </button>
        </div>
    );
};