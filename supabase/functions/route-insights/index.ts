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
    const { origin, destination, preference } = await req.json();

    console.log('Generating route insights for:', { origin, destination, preference });

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    const preferenceDescriptions: Record<string, string> = {
      fastest: 'high-speed travel via freeways and highways, focusing on toll roads, express lanes, and routes optimized for speed and time efficiency',
      yummy: 'food discovery and dining experiences, highlighting restaurants, cafes, food trucks, local eateries, and culinary hotspots along the route',
      healthiest: 'healthcare accessibility, focusing on hospitals, clinics, urgent care centers, pharmacies, and emergency medical services along the route',
      cultural: 'cultural exploration and recreation, highlighting museums, tourist attractions, historic sites, art galleries, theaters, and entertainment venues',
      safest: 'safety and security, focusing on areas with police stations, fire departments, traffic cameras, road patrols, well-lit roads, and accident prevention measures',
      sustainable: 'sustainable and multimodal transportation, highlighting train stations, bus stops, bike lanes, sidewalks, EV charging stations, and transfer nodes for intermodal commutes',
    };

    const preferenceContext = preferenceDescriptions[preference] || preference;

    const preferencePrompts: Record<string, string> = {
      fastest: 'Focus on speed, toll roads, express lanes, highway systems, and time-saving features of this route. Mention any major freeways or interstate highways.',
      yummy: 'Focus on restaurants, cafes, food trucks, local eateries, breweries, and culinary experiences along this route. Mention specific types of cuisine or notable dining spots.',
      healthiest: 'Focus on hospitals, clinics, urgent care centers, pharmacies, and emergency medical services along this route. Mention healthcare facilities and their accessibility.',
      cultural: 'Focus on museums, historic sites, art galleries, theaters, tourist attractions, and cultural experiences along this route. Mention specific landmarks and their significance.',
      safest: 'Focus on police presence, fire stations, traffic cameras, road patrols, well-lit areas, and safety features along this route. Mention accident prevention measures and emergency services.',
      sustainable: 'Focus on train stations, bus stops, bike lanes, sidewalks, EV charging stations, and transfer nodes for intermodal transportation. Mention sustainable commute options and connections.',
    };

    const specificFocus = preferencePrompts[preference] || 'Describe interesting points of interest along this route.';

    const systemPrompt = `You are a knowledgeable travel assistant for the üMoby route diversification app. 
Your task is to provide interesting and relevant information about points of interest along a route based on the user's preference.
Keep your response concise (3-4 sentences), informative, and engaging.
Focus on real, notable locations that would be along or near the route between the origin and destination.
Do not use bullet points or lists - write in flowing prose.
IMPORTANT: Do not use asterisks (*) for emphasis or formatting. Write plain text without any markdown formatting.`;

    const userPrompt = `The user is traveling from "${origin}" to "${destination}" with a preference for "${preferenceContext}".

${specificFocus}

Describe 2-4 interesting points of interest they might discover along this diversified route based on their preference. 
Be specific about real locations, attractions, or experiences relevant to their chosen preference.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'google/gemini-2.5-flash',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Lovable AI gateway error:', response.status, errorText);
      
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        return new Response(
          JSON.stringify({ error: 'AI credits required. Please add funds to continue.' }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      
      throw new Error(`AI gateway error: ${response.status}`);
    }

    const data = await response.json();
    const insights = data.choices?.[0]?.message?.content || 'Unable to generate insights for this route.';

    console.log('Generated insights successfully');

    return new Response(
      JSON.stringify({ insights }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in route-insights function:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
