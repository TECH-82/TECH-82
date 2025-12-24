import { GoogleGenAI, Type } from "@google/genai";
import { ContentType, ExtractedBlock } from "../types";

// Initialize Gemini
// Note: We use the API key from process.env.API_KEY as per guidelines.
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const extractContentFromImage = async (
  imageBase64: string,
  mimeType: string
): Promise<ExtractedBlock[]> => {
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview", // Efficient for multimodal text tasks
      contents: {
        parts: [
          {
            inlineData: {
              data: imageBase64,
              mimeType: mimeType,
            },
          },
          {
            text: `Analyze this image and extract all text and tabular data. 
            Return a JSON array where each item represents a block of content found in the image, in reading order.
            
            Use the following schema for the items:
            - If it is a paragraph or heading, type="text" and provide the "text" field.
            - If it is a table, type="table" and provide a "rows" field which is a 2D array of strings (rows -> cells).
            
            Ensure Tamil text is extracted accurately in Unicode format.
            Do not include any other markdown, just the JSON.`,
          },
        ],
      },
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, enum: [ContentType.TEXT, ContentType.TABLE] },
              text: { type: Type.STRING, nullable: true },
              rows: { 
                type: Type.ARRAY, 
                items: { 
                  type: Type.ARRAY, 
                  items: { type: Type.STRING } 
                },
                nullable: true 
              },
            },
            required: ["type"],
          },
        },
      },
    });

    const textResponse = response.text;
    if (!textResponse) {
      throw new Error("No response from Gemini");
    }

    const data = JSON.parse(textResponse);
    
    // Add unique IDs to blocks for React keys
    return data.map((item: any) => ({
      ...item,
      id: crypto.randomUUID(),
    }));

  } catch (error) {
    console.error("Gemini Extraction Error:", error);
    throw error;
  }
};