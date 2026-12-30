import { handleTtsRequest, type MinimalRequest, type MinimalResponse } from '../server/ttsHandler.ts';

export default async function handler(req: MinimalRequest, res: MinimalResponse): Promise<void> {
  await handleTtsRequest(req, res);
}
