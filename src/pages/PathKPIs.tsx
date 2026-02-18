import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ArrowLeft, Route, Loader2, Sparkles, Timer, MapPin, Car, Tag } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';

interface RouteMetadata {
  distance: { text: string; value: number };
  duration: { text: string; value: number };
}

interface MobyKPIs {
  net_time_change_minutes: number;
  time_comparison_status: 'Faster' | 'Slower' | 'Equal';
  poi_count: number;
  path_capacity: number;
  path_capacity_label: string;
  promotion: string;
}

interface LocationState {
  standardMetadata: RouteMetadata;
  diversifiedMetadata: RouteMetadata;
  origin: string;
  destination: string;
  preference: string;
  mobyKPIs: MobyKPIs;
}

const PathKPIs = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as LocationState | null;
  
  const [aiInsights, setAiInsights] = useState<string>('');
  const [isLoadingInsights, setIsLoadingInsights] = useState(false);

  useEffect(() => {
    if (state?.origin && state?.destination && state?.preference) {
      fetchAIInsights();
    }
  }, [state]);

  const fetchAIInsights = async () => {
    if (!state) return;
    
    setIsLoadingInsights(true);
    try {
      const { data, error } = await supabase.functions.invoke('route-insights', {
        body: {
          origin: state.origin,
          destination: state.destination,
          preference: state.preference,
        },
      });

      if (error) throw error;
      setAiInsights(data.insights);
    } catch (error) {
      console.error('Error fetching AI insights:', error);
      setAiInsights('Unable to generate route insights at this time.');
    } finally {
      setIsLoadingInsights(false);
    }
  };

  if (!state) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-muted-foreground">No route data available.</p>
          <Button onClick={() => navigate('/')}>
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Map
          </Button>
        </div>
      </div>
    );
  }

  const { standardMetadata, diversifiedMetadata, mobyKPIs, preference } = state;
  const { net_time_change_minutes, time_comparison_status, path_capacity, path_capacity_label, promotion } = mobyKPIs;

  // Get preference label
  const getPreferenceLabel = (pref: string): string => {
    const labels: Record<string, string> = {
      fastest: 'Fastest',
      yummy: 'Yummy',
      healthiest: 'Healthiest',
      cultural: 'Cultural',
      safest: 'Safest',
      sustainable: 'Sustainable',
    };
    return labels[pref] || pref.charAt(0).toUpperCase() + pref.slice(1);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-gradient-primary p-6">
        <div className="max-w-4xl mx-auto">
          <Button
            variant="ghost"
            onClick={() => navigate('/')}
            className="text-primary-foreground hover:bg-transparent hover:text-primary-foreground active:bg-transparent active:text-primary-foreground mb-4"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Map
          </Button>
          <h1 className="text-3xl font-bold text-primary-foreground">üMoby Path KPIs</h1>
        </div>
      </header>

      {/* Content */}
      <main className="max-w-4xl mx-auto p-6 space-y-6">
        
        {/* 1. Route Information - FIRST */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-primary" />
              Route Information
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Origin:</span>
                <p className="font-medium">{state.origin}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Destination:</span>
                <p className="font-medium">{state.destination}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Interest:</span>
                <p className="font-medium">{getPreferenceLabel(preference)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 2. Route Comparison Boxes - SECOND */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Google Shortest Path Card */}
          <Card className="border-l-4 border-l-[hsl(var(--route-shortest))]">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Route className="h-5 w-5" />
                Google Shortest Path
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Distance</span>
                <span className="font-semibold">{standardMetadata.distance.text}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-semibold">{standardMetadata.duration.text}</span>
              </div>
            </CardContent>
          </Card>

          {/* üMoby Path Card */}
          <Card className="border-l-4 border-l-[hsl(var(--route-diversified))]">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Route className="h-5 w-5" />
                üMoby Path
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Distance</span>
                <span className="font-semibold">{diversifiedMetadata.distance.text}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Duration</span>
                <span className="font-semibold">{diversifiedMetadata.duration.text}</span>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* 3. Advanced Metrics - THIRD (3 boxes in a row) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Time Difference */}
          <Card>
            <CardContent className="p-4 flex flex-col items-center justify-center text-center min-h-[120px]">
              <Timer className="h-5 w-5 text-primary mb-2" />
              <p className="text-sm font-medium text-muted-foreground">Time Difference</p>
              <span className="text-xl font-bold mt-1 text-foreground">
                {net_time_change_minutes > 0 ? '+' : ''}{net_time_change_minutes.toFixed(1)} min
              </span>
            </CardContent>
          </Card>

          {/* üMoby Path Capacity */}
          <Card>
            <CardContent className="p-4 flex flex-col items-center justify-center text-center min-h-[120px]">
              <Car className="h-5 w-5 text-primary mb-2" />
              <p className="text-sm font-medium text-muted-foreground">üMoby Path Capacity</p>
              <span className="text-xl font-bold text-foreground mt-1">
                {path_capacity.toLocaleString()} veh/hr
              </span>
            </CardContent>
          </Card>

          {/* Special Promotion */}
          <Card>
            <CardContent className="p-4 flex flex-col items-center justify-center text-center min-h-[120px]">
              <Tag className="h-5 w-5 text-primary mb-2" />
              <p className="text-sm font-medium text-muted-foreground">Special Promotion</p>
              <span className="text-sm font-semibold text-foreground mt-1">{promotion}</span>
            </CardContent>
          </Card>
        </div>

        {/* 4. AI Insights - LAST */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              AI Route Insights
            </CardTitle>
          </CardHeader>
          <CardContent>
            {isLoadingInsights ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-primary mr-2" />
                <span className="text-muted-foreground">Generating insights...</span>
              </div>
            ) : (
              <p className="text-foreground leading-relaxed">{aiInsights}</p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
};

export default PathKPIs;