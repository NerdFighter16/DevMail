import { handleGmailCallback } from '@/lib/gmail';
import { type NextRequest, NextResponse } from 'next/server';
import { waitUntil } from '@vercel/functions';
import axios from 'axios';

export const GET = async (req: NextRequest) => {
    try {
        const searchParams = req.nextUrl.searchParams;
        const code = searchParams.get('code');
        const state = searchParams.get('state');

        if (!code || !state) {
            return NextResponse.json({ error: 'Missing required parameters' }, { status: 400 });
        }

        //i want to log that this route was visited 
        // console.log('Gmail callback visited')
        // console.log(code)
        // console.log(state)

        const account = await handleGmailCallback(code, state);

        // Trigger initial sync in the background
        waitUntil(
            axios.post(`${process.env.NEXT_PUBLIC_URL}/api/initial-sync`, {
                accountId: account.id,
                userId: state
            }).catch(console.error)
        );

        return NextResponse.redirect(new URL('/mail', req.url));
    } catch (error) {
        console.error('Gmail callback error:', error);
        return NextResponse.json({ error: 'Failed to process Gmail callback' }, { status: 500 });
    }
};
