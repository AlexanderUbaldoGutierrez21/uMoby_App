import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { origin, destination } = await req.json();

    console.log('Standard route request:', { origin, destination });

    if (!origin || !destination) {
      throw new Error('Origin and destination coordinates are required');
    }

    const googleMapsApiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
    if (!googleMapsApiKey) {
      throw new Error('Google Maps API key not configured');
    }

    // Call Google Directions API for the shortest route
    const directionsUrl = new URL('https://maps.googleapis.com/maps/api/directions/json');
    directionsUrl.searchParams.append('origin', `${origin.lat},${origin.lng}`);
    directionsUrl.searchParams.append('destination', `${destination.lat},${destination.lng}`);
    directionsUrl.searchParams.append('key', googleMapsApiKey);
    directionsUrl.searchParams.append('mode', 'driving');

    console.log('Calling Google Directions API...');

    const response = await fetch(directionsUrl.toString());
    const data = await response.json();

    if (data.status !== 'OK') {
      console.error('Google Directions API error:', data);
      throw new Error(`Directions API error: ${data.status}`);
    }

    const route = data.routes[0];
    const leg = route.legs[0];

    console.log('Standard route calculated:', {
      distance: leg.distance.text,
      duration: leg.duration.text,
    });

    return new Response(
      JSON.stringify({
        route: data,
        metadata: {
          distance: leg.distance,
          duration: leg.duration,
          type: 'standard',
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in route-standard function:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    return new Response(
      JSON.stringify({ error: errorMessage }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
