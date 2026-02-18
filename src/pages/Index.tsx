import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import RouteMap from '@/components/RouteMap';
import RouteSidebar from '@/components/RouteSidebar';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';

interface MobyKPIs {
  net_time_change_minutes: number;
  time_comparison_status: 'Faster' | 'Slower' | 'Equal';
  poi_count: number;
  path_capacity: number;
  path_capacity_label: string;
  promotion: string;
}

const Index = () => {
  const [standardRoute, setStandardRoute] = useState<any | null>(null);
  const [diversifiedRoute, setDiversifiedRoute] = useState<any | null>(null);
  const [isCalculating, setIsCalculating] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();
  
  const routeDataRef = useRef<{
    standardMetadata: any;
    diversifiedMetadata: any;
    origin: string;
    destination: string;
    preference: string;
    mobyKPIs: MobyKPIs;
  } | null>(null);

  const handleCalculateRoute = async (
    origin: any,
    destination: any,
    preference: string
  ) => {
    setIsCalculating(true);

    try {
      // First get the standard route to establish baseline duration
      const standardResponse = await supabase.functions.invoke('route-standard', {
        body: { origin, destination },
      });

      if (standardResponse.error) {
        throw new Error(`Standard route error: ${standardResponse.error.message}`);
      }

      const shortestPathDuration = standardResponse.data.metadata.duration.value;

      // Now get diversified route with the baseline duration for KPI calculation
      const diversifiedResponse = await supabase.functions.invoke('route-diversified', {
        body: { origin, destination, preference, shortestPathDuration },
      });

      if (diversifiedResponse.error) {
        throw new Error(`Diversified route error: ${diversifiedResponse.error.message}`);
      }

      setStandardRoute(standardResponse.data.route);
      setDiversifiedRoute(diversifiedResponse.data.route);

      const mobyKPIs: MobyKPIs = diversifiedResponse.data.kpis;

      // Store route data for KPI page
      routeDataRef.current = {
        standardMetadata: standardResponse.data.metadata,
        diversifiedMetadata: diversifiedResponse.data.metadata,
        origin: `${origin.lat}, ${origin.lng}`,
        destination: `${destination.lat}, ${destination.lng}`,
        preference,
        mobyKPIs,
      };

      // Create toast message with new format
      const timeMinutes = Math.abs(mobyKPIs.net_time_change_minutes).toFixed(0);
      const timeLabel = mobyKPIs.time_comparison_status === 'Faster' 
        ? `+${timeMinutes} Minutes Saved`
        : `+${timeMinutes} Minutes for Discovery`;

      toast({
        title: timeLabel,
        description: mobyKPIs.promotion,
        duration: Infinity,
        action: (
          <ToastAction
            altText="View KPIs"
            onClick={() => {
              if (routeDataRef.current) {
                navigate('/path-kpis', { state: routeDataRef.current });
              }
            }}
          >
            View KPIs
          </ToastAction>
        ),
      });
    } catch (error) {
      console.error('Route calculation error:', error);
      toast({
        title: 'Error calculating path',
        description: error instanceof Error ? error.message : 'An unexpected error occurred',
        variant: 'destructive',
      });
    } finally {
      setIsCalculating(false);
    }
  };

  return (
    <div className="flex flex-col md:flex-row h-screen w-full overflow-hidden bg-background">
      <div className="h-1/2 md:h-full md:w-96 flex-shrink-0">
        <RouteSidebar
          onCalculateRoute={handleCalculateRoute}
          isCalculating={isCalculating}
        />
      </div>
      <div className="h-1/2 md:h-full flex-1">
        <RouteMap
          standardRoute={standardRoute}
          diversifiedRoute={diversifiedRoute}
        />
      </div>
    </div>
  );
};

export default Index;