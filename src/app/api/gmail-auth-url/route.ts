import { getGmailAuthUrl } from '@/lib/gmail';
import { NextResponse } from 'next/server';

export async function GET() {
    try {
        const authUrl = await getGmailAuthUrl();
        return NextResponse.json({ url: authUrl });
    } catch (error) {
        console.error('Error generating Gmail auth URL:', error);
        return NextResponse.json({ error: 'Failed to generate auth URL' }, { status: 500 });
    }
}