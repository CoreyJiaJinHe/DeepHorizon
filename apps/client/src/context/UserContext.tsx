import { createContext, useContext, type ReactNode } from "react";
import { useAuth } from "../hooks/useAuth"; // Import your working hook

// Define the API base URL matching your project's configuration
const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3001";

interface UserContextType {
    isLoggedIn: boolean;
    userName: string;
    isLoading: boolean;
    error: string | null;
    login: (username: string, password: string) => Promise<boolean>;
    register: (username: string, password: string, confirmPassword: string) => Promise<boolean>;
    logout: () => Promise<void>;
    apiUrl: string;
}

const UserContext = createContext<UserContextType | null>(null);

export function UserProvider({ children }: { children: ReactNode }) {
    // Pipe all authentication logic through your proven working hook
    const auth = useAuth(API_URL);

    return (
        <UserContext.Provider value={{ ...auth, apiUrl: API_URL }}>
            {children}
        </UserContext.Provider>
    );
}

// Custom hook to consume the unified context anywhere in your app
export function useUser() {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error("useUser must be used within a UserProvider");
    }
    return context;
}