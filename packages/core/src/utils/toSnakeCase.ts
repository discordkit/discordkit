export const toSnakeCase = (str: string): string =>
  str
    .replaceAll(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
    .substring(/(?<char>[A-Z])/g.test(str.slice(0, 1)) ? 1 : 0);
