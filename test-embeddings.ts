import { getEmbeddings } from '@/lib/embeddings';

async function testEmbeddings() {
    const testText = "This is a test email about machine learning and AI";
    const embeddings = await getEmbeddings(testText);
    console.log(`Generated ${embeddings.length} dimensional embedding`);
    console.log(`First 5 values:`, embeddings.slice(0, 5));
}

testEmbeddings().catch(console.error);