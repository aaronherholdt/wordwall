import { GoogleGenAI, Type } from "@google/genai";
import { Difficulty, LevelData } from "../types";
import { DIFFICULTY_CONFIG } from "../constants";

const getClient = () => {
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    console.error("API Key not found");
    return null;
  }
  return new GoogleGenAI({ apiKey });
};

export const generateLevel = async (difficulty: Difficulty): Promise<LevelData | null> => {
  const ai = getClient();
  if (!ai) return null;

  const config = DIFFICULTY_CONFIG[difficulty];

  try {
    // 1. Generate Text Content
    const textResponse = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: config.prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            word: { type: Type.STRING },
            sentence: { type: Type.STRING },
            imagePrompt: { type: Type.STRING, description: "A simple, child-friendly, colorful description of the scene for an image generator." }
          },
          required: ["word", "sentence", "imagePrompt"]
        }
      }
    });

    const textData = JSON.parse(textResponse.text || "{}");
    if (!textData.word || !textData.sentence) throw new Error("Invalid text generation");

    // 2. Generate Image
    // Using gemini-2.5-flash-image for visual generation as requested
    const imageResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: [
          { text: `Draw a cute, colorful, high-quality, cartoon style illustration for children: ${textData.imagePrompt}. Ensure it is simple and clear.` }
        ]
      },
      config: {
        // Nano Banana models use 'responseMimeType' mainly for text/json but here we want the image bytes in the response parts
        // The prompt guides the output.
      }
    });

    let imageData = "";
    // Check parts for image
    if (imageResponse.candidates && imageResponse.candidates[0].content.parts) {
      for (const part of imageResponse.candidates[0].content.parts) {
        if (part.inlineData && part.inlineData.data) {
          imageData = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }
    }

    // Fallback if no image generated (rare but possible with some prompts/models)
    if (!imageData) {
       // Just use a placeholder if generation fails to avoid breaking game flow
       imageData = "https://picsum.photos/800/600";
    }

    return {
      sentence: textData.sentence,
      missingWord: textData.word.toUpperCase(),
      imagePrompt: textData.imagePrompt,
      imageData: imageData
    };

  } catch (error) {
    console.error("Gemini Generation Error:", error);
    // Fallback level
    return {
      sentence: "The ___ sat on the mat.",
      missingWord: "CAT",
      imagePrompt: "A cat on a mat",
      imageData: "https://picsum.photos/seed/cat/800/600"
    };
  }
};