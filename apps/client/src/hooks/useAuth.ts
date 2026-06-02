import { useState, useEffect, useCallback } from 'react';

interface AuthState {
    isLoggedIn: boolean;
    userName: string;
    isLoading: boolean;
    error: string | null;
}

export function useAuth(API_URL: string) {
    const [state, setState] = useState<AuthState>({
        isLoggedIn: false,
        userName: '',
        isLoading: false,
        error: null,
    });

    // Check auth status on mount
    useEffect(() => {
        const checkAuth = async () => {
            try {
                const response = await fetch(`${API_URL}/auth/me`, {
                    method: 'GET',
                    credentials: 'include',
                });

                if (response.ok) {
                    const data = await response.json();
                    setState({
                        isLoggedIn: true,
                        userName: data.username || data.name || "User",
                        isLoading: false,
                        error: null,
                    });
                } else {
                    setState(prev => ({ ...prev, isLoggedIn: false }));
                }
            } catch (error) {
                console.error("Auth check failed:", error);
                setState(prev => ({ ...prev, isLoading: false }));
            }
        };

        checkAuth();
    }, [API_URL]);

    const login = useCallback(async (username: string, password: string) => {
        setState(prev => ({ ...prev, isLoading: true, error: null }));
        try {
            const response = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
                credentials: 'include',
            });

            if (response.ok) {
                const data = await response.json();
                localStorage.setItem("loginTime", Date.now().toString());
                setState({
                    isLoggedIn: true,
                    userName: data.username || username,
                    isLoading: false,
                    error: null,
                });
                return true;
            } else {
                const errorData = await response.json().catch(() => ({}));
                setState(prev => ({
                    ...prev,
                    isLoading: false,
                    error: errorData.message || "Invalid username or password."
                }));
                return false;
            }
        } catch (error) {
            setState(prev => ({
                ...prev,
                isLoading: false,
                error: "Network error. Please try again."
            }));
            return false;
        }
    }, [API_URL]);

    const register = useCallback(async (username: string, password: string, confirmPassword: string) => {
        if (password !== confirmPassword) {
            setState(prev => ({ ...prev, error: "Passwords do not match." }));
            return false;
        }

        setState(prev => ({ ...prev, isLoading: true, error: null }));
        try {
            const response = await fetch(`${API_URL}/auth/register`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password }),
                credentials: 'include',
            });

            if (response.ok) {
                setState(prev => ({ ...prev, isLoading: false }));
                return true; // Success, let UI handle redirect
            } else {
                const errorData = await response.json().catch(() => ({}));
                let errorMsg = "Failed to create account.";

                if (errorData.details) {
                    errorMsg = errorData.details.map((d: any) => `${d.field}: ${d.message}`).join('\n');
                } else if (errorData.error) {
                    errorMsg = errorData.error;
                }

                setState(prev => ({ ...prev, isLoading: false, error: errorMsg }));
                return false;
            }
        } catch (error) {
            setState(prev => ({ ...prev, isLoading: false, error: "Network error." }));
            return false;
        }
    }, [API_URL]);

    const logout = useCallback(async () => {
        try {
            await fetch(`${API_URL}/auth/logout`, {
                method: 'POST',
                credentials: 'include',
            });
        } catch (error) {
            console.error("Logout failed:", error);
        } finally {
            localStorage.removeItem("loginTime");
            setState({
                isLoggedIn: false,
                userName: '',
                isLoading: false,
                error: null,
            });
        }
    }, [API_URL]);

    return { ...state, login, register, logout };
}