export const toCamelCase = (str: string): string =>
  str.replaceAll(/_(?<char>[a-zA-Z])/g, (g) => g[1].toUpperCase());
