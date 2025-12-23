import { GoogleGenAI, Modality } from "@google/genai";
import { ChatMessage } from "../types";

const apiKey = process.env.API_KEY;
let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
}

export type ChatMode = 'fast' | 'think' | 'search' | 'maps';

export const sendMessageToGemini = async (
  history: ChatMessage[],
  newMessage: string,
  mode: ChatMode = 'fast'
): Promise<{ text: string; grounding?: any }> => {
  if (!ai) {
    console.error("API Key not found");
    return { text: "عذراً، لم يتم تكوين مفتاح API الخاص بالذكاء الاصطناعي." };
  }

  try {
    let model = "gemini-2.5-flash-lite"; // Default Fast
    let config: any = {
      systemInstruction: `
        You are an expert financial advisor specializing in GCC (Gulf Cooperation Council) pension laws and financial regulations.
        Tone: Professional, encouraging, and authoritative yet accessible.
        Language: Arabic.
        If using tools (Search/Maps), use the retrieved information to answer the user's question specifically.
      `
    };

    if (mode === 'think') {
      model = "gemini-3-pro-preview";
      config.thinkingConfig = { thinkingBudget: 32768 };
    } else if (mode === 'search') {
      model = "gemini-3-flash-preview";
      config.tools = [{ googleSearch: {} }];
    } else if (mode === 'maps') {
      model = "gemini-2.5-flash";
      config.tools = [{ googleMaps: {} }];
    }

    const chat = ai.chats.create({
      model: model,
      config: config,
      history: history.filter(h => h.role !== 'system').map(h => ({
        role: h.role === 'ai' ? 'model' : 'user',
        parts: [{ text: h.text }],
      })),
    });

    const response = await chat.sendMessage({
      message: newMessage
    });

    // Extract grounding metadata if available
    const grounding = response.candidates?.[0]?.groundingMetadata;

    return { 
      text: response.text || "عذراً، لم أتمكن من معالجة طلبك حالياً.",
      grounding: grounding
    };

  } catch (error) {
    console.error("Gemini API Error:", error);
    return { text: "حدث خطأ أثناء الاتصال بالمستشار الذكي. يرجى المحاولة لاحقاً." };
  }
};

// TTS Function
export const generateSpeech = async (text: string): Promise<string | null> => {
  if (!ai) return null;
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
        },
      },
    });
    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || null;
  } catch (e) {
    console.error("TTS Error", e);
    return null;
  }
}

// Accessor for Live API usage in App.tsx
export const getGeminiClient = () => ai;
