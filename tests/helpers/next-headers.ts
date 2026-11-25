const jar = new Map<string, string>();

export const cookieJar = jar;

export async function cookies() {
  return {
    get: (name: string) => {
      const value = jar.get(name);
      return value === undefined ? undefined : { name, value };
    },
    set: (name: string, value: string) => {
      if (value) {
        jar.set(name, value);
      } else {
        jar.delete(name);
      }
    },
  };
}

export async function headers() {
  return new Headers();
}
