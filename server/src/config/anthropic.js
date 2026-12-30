import Anthropic from '@anthropic-ai/sdk';
import { env } from './env.js';

let client;

export function createAnthropicClient() {
  if (!client) {
    client = new Anthropic({ apiKey: env.anthropicApiKey });
  }

  return client;
}