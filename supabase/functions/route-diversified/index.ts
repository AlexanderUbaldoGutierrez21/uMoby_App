import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// POI types mapping for different interests - multiple types per interest for better coverage
const preferencePoiTypes: Record<string, string[]> = {
  fastest: [],
  yummy: ['restaurant', 'cafe', 'bakery', 'bar', 'food'],
  healthiest: ['hospital', 'doctor', 'pharmacy', 'health', 'gym'],
  cultural: ['museum', 'art_gallery', 'tourist_attraction', 'church', 'park'],
  safest: ['police', 'fire_station', 'local_government_office'],
  sustainable: ['transit_station', 'bus_station', 'train_station', 'subway_station', 'electric_vehicle_charging_station'],
};

// Promotion templates based on preference
const promotionTemplates: Record<string, { format: string; businesses: string[] }[]> = {
  fastest: [
    { format: "Skip the traffic with üMoby", businesses: [] },
  ],
  yummy: [
    { format: "50% OFF at {business}", businesses: ["Marzoni's Brick Oven", "Olive Garden", "Panera Bread", "Chipotle", "Five Guys"] },
    { format: "Free Appetizer at {business}", businesses: ["Applebee's", "Chili's", "TGI Friday's"] },
    { format: "BOGO Deal at {business}", businesses: ["Subway", "Starbucks", "Dunkin'"] },
  ],
  healthiest: [
    { format: "Free Flu Shots at {business}", businesses: ["Walmart Pharmacy", "CVS Health", "Walgreens", "Rite Aid"] },
    { format: "20% OFF Health Checkup at {business}", businesses: ["Quest Diagnostics", "LabCorp", "Urgent Care"] },
    { format: "Free Fitness Trial at {business}", businesses: ["Planet Fitness", "LA Fitness", "YMCA"] },
  ],
  cultural: [
    { format: "+33% OFF Tickets at {business}", businesses: ["Local Museum", "Art Gallery", "Historic Theater"] },
    { format: "Free Audio Tour at {business}", businesses: ["City Heritage Center", "Cultural Museum"] },
    { format: "2-for-1 Entry at {business}", businesses: ["Science Center", "Botanical Gardens", "Zoo"] },
  ],
  safest: [
    { format: "Safe Route with {business} Monitoring", businesses: ["Police Department", "Traffic Control"] },
    { format: "Emergency Services Nearby", businesses: [] },
  ],
  sustainable: [
    { format: "Free Charging at {business}", businesses: ["Tesla Supercharger", "ChargePoint", "EVgo", "Electrify America"] },
    { format: "Discounted E-Bike Rental at {business}", businesses: ["Lime", "Bird", "City Bikes"] },
    { format: "Transit Pass Discount at {business}", businesses: ["Metro Station", "Bus Terminal"] },
  ],
};

// Generate a contextual promotion based on preference and POI
const generatePromotion = (preference: string, poiName?: string): string => {
  const templates = promotionTemplates[preference] || promotionTemplates.fastest;
  const template = templates[Math.floor(Math.random() * templates.length)];
  
  let business = poiName || '';
  if (!business && template.businesses.length > 0) {
    business = template.businesses[Math.floor(Math.random() * template.businesses.length)];
  }
  
  return template.format.replace('{business}', business);
};

// Calculate path capacity using traffic analysis and road characteristics
const calculatePathCapacity = async (
  routeData: any,
  preference: string
): Promise<{ capacity: number; capacityLabel: string }> => {
  // Base capacity calculation factors
  const route = routeData.routes[0];
  let totalCapacity = 0;
  let segmentCount = 0;

  for (const leg of route.legs) {
    // Estimate based on distance and duration ratio (higher ratio = faster roads = higher capacity)
    const speedFactor = leg.distance.value / leg.duration.value; // m/s
    
    // Higher speed roads typically have higher capacity
    // Highway: ~2000 veh/hour/lane, Urban: ~800 veh/hour/lane, Residential: ~300 veh/hour/lane
    let baseCapacity: number;
    if (speedFactor > 20) { // >72 km/h - Highway
      baseCapacity = 2000;
    } else if (speedFactor > 10) { // >36 km/h - Urban arterial
      baseCapacity = 800;
    } else { // Slower roads
      baseCapacity = 400;
    }

    // Apply preference-based adjustments
    const preferenceMultiplier = preference === 'fastest' ? 1.2 : 
                                 preference === 'sustainable' ? 1.1 :
                                 preference === 'safest' ? 0.9 : 1.0;
    
    totalCapacity += baseCapacity * preferenceMultiplier;
    segmentCount++;
  }

  const avgCapacity = Math.round(totalCapacity / segmentCount);
  
  // Generate capacity label
  let capacityLabel: string;
  if (avgCapacity >= 1500) {
    capacityLabel = 'High Capacity - Free Flow';
  } else if (avgCapacity >= 800) {
    capacityLabel = 'Medium Capacity - Moderate Traffic';
  } else {
    capacityLabel = 'Lower Capacity - Scenic Route';
  }

  return { capacity: avgCapacity, capacityLabel };
};

// Search multiple points along the route to find high-density POI areas
const findHighDensityPoiArea = async (
  origin: { lat: number; lng: number },
  destination: { lat: number; lng: number },
  poiTypes: string[],
  apiKey: string
): Promise<{ waypoint: { lat: number; lng: number } | null; poiCount: number; bestPoi: any | null }> => {
  if (poiTypes.length === 0) {
    return { waypoint: null, poiCount: 0, bestPoi: null };
  }

  // Sample 5 points along the route to find the best POI-dense area
  const samplePoints = [];
  for (let i = 1; i <= 5; i++) {
    const fraction = i / 6;
    samplePoints.push({
      lat: origin.lat + (destination.lat - origin.lat) * fraction,
      lng: origin.lng + (destination.lng - origin.lng) * fraction,
    });
  }

  let bestArea = { point: samplePoints[2], count: 0, poi: null as any };
  
  // Search each point for POI density
  for (const point of samplePoints) {
    try {
      // Use the first POI type for the main search
      const placesUrl = new URL('https://maps.googleapis.com/maps/api/place/nearbysearch/json');
      placesUrl.searchParams.append('location', `${point.lat},${point.lng}`);
      placesUrl.searchParams.append('radius', '3000'); // 3km radius for tighter clustering
      placesUrl.searchParams.append('type', poiTypes[0]);
      placesUrl.searchParams.append('key', apiKey);

      const response = await fetch(placesUrl.toString());
      const data = await response.json();

      if (data.status === 'OK' && data.results.length > bestArea.count) {
        bestArea = {
          point,
          count: data.results.length,
          poi: data.results[0], // Best rated/closest POI
        };
        console.log(`Found ${data.results.length} POIs at point (${point.lat.toFixed(4)}, ${point.lng.toFixed(4)})`);
      }
    } catch (error) {
      console.error('Error searching POIs at point:', error);
    }
  }

  // If we found a good POI area, return the waypoint through the best POI
  if (bestArea.poi) {
    return {
      waypoint: {
        lat: bestArea.poi.geometry.location.lat,
        lng: bestArea.poi.geometry.location.lng,
      },
      poiCount: bestArea.count,
      bestPoi: bestArea.poi,
    };
  }

  return { waypoint: null, poiCount: 0, bestPoi: null };
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { origin, destination, preference, shortestPathDuration } = await req.json();

    console.log('üMoby diversified route request:', { origin, destination, preference, shortestPathDuration });

    if (!origin || !destination || !preference) {
      throw new Error('Origin, destination, and preference are required');
    }

    const googleMapsApiKey = Deno.env.get('GOOGLE_MAPS_API_KEY');
    if (!googleMapsApiKey) {
      throw new Error('Google Maps API key not configured');
    }

    const poiTypes = preferencePoiTypes[preference as keyof typeof preferencePoiTypes] || [];

    // Find the best high-density POI area along the route
    console.log(`Searching for high-density ${preference} areas...`);
    const { waypoint, poiCount, bestPoi } = await findHighDensityPoiArea(
      origin,
      destination,
      poiTypes,
      googleMapsApiKey
    );

    let routeData;
    
    if (waypoint && preference !== 'fastest') {
      // Route through the high-density POI area
      console.log(`Routing through high-density area near: ${bestPoi?.name || 'POI cluster'}`);
      
      const waypointUrl = new URL('https://maps.googleapis.com/maps/api/directions/json');
      waypointUrl.searchParams.append('origin', `${origin.lat},${origin.lng}`);
      waypointUrl.searchParams.append('destination', `${destination.lat},${destination.lng}`);
      waypointUrl.searchParams.append('waypoints', `${waypoint.lat},${waypoint.lng}`);
      waypointUrl.searchParams.append('key', googleMapsApiKey);
      waypointUrl.searchParams.append('mode', 'driving');

      const response = await fetch(waypointUrl.toString());
      routeData = await response.json();

      if (routeData.status !== 'OK') {
        console.warn('Waypoint route failed, falling back to direct route');
        routeData = null;
      }
    }

    // Fallback to alternatives or direct route
    if (!routeData) {
      const directUrl = new URL('https://maps.googleapis.com/maps/api/directions/json');
      directUrl.searchParams.append('origin', `${origin.lat},${origin.lng}`);
      directUrl.searchParams.append('destination', `${destination.lat},${destination.lng}`);
      directUrl.searchParams.append('key', googleMapsApiKey);
      directUrl.searchParams.append('mode', 'driving');
      directUrl.searchParams.append('alternatives', 'true');
      
      // For fastest preference, prefer highways
      if (preference === 'fastest') {
        directUrl.searchParams.append('avoid', 'tolls');
      }

      const response = await fetch(directUrl.toString());
      routeData = await response.json();

      if (routeData.status !== 'OK') {
        console.error('Google Directions API error:', routeData);
        throw new Error(`Directions API error: ${routeData.status}`);
      }

      // For non-fastest preferences without waypoints, try to pick an alternative route
      if (routeData.routes.length > 1 && preference !== 'fastest') {
        routeData.routes = [routeData.routes[1]];
      } else {
        routeData.routes = [routeData.routes[0]];
      }
    }

    const selectedRoute = routeData.routes[0];

    // Calculate total duration and distance across all legs
    let totalDurationSeconds = 0;
    let totalDistanceMeters = 0;
    
    for (const leg of selectedRoute.legs) {
      totalDurationSeconds += leg.duration.value;
      totalDistanceMeters += leg.distance.value;
    }

    // Calculate KPIs
    const mobyDurationSeconds = totalDurationSeconds;
    const baseShortestDuration = shortestPathDuration || mobyDurationSeconds;
    
    // KPI 1: Net Travel Time Change (in minutes)
    const netTimeChangeMinutes = (mobyDurationSeconds - baseShortestDuration) / 60;
    
    // KPI 2: Time Comparison Status
    let timeComparisonStatus: string;
    if (netTimeChangeMinutes > 0.5) {
      timeComparisonStatus = 'Slower';
    } else if (netTimeChangeMinutes < -0.5) {
      timeComparisonStatus = 'Faster';
    } else {
      timeComparisonStatus = 'Equal';
    }
    
    // Calculate path capacity
    const { capacity, capacityLabel } = await calculatePathCapacity(routeData, preference);
    
    // Generate promotion
    const promotion = generatePromotion(preference, bestPoi?.name);

    // Adjust POI count for fastest preference
    const finalPoiCount = preference === 'fastest' ? 15 : poiCount;

    console.log('üMoby route calculated:', {
      preference,
      distance: `${(totalDistanceMeters / 1000).toFixed(1)} km`,
      duration: formatDuration(totalDurationSeconds),
      poiCount: finalPoiCount,
      waypoint: waypoint ? `${bestPoi?.name || 'POI cluster'}` : 'none',
      capacity,
      promotion,
      kpis: {
        net_time_change_minutes: netTimeChangeMinutes.toFixed(1),
        time_comparison_status: timeComparisonStatus,
      }
    });

    // Convert meters to miles (1 meter = 0.000621371 miles)
    const totalDistanceMiles = totalDistanceMeters * 0.000621371;

    return new Response(
      JSON.stringify({
        route: { ...routeData, routes: [selectedRoute] },
        metadata: {
          distance: { text: `${totalDistanceMiles.toFixed(1)} mi`, value: totalDistanceMeters },
          duration: { text: formatDuration(totalDurationSeconds), value: totalDurationSeconds },
          type: 'diversified',
          preference,
        },
        kpis: {
          net_time_change_minutes: Math.round(netTimeChangeMinutes * 10) / 10,
          time_comparison_status: timeComparisonStatus,
          poi_count: finalPoiCount,
          path_capacity: capacity,
          path_capacity_label: capacityLabel,
          promotion,
        },
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    console.error('Error in route-diversified function:', error);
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

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours} hr ${minutes} min`;
  }
  return `${minutes} min`;
}