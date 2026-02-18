/// <reference types="vite/client" />

declare global {
  interface Window {
    google: any;
    initMap: () => void;
  }
}

// Declare google as a global variable
declare const google: any;

export {};
