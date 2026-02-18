/// <reference types="google.maps" />

declare namespace google.maps {
  // Re-export from @types/google.maps
}

declare global {
  interface Window {
    google: typeof google;
    initMap: () => void;
  }
}

export {};
