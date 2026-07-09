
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