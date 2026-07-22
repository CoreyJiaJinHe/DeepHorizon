export interface BaseApiProps {
    apiUrl: string;
    isLoading: boolean;
    setIsLoading: React.Dispatch<React.SetStateAction<boolean>>;
    error: string | null;
    setError: React.Dispatch<React.SetStateAction<string | null>>;
}

export interface BaseApiPropsRareEarthsExtended extends BaseApiProps{
    showRareEarths:boolean
}
