// 'use server';
"use server";

import { auth } from '@clerk/nextjs/server';
import { headers } from 'next/headers';
import { google } from 'googleapis';
import { db } from '@/server/db';

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    process.env.GOOGLE_REDIRECT_URI
);

export const getGmailAuthUrl = async () => {
    const { userId } = await auth();
    console.log(userId)
    if (!userId) throw new Error('User not found');

    const scopes = [
        'https://www.googleapis.com/auth/gmail.readonly',
        'https://www.googleapis.com/auth/gmail.send',
        'https://www.googleapis.com/auth/gmail.modify',
        'https://www.googleapis.com/auth/gmail.compose',
        'https://www.googleapis.com/auth/userinfo.email',
        'https://www.googleapis.com/auth/userinfo.profile'
    ];
    console.log(userId)
    return oauth2Client.generateAuthUrl({
        access_type: 'offline',
        scope: scopes,
        prompt: 'consent',
        state: userId
    });
};

export const handleGmailCallback = async (code: string, state: string) => {
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    // Get user info
    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const userInfo = await oauth2.userinfo.get();

    // Ensure user exists in the database before creating account
    let user = await db.user.findUnique({ where: { id: state } });
    if (!user) {
        // If user does not exist, create a new user record
        user = await db.user.create({
            data: {
                id: state,
                emailAdress: userInfo.data.email!,
                firstName: userInfo.data.given_name,
                lastName: userInfo.data.family_name,
                imageUrl: userInfo.data.picture,
            },
        });
    }

    // Store tokens in database
    const account = await db.account.create({
        data: {
            userId: state,
            access_token: tokens.access_token!,
            refresh_token: tokens.refresh_token!,
            emailAdress: userInfo.data.email!,
            name: userInfo.data.name!,
            token_expiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null
        }
    });

    return account;
};

export const getGmailClient = async (accountId: string) => {
    const account = await db.account.findUnique({
        where: { id: accountId }
    });

    if (!account) throw new Error('Account not found');

    oauth2Client.setCredentials({
        access_token: account.access_token,
        refresh_token: account.refresh_token
    });

    return google.gmail({ version: 'v1', auth: oauth2Client });
};