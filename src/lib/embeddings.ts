import { pipeline } from '@xenova/transformers';

// Global embedding pipeline instance
let embeddingPipeline: any = null;

export async function getEmbeddings(text: string): Promise<number[]> {
    try {
        // Lazy initialization of the pipeline
        if (!embeddingPipeline) {
            embeddingPipeline = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
        }
        
        // Generate embeddings
        const output = await embeddingPipeline(text.replace(/\n/g, " "), {
            pooling: 'mean',
            normalize: true,
        });
        
        // Convert to array and return
        return Array.from(output.data);
        
    } catch (error) {
        console.error("Error generating embeddings:", error);
        throw error;
    }
}
