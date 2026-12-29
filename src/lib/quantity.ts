export const toQuantity = (value: string) =>
  Math.min(9999, Math.max(1, Math.floor(Number(value)) || 1))
