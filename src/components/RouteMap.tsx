import { useEffect, useRef } from 'react';
import { GOOGLE_MAPS_API_KEY } from '@/config/maps';

interface RouteMapProps {
  standardRoute: any | null;
  diversifiedRoute: any | null;
  onMapLoad?: (map: any) => void;
}

declare global {
  interface Window {
    initMap: () => void;
  }
}

// Route colors - dark blue for shortest, sky blue for diversified
const ROUTE_COLORS = {
  shortest: '#1e3a5f', // Dark blue
  diversified: '#38bdf8', // Sky blue
};

const RouteMap = ({ standardRoute, diversifiedRoute, onMapLoad }: RouteMapProps) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any | null>(null);
  const standardPolylineRef = useRef<any | null>(null);
  const diversifiedPolylineRef = useRef<any | null>(null);

  // Initialize map with user's live location
  useEffect(() => {
    const initMap = (center: { lat: number; lng: number }) => {
      if (!mapRef.current || mapInstanceRef.current) return;

      const map = new google.maps.Map(mapRef.current, {
        center,
        zoom: 12,
        mapTypeControl: false,
        fullscreenControl: true,
        streetViewControl: false,
      });

      mapInstanceRef.current = map;
      onMapLoad?.(map);
    };

    const initWithGeolocation = () => {
      // Try to get user's live location
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            initMap({
              lat: position.coords.latitude,
              lng: position.coords.longitude,
            });
          },
          () => {
            // Fallback to default if geolocation fails
            initMap({ lat: 40.7128, lng: -74.0060 });
          },
          { enableHighAccuracy: true, timeout: 5000 }
        );
      } else {
        // Fallback if geolocation not supported
        initMap({ lat: 40.7128, lng: -74.0060 });
      }
    };

    // Check if Google Maps is already loaded
    if (window.google && window.google.maps) {
      initWithGeolocation();
    } else {
      // Wait for Google Maps to load
      window.initMap = initWithGeolocation;
      
      // Load Google Maps script
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_API_KEY}&libraries=geometry,places&callback=initMap`;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    return () => {
      window.initMap = () => {};
    };
  }, [onMapLoad]);

  // Update routes
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    // Clear existing polylines
    standardPolylineRef.current?.setMap(null);
    diversifiedPolylineRef.current?.setMap(null);

    // Draw standard route (dark blue, solid)
    if (standardRoute?.routes[0]) {
      const route = standardRoute.routes[0];
      const path: any[] = [];
      
      route.legs.forEach((leg) => {
        leg.steps.forEach((step) => {
          const startLat = (typeof step.start_location.lat === 'function' ? step.start_location.lat() : step.start_location.lat) as number;
          const startLng = (typeof step.start_location.lng === 'function' ? step.start_location.lng() : step.start_location.lng) as number;
          const endLat = (typeof step.end_location.lat === 'function' ? step.end_location.lat() : step.end_location.lat) as number;
          const endLng = (typeof step.end_location.lng === 'function' ? step.end_location.lng() : step.end_location.lng) as number;
          
          path.push({ lat: startLat, lng: startLng });
          path.push({ lat: endLat, lng: endLng });
        });
      });

      standardPolylineRef.current = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: ROUTE_COLORS.shortest,
        strokeOpacity: 0.9,
        strokeWeight: 5,
        map: mapInstanceRef.current,
      });

      // Fit bounds to show route
      const bounds = new google.maps.LatLngBounds();
      path.forEach((point) => bounds.extend(point));
      mapInstanceRef.current.fitBounds(bounds);
    }

    // Draw diversified route (sky blue, with dashed effect using icons)
    if (diversifiedRoute?.routes[0]) {
      const route = diversifiedRoute.routes[0];
      const path: any[] = [];
      
      route.legs.forEach((leg) => {
        leg.steps.forEach((step) => {
          const startLat = (typeof step.start_location.lat === 'function' ? step.start_location.lat() : step.start_location.lat) as number;
          const startLng = (typeof step.start_location.lng === 'function' ? step.start_location.lng() : step.start_location.lng) as number;
          const endLat = (typeof step.end_location.lat === 'function' ? step.end_location.lat() : step.end_location.lat) as number;
          const endLng = (typeof step.end_location.lng === 'function' ? step.end_location.lng() : step.end_location.lng) as number;
          
          path.push({ lat: startLat, lng: startLng });
          path.push({ lat: endLat, lng: endLng });
        });
      });

      const lineSymbol = {
        path: 'M 0,-1 0,1',
        strokeOpacity: 1,
        scale: 3,
      };

      diversifiedPolylineRef.current = new google.maps.Polyline({
        path,
        geodesic: true,
        strokeColor: ROUTE_COLORS.diversified,
        strokeOpacity: 0,
        icons: [{
          icon: lineSymbol,
          offset: '0',
          repeat: '20px',
        }],
        map: mapInstanceRef.current,
      });

      // If we have both routes, adjust bounds to show both
      if (standardRoute?.routes[0]) {
        const bounds = new google.maps.LatLngBounds();
        
        // Add standard route points
        standardRoute.routes[0].legs.forEach((leg) => {
          leg.steps.forEach((step) => {
            const startLat = (typeof step.start_location.lat === 'function' ? step.start_location.lat() : step.start_location.lat) as number;
            const startLng = (typeof step.start_location.lng === 'function' ? step.start_location.lng() : step.start_location.lng) as number;
            const endLat = (typeof step.end_location.lat === 'function' ? step.end_location.lat() : step.end_location.lat) as number;
            const endLng = (typeof step.end_location.lng === 'function' ? step.end_location.lng() : step.end_location.lng) as number;
            
            bounds.extend({ lat: startLat, lng: startLng });
            bounds.extend({ lat: endLat, lng: endLng });
          });
        });
        
        // Add diversified route points
        path.forEach((point) => bounds.extend(point));
        mapInstanceRef.current.fitBounds(bounds);
      }
    }
  }, [standardRoute, diversifiedRoute]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapRef} className="absolute inset-0 rounded-lg" />
    </div>
  );
};

export default RouteMap;