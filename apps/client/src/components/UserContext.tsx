import { createContext, useContext, useState, useEffect, useRef, type ReactNode } from "react";

// 1. Define the shape of the context value
interface UserContextType {
    isLoggedIn: boolean;
    setIsLoggedIn: React.Dispatch<React.SetStateAction<boolean>>;
    username: string;
    setUserName: React.Dispatch<React.SetStateAction<string>>;
    logout: () => Promise<void>;
    tokenLogin: () => Promise<boolean>;
}

// 2. Create context with a default value (null) and type assertion
export const UserContext = createContext<UserContextType | null>(null);

// 3. Define props for the Provider component
interface UserProviderProps {
    children: ReactNode;
}

export function UserProvider({ children }: UserProviderProps) {
    const [isLoggedIn, setIsLoggedIn] = useState(false);
    const [username, setUserName] = useState("");

    // Ref for token login promise deduplication
    const tokenLoginPromiseRef = useRef<Promise<boolean> | null>(null);

    async function tokenLogin(): Promise<boolean> {
        if (isLoggedIn) return true;
        if (tokenLoginPromiseRef.current) return tokenLoginPromiseRef.current;

        tokenLoginPromiseRef.current = (async () => {
            try {
                // TODO: Implement actual API call
                // const response = await api.post(`/token/`, {}, { withCredentials: true });

                // Mocking success for now
                const isSuccess = true;

                if (isSuccess) {
                    setIsLoggedIn(true);
                    // setUserName(response.data.username || "");
                    return true;
                }

                setIsLoggedIn(false);
                return false;
            } catch (error) {
                console.error("Token login failed:", error);
                setIsLoggedIn(false);
                return false;
            } finally {
                tokenLoginPromiseRef.current = null;
            }
        })();

        return tokenLoginPromiseRef.current;
    }

    useEffect(() => {
        const loginTime = localStorage.getItem("loginTime");
        if (loginTime) {
            const now = Date.now();
            const oneDay = 24 * 60 * 60 * 1000;
            if (now - parseInt(loginTime, 10) < oneDay) {
                setIsLoggedIn(true);
            } else {
                setIsLoggedIn(false);
                localStorage.removeItem("loginTime");
                logout();
                window.location.reload();
            }
        } else {
            setIsLoggedIn(false);
            logout();
        }
    }, []);

    async function logout(): Promise<void> {
        setIsLoggedIn(false);
        setUserName("");
        localStorage.removeItem("username");
        localStorage.removeItem("loginTime");
        localStorage.removeItem("access_token");

        // Clear cookies more robustly
        const cookies = document.cookie.split(";");
        for (let i = 0; i < cookies.length; i++) {
            const cookie = cookies[i];
            const eqPos = cookie.indexOf("=");
            const name = eqPos > -1 ? cookie.substr(0, eqPos).trim() : cookie.trim();

            // Clear for current domain and path
            document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/";
            document.cookie = name + "=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=" + window.location.hostname;
        }

        try {
            // TODO: Implement actual API call
            // await axios.post(`${API_URL}/logout/`, {}, { withCredentials: true });
        } catch (error) {
            console.error("Logout API error:", error);
        }
    }

    return (
        <UserContext.Provider
            value={{
                isLoggedIn,
                setIsLoggedIn,
                logout,
                username,
                setUserName,
                tokenLogin,
            }}
        >
            {children}
        </UserContext.Provider>
    );
}

export function useUser(): UserContextType {
    const context = useContext(UserContext);
    if (!context) {
        throw new Error("useUser must be used within a UserProvider");
    }
    return context;
}