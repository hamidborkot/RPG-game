import { GoogleGenAI } from "@google/genai";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

export const generateFlavorText = async (prompt: string): Promise<string | null> => {
  const ai = getClient();
  if (!ai) return null;

  try {
    const model = ai.models;
    const response = await model.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        // Updated instructions for "Real life feelings"
        systemInstruction: "You are a narrator for a gritty, immersive dark fantasy RPG. Focus on SENSORY details (smell, sound, physical sensation, lighting). Describe the weight of weapons, the sting of wounds, and the emotional toll of battle. Keep it concise (max 2 sentences). Avoid generic fantasy tropes.",
        thinkingConfig: { thinkingBudget: 0 } 
      }
    });

    return response.text.trim();
  } catch (error) {
    console.error("Gemini API Error:", error);
    return null;
  }
};

export const getEncounterDescription = async (enemyName: string, timeOfDay: string): Promise<string> => {
    const fallback = `A ${enemyName} emerges from the gloom.`;
    const result = await generateFlavorText(`Describe a hostile encounter with a ${enemyName} during ${timeOfDay}. Focus on the fear or tension.`);
    return result || fallback;
};

export const getVictoryDescription = async (enemyName: string): Promise<string> => {
    const fallback = `The ${enemyName} falls defeated. You breathe a sigh of relief.`;
    const result = await generateFlavorText(`Describe the player killing a ${enemyName} in a visceral, realistic way. Focus on the physical exhaustion of victory.`);
    return result || fallback;
};

export const getRestDescription = async (timeOfDay: string): Promise<string> => {
    const fallback = "You take a moment to bind your wounds and catch your breath.";
    const result = await generateFlavorText(`Describe an adventurer resting during ${timeOfDay}. Focus on the physical relief, the cold air, or the ache in their muscles.`);
    return result || fallback;
};