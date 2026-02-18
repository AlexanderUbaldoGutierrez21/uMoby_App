import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { 
  Navigation, 
  Utensils, 
  Heart, 
  Landmark, 
  Shield, 
  Leaf, 
  Loader2 
} from 'lucide-react';

interface RouteSidebarProps {
  onCalculateRoute: (
    origin: any,
    destination: any,
    preference: string
  ) => void;
  isCalculating: boolean;
}

const interests = [
  { id: 'fastest', label: 'Fastest', icon: Navigation },
  { id: 'yummy', label: 'Yummy', icon: Utensils },
  { id: 'healthiest', label: 'Healthiest', icon: Heart },
  { id: 'cultural', label: 'Cultural', icon: Landmark },
  { id: 'safest', label: 'Safest', icon: Shield },
  { id: 'sustainable', label: 'Sustainable', icon: Leaf },
];

const RouteSidebar = ({ onCalculateRoute, isCalculating }: RouteSidebarProps) => {
  const [origin, setOrigin] = useState('');
  const [destination, setDestination] = useState('');
  const [selectedPreference, setSelectedPreference] = useState('fastest');
  const [originCoords, setOriginCoords] = useState<any | null>(null);
  const [destinationCoords, setDestinationCoords] = useState<any | null>(null);
  
  const originInputRef = useRef<HTMLInputElement>(null);
  const destinationInputRef = useRef<HTMLInputElement>(null);
  const autocompleteOriginRef = useRef<any | null>(null);
  const autocompleteDestinationRef = useRef<any | null>(null);

  // Initialize Google Places Autocomplete
  useEffect(() => {
    const initAutocomplete = () => {
      if (!window.google || !window.google.maps || !window.google.maps.places) return;

      if (originInputRef.current && !autocompleteOriginRef.current) {
        autocompleteOriginRef.current = new google.maps.places.Autocomplete(
          originInputRef.current,
          { types: ['geocode'] }
        );

        autocompleteOriginRef.current.addListener('place_changed', () => {
          const place = autocompleteOriginRef.current?.getPlace();
          if (place?.geometry?.location) {
            setOriginCoords({
              lat: place.geometry.location.lat(),
              lng: place.geometry.location.lng(),
            });
            setOrigin(place.formatted_address || '');
          }
        });
      }

      if (destinationInputRef.current && !autocompleteDestinationRef.current) {
        autocompleteDestinationRef.current = new google.maps.places.Autocomplete(
          destinationInputRef.current,
          { types: ['geocode'] }
        );

        autocompleteDestinationRef.current.addListener('place_changed', () => {
          const place = autocompleteDestinationRef.current?.getPlace();
          if (place?.geometry?.location) {
            setDestinationCoords({
              lat: place.geometry.location.lat(),
              lng: place.geometry.location.lng(),
            });
            setDestination(place.formatted_address || '');
          }
        });
      }
    };

    // Try to initialize immediately if Google Maps is loaded
    if (window.google && window.google.maps && window.google.maps.places) {
      initAutocomplete();
    } else {
      // Otherwise wait a bit and try again
      const checkInterval = setInterval(() => {
        if (window.google && window.google.maps && window.google.maps.places) {
          initAutocomplete();
          clearInterval(checkInterval);
        }
      }, 100);

      return () => clearInterval(checkInterval);
    }
  }, []);

  const handleCalculate = () => {
    if (originCoords && destinationCoords) {
      onCalculateRoute(originCoords, destinationCoords, selectedPreference);
    }
  };

  // Trigger recalculation when preference changes if we have coordinates
  useEffect(() => {
    if (originCoords && destinationCoords) {
      onCalculateRoute(originCoords, destinationCoords, selectedPreference);
    }
  }, [selectedPreference]);

  return (
    <div className="h-full bg-card border-r border-border flex flex-col animate-slide-in">
      {/* Header */}
      <div className="p-6 border-b border-border bg-gradient-primary">
        <h1 className="text-2xl font-bold text-primary-foreground">üMoby</h1>
        <p className="text-sm text-primary-foreground/80 mt-1">
          AI Path Diversification
        </p>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Origin Input */}
        <div className="space-y-2">
          <Label htmlFor="origin" className="text-sm font-medium">
            Origin Location
          </Label>
          <Input
            id="origin"
            ref={originInputRef}
            value={origin}
            onChange={(e) => setOrigin(e.target.value)}
            placeholder="Enter starting point"
            className="w-full"
          />
        </div>

        {/* Destination Input */}
        <div className="space-y-2">
          <Label htmlFor="destination" className="text-sm font-medium">
            Destination Location
          </Label>
          <Input
            id="destination"
            ref={destinationInputRef}
            value={destination}
            onChange={(e) => setDestination(e.target.value)}
            placeholder="Enter destination"
            className="w-full"
          />
        </div>

        {/* Interest Selection */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">Route Preference</Label>
          <RadioGroup
            value={selectedPreference}
            onValueChange={setSelectedPreference}
            className="space-y-2"
          >
            {interests.map((interest) => {
              const Icon = interest.icon;
              return (
                <div
                  key={interest.id}
                  className="flex items-center space-x-3 p-3 rounded-lg border border-border hover:bg-accent/10 transition-colors cursor-pointer"
                  onClick={() => setSelectedPreference(interest.id)}
                >
                  <RadioGroupItem value={interest.id} id={interest.id} />
                  <Icon className="h-4 w-4 text-primary" />
                  <Label
                    htmlFor={interest.id}
                    className="flex-1 cursor-pointer font-medium"
                  >
                    {interest.label}
                  </Label>
                </div>
              );
            })}
          </RadioGroup>
        </div>

        {/* Calculate Button */}
        <Button
          onClick={handleCalculate}
          disabled={!originCoords || !destinationCoords || isCalculating}
          className="w-full bg-gradient-primary hover:opacity-90 transition-opacity shadow-elegant"
          size="lg"
        >
        {isCalculating ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Calculating Path...
            </>
          ) : (
            'Calculate Path'
          )}
        </Button>
      </div>

      {/* Legend */}
      <div className="p-6 border-t border-border bg-muted/30">
        <div className="space-y-2 text-sm">
          <div className="flex items-center space-x-2">
            <div className="w-8 h-0.5 bg-[hsl(var(--route-shortest))]" />
            <span className="text-muted-foreground">Shortest Path</span>
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-8 flex items-center">
              <div className="w-2 h-0.5 bg-[hsl(var(--route-diversified))]" />
              <div className="w-1" />
              <div className="w-2 h-0.5 bg-[hsl(var(--route-diversified))]" />
              <div className="w-1" />
              <div className="w-2 h-0.5 bg-[hsl(var(--route-diversified))]" />
            </div>
            <span className="text-muted-foreground">Diversified Path (AI)</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default RouteSidebar;
