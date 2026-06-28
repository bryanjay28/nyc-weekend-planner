import OpenAI from 'openai';
import { tavily } from '@tavily/core';

export const llm = new OpenAI({
  apiKey: process.env.GROQ_API_KEY,
  baseURL: 'https://api.groq.com/openai/v1',
});

export const tvly = tavily({ apiKey: process.env.TAVILY_API_KEY! });

export const MODEL = 'llama-3.3-70b-versatile';

export async function chatCompletion(
  system: string,
  messages: { role: 'user' | 'assistant'; content: string }[],
  maxTokens = 1024
): Promise<string> {
  const response = await llm.chat.completions.create({
    model: MODEL,
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: system },
      ...messages,
    ],
  });
  return response.choices[0]?.message?.content ?? '';
}

export function parseJSON<T = Record<string, unknown>>(raw: string): T {
  return JSON.parse(raw.replace(/```json|```/g, '').trim());
}
