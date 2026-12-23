/**
 * What a marked part of a query is: keyword for the name of a filter,
 * such as "semester:", value for what follows it, and problem for a part
 * that cannot be understood, such as a misspelt keyword.
 */
export type QueryMarkRole = "keyword" | "value" | "problem";
