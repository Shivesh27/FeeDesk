export const money = (n: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(n);
  
export const yearName = (value: string) =>
  value === "FIRST_YEAR" ? "1st Year (+1)" : "2nd Year (+2)";