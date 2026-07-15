
export const NATIONALITY =[
        "Japan", //Japan
        "United States", //United States
        "China",
        "France", //France
        "Russia", //Russia
        "Germany", //Germany
        "United Kingdoms", //United Kingdoms
        "Canada", //Canada
        "Italy", //Italy
        "Australia",
        "Abyssal",
        "Unknown"
    ] as const

export type Nationality = typeof NATIONALITY[number];

export const NATIONALITY_MAP: Record<Nationality, string> = {
    "Japan": "JP",
    "United States": "US",
    "China": "CN",
    "France": "FR",
    "Russia": "RU",
    "Germany": "DE",
    "United Kingdoms": "UK",
    "Canada": "CA",
    "Italy": "IT",
    "Australia": "AU",
    "Abyssal": "ABY",
    "Unknown": "UNK"
} as const; // 'as const' locks the values as literal types (e.g. "JP" instead of just string)

// 2. Optional: Extract a type of only the abbreviations
export type NationalityAbbr = typeof NATIONALITY_MAP[Nationality]; 
// This resolves to: "JP" | "US" | "CN" | "FR" | "RU" | "DE" | "UK" | "CA" | "IT" | "AU" | "ABY" | "UNK"

export const STAT_KEY = [
    "hp",
    "firepower",
    "torpedo",
    "aa",
    "armor",
    "evasion",
    "asw",
    "los",
    "luck",
] as const

export type StatKey = typeof STAT_KEY[number];