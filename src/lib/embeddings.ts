import { CohereClient } from 'cohere-ai';

const cohere = new CohereClient({
    token: process.env.COHERE_API_KEY as string,
});

export async function getEmbeddingsBatch(texts: string[]) {
    try {
        // Clean up texts by removing newline characters
        const cleanTexts = texts.map(text => text.replace(/\n/g, " "));
        
        const response = await cohere.embed({
            texts: cleanTexts,
            model: 'embed-english-v3.0',
            inputType: 'search_document',
        });
        
        // In v7, response.embeddings is a 2D array of floats
        return response.embeddings as number[][];
        
    } catch (error) {
        console.error("Error generating embeddings batch via Cohere:", error);
        throw error; // Re-throw to be caught by sync logic
    }
}
