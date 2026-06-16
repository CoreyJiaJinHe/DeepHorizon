import {
    pgEnum,
} from "drizzle-orm/pg-core";



export const shipNationalityEnum = pgEnum("ship_nationality",
    [
        "Japan", //Japan
        "United States", //United States
        "France", //France
        "Russia", //Russia
        "Germany", //Germany
        "United Kingdoms", //United Kingdoms
        "Canada", //Canada
        "Italy", //Italy
        "Australia",
        "Abyssal",
        "Unknown"
    ]
)
