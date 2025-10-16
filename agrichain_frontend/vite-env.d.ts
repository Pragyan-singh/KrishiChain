/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_CROPTOKEN_ADDRESS: string;
    // add other VITE_ vars here
  }
  
  interface ImportMeta {
    readonly env: ImportMetaEnv;
  }
  