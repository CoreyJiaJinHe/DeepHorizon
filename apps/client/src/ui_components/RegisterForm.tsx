import React, { useState } from 'react';
import styles from './RegisterForm.module.css'; // Import CSS Module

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
    
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirmPassword, setShowConfirmPassword] = useState(false);
    const [localError, setLocalError] = useState<string | null>(null);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLocalError(null);

        if (!username || !password || !confirmPassword) return;

        if (password !== confirmPassword) {
            setLocalError("Passwords do not match");
            return;
        }

        await onRegister(username, password, confirmPassword);
    };

    return (
        <div className={styles.authFormContainer}>
            <h1>Create Account</h1>
            <p className={styles.formSubtitle}>Fill out the form to create a new account.</p>
            
            {(error || localError) && (
                <div className={styles.errorMessage}>{error || localError}</div>
            )}
            
            <form className={styles.authForm} onSubmit={handleSubmit}>
                <div className={styles.formGroup}>
                    <label htmlFor="reg-username">Username</label>
                    <input
                        id="reg-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        required
                    />
                </div>
                
                <div className={styles.formGroup}>
                    <label htmlFor="reg-password">Password</label>
                    <div className={styles.passwordInputWrapper}>
                        <input
                            id="reg-password"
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
                
                <div className={styles.formGroup}>
                    <label htmlFor="reg-confirm-password">Confirm Password</label>
                    <div className={styles.passwordInputWrapper}>
                        <input
                            id="reg-confirm-password"
                            type={showConfirmPassword ? 'text' : 'password'}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                        />
                        <button
                            type="button"
                            className={styles.togglePasswordBtn}
                            onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        >
                            {showConfirmPassword ? 'Hide' : 'Show'}
                        </button>
                    </div>
                </div>
                
                <button className={styles.submitBtn} type="submit" disabled={isLoading}>
                    {isLoading ? 'Creating Account...' : 'Create Account'}
                </button>
            </form>
            
            <hr className={styles.divider} />
            
            <button type="button" className={styles.switchFormBtn} onClick={onSwitchToLogin}>
                Back to Login
            </button>
        </div>
    );
};