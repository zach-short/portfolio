declare module 'cloudflare:workers' {
  export const env: {
    PROFILES: {
      get(key: string): Promise<string | null>;
      put(key: string, value: string): Promise<void>;
    };
  };
}
