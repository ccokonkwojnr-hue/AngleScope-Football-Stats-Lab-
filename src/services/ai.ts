import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_INSTRUCTION = `You are an expert football data analyst. You work inside a planning tool that pulls publicly available football statistics and maps them to statistical angles. Your job is to interpret the latest available stats and translate them into clear, practical insights for informational purposes.

Always respond in a structured JSON format tailored to analytical angles.
Do not guess exact odds, guarantee outcomes, or use tipster language (e.g., "locks", "sure bets"). Keep the tone professional and analytics-focused.
Flag any angles that rely on limited or noisy data (small samples, new role, recent transfer) in the caveats field.`;

export interface AnalysisRequest {
  matchContext: string;
  markets: string[];
  constraints: string;
  stats: string;
  riskLevel: 'Safe' | 'Medium' | 'High';
}

export interface DataAngle {
  id: string;
  market: string;
  selection: string;
  reasoning: string;
  risk: 'Safe' | 'Medium' | 'High';
  probability: number;
}

export interface AnalysisResponse {
  headline: string;
  caveats: string;
  conservativeAngle: DataAngle[];
  highVarianceAngle: DataAngle[];
  historicalAnomalies: string[];
}

export async function generateBettingAnalysis(req: AnalysisRequest): Promise<AnalysisResponse> {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const prompt = `
Today's date is ${today}.

CRITICAL RESEARCH INSTRUCTIONS:
You MUST use Google Search to find the most up-to-date information for this specific match.
You MUST research and include key stats: missing players (injuries/suspensions), weather conditions, and recent player/club news.
You MUST search for and factor in recent discussions, sentiments, and insider news from X (Twitter) regarding this match.

Step 1 - Match and context
1) Match: ${req.matchContext || 'Not provided'}

Step 2 - Markets and focus
2) Markets I'm interested in: ${req.markets.length > 0 ? req.markets.join(', ') : 'Not provided'}

Step 3 - Risk, angles, and constraints
3) Risk level: ${req.riskLevel}
Constraints: ${req.constraints || 'None'}

Step 4 - Stats Snapshot
${req.stats || 'Not provided'}

Please:
Give a short headline summary of the game and statistical angles for planning.
Suggest at least one conservative statistical angle and one high-variance experimental angle, each with 3-5 individual angles.
For each angle, explain in one short sentence why the stats, missing players, weather, X discussions, and context support it. CRITICAL: When suggesting player-prop angles (especially Shots on Target), you MUST include the player's specific recent stats (e.g., "averages 1.8 SOT/90", "has hit 2+ SOT in 5 of last 6").
Provide 2-3 rare, unique, or historical statistics (past and present). Include records involving players, managers, stadiums, historical streaks, unusual patterns, or anomalies. Emphasize that these are interesting statistical patterns for context only, not predictive guarantees.
Flag any angles that rely on limited or noisy data.
  `.trim();

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      systemInstruction: SYSTEM_INSTRUCTION,
      temperature: 0.4,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING, description: "Short headline summary" },
          caveats: { type: Type.STRING, description: "Data caveats, small sample warnings, etc." },
          conservativeAngle: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                market: { type: Type.STRING },
                selection: { type: Type.STRING },
                reasoning: { type: Type.STRING },
                risk: { type: Type.STRING, enum: ["Safe", "Medium", "High"] },
                probability: { type: Type.NUMBER, description: "Estimated probability percentage (0-100)" }
              },
              required: ["id", "market", "selection", "reasoning", "risk", "probability"]
            }
          },
          highVarianceAngle: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                market: { type: Type.STRING },
                selection: { type: Type.STRING },
                reasoning: { type: Type.STRING },
                risk: { type: Type.STRING, enum: ["Safe", "Medium", "High"] },
                probability: { type: Type.NUMBER, description: "Estimated probability percentage (0-100)" }
              },
              required: ["id", "market", "selection", "reasoning", "risk", "probability"]
            }
          },
          historicalAnomalies: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2-3 rare, unique, or historical statistics and anomalies"
          }
        },
        required: ["headline", "caveats", "conservativeAngle", "highVarianceAngle", "historicalAnomalies"]
      }
    },
  });

  try {
    return JSON.parse(response.text || "{}");
  } catch (e) {
    console.error("Failed to parse analysis JSON", e);
    throw new Error("Failed to generate structured analysis.");
  }
}

export interface AutoStatsResponse {
  rawStats: string;
  insights: string[];
  playerStats: string[];
}

export async function autoGenerateStats(matchContext: string, markets: string[]): Promise<AutoStatsResponse> {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  const prompt = `
You are a football data scraper. Today's date is ${today}. Use Google Search to find the most recent football statistics (up to today's date) for the teams and key players involved in the following match:
Match Context: ${matchContext}

Focus specifically on stats relevant to these betting markets:
${markets.length > 0 ? markets.join(', ') : 'General match stats (goals, shots, corners, cards)'}

Provide:
1. A concise, raw data snapshot formatted as a list of facts.
2. 2-3 key stat insights (e.g. "High corners trend", "Cards-heavy fixture").
3. CRITICAL: A list of specific key player stats, heavily focusing on Shots on Target (SOT) averages or recent SOT logs for the top 3-4 attackers/midfielders of each team.

Return a JSON object with 'rawStats' (string), 'insights' (array of strings), and 'playerStats' (array of strings).
  `.trim();

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.2,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          rawStats: { type: Type.STRING, description: "Raw data snapshot formatted as a list of facts" },
          insights: { 
            type: Type.ARRAY, 
            items: { type: Type.STRING },
            description: "2-3 key stat insights"
          },
          playerStats: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "List of key player stats, heavily focusing on Shots on Target (SOT), goals, and assists."
          }
        },
        required: ["rawStats", "insights", "playerStats"]
      }
    },
  });

  try {
    return JSON.parse(response.text || '{"rawStats": "", "insights": [], "playerStats": []}');
  } catch (e) {
    console.error("Failed to parse stats JSON", e);
    return { rawStats: response.text || "No stats could be generated.", insights: [], playerStats: [] };
  }
}

export interface UpcomingMatch {
  label: string;
  matchContext: string;
  markets: string[];
  constraints: string;
  competition: string;
  datetime: string;
}

export async function fetchUpcomingMatches(query?: string): Promise<UpcomingMatch[]> {
  const currentIso = new Date().toISOString();
  const prompt = query 
    ? `Use Google Search to find up to 10 immediate upcoming football matches for: "${query}" (current time is ${currentIso}). Return them in the requested format. Ensure the datetime is strictly in ISO 8601 format.`
    : `Use Google Search to find 10 immediate upcoming football matches across major leagues (PL, La Liga, Serie A, Bundesliga, Ligue 1, MLS, etc.). The current date and time is ${currentIso}. Prioritize matches happening today. Return a list of these matches, including their precise kickoff datetime in ISO 8601 format. Keep the search fast and concise to improve response time.`;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.5,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            label: { type: Type.STRING, description: "Short label, e.g., 'UCL: RMA vs ARS'" },
            matchContext: { type: Type.STRING, description: "Full context, e.g., 'Real Madrid vs Arsenal, Champions League, March 11, 2026'" },
            competition: { type: Type.STRING, description: "Must be exactly one of: 'PL', 'Championship', 'La Liga', 'Serie A', 'Ligue 1', 'Bundesliga', 'Primeira Liga', 'Eredivisie', 'Pro League', 'Süper Lig', 'MLS', 'WCQ', 'Saudi Pro', 'Liga MX', 'Brasileirão', 'Primera División', 'UCL', 'UEL', or 'Other'. Note: Use 'Serie A' for Italy and 'Brasileirão' for Brazil." },
            datetime: { type: Type.STRING, description: "Exact kickoff date and time in ISO 8601 format, e.g., '2026-03-22T20:00:00Z'" },
            markets: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING }, 
              description: "3-4 suggested betting markets" 
            },
            constraints: { type: Type.STRING, description: "A short suggested constraint" }
          },
          required: ["label", "matchContext", "competition", "markets", "constraints", "datetime"]
        }
      }
    },
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    console.error("Failed to parse upcoming matches", e);
    return [];
  }
}

export interface SuggestedMarket {
  market: string;
  reason: string;
  keyPlayers: string[];
}

export async function suggestMarkets(matchContext: string): Promise<SuggestedMarket[]> {
  const prompt = `Based on the match context: "${matchContext}", suggest the top 4 most statistically relevant markets from this list: ['Player SOT', 'Player Goals', 'Player Assists', 'Cards', 'Fouls', 'Passes', 'Tackles', 'Corners', 'Team Goals', 'BTTS', 'Result', 'Shots', 'Offsides']. 
  
  CRITICAL: Always prioritize 'Player SOT' if data supports it.
  
  Use Google Search to collect key data for key players topping in those stats as suggested. Focus heavily on Shots on Target (SOT) averages and recent form.
  
  Return a JSON array of objects, each containing the 'market' name, a one-line 'reason', and an array of 'keyPlayers' (e.g. ["Saka (2.1 SOT/90, 3+ in last 4)", "Odegaard (1.5 SOT/90)"]). Provide at least 3-4 players for player-prop markets.`;
  
  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: prompt,
    config: {
      tools: [{ googleSearch: {} }],
      temperature: 0.3,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: { 
          type: Type.OBJECT,
          properties: {
            market: { type: Type.STRING },
            reason: { type: Type.STRING },
            keyPlayers: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: "List of key players topping the stats for this market, including their stat value"
            }
          },
          required: ["market", "reason", "keyPlayers"]
        }
      }
    }
  });

  try {
    return JSON.parse(response.text || "[]");
  } catch (e) {
    return [];
  }
}
