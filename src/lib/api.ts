import axios from 'axios';
import type { Prisma } from "@prisma/client";
import type { EmailAddress } from './types';

export type Account = {
    id: string;
    emailAdress: string;
    name: string;
};

export type ThreadWithEmails = Prisma.ThreadGetPayload<{
    include: {
        emails: {
            select: {
                from: true,
                to: true,
                cc: true,
                bcc: true,
                body: true,
                bodySnippet: true,
                emailLabel: true,
                subject: true,
                sysLabels: true,
                id: true,
                sentAt: true
            }
        }
    }
}>;

export const apiClient = {
    account: {
        getAccounts: async (): Promise<Account[]> => {
            const { data } = await axios.post('/api/account/getAccounts');
            return data;
        },
        getNumThreads: async (payload: { accountId: string; tab: string }): Promise<number> => {
            const { data } = await axios.post('/api/account/getNumThreads', payload);
            return data;
        },
        getThreads: async (payload: { accountId: string; tab: string; done: boolean }): Promise<ThreadWithEmails[]> => {
            const { data } = await axios.post('/api/account/getThreads', payload);
            return data;
        },
        syncAccount: async (payload: { accountId: string }): Promise<{ success: boolean }> => {
            const { data } = await axios.post('/api/account/syncAccount', payload);
            return data;
        },
        getEmailSuggestions: async (payload: { accountId: string }): Promise<{ address: string; name: string }[]> => {
            const { data } = await axios.post('/api/account/getEmailSuggestions', payload);
            return data;
        },
        sendEmail: async (payload: {
            accountId: string;
            from: EmailAddress;
            to: EmailAddress[];
            cc?: EmailAddress[];
            replyTo?: EmailAddress[];
            bcc?: EmailAddress[];
            subject?: string;
            body?: string;
            threadId?: string;
            inReplyTo?: string;
        }): Promise<{ success: boolean }> => {
            const { data } = await axios.post('/api/account/sendEmail', payload);
            return data;
        },
        searchEmails: async (payload: { accountId: string; query: string; limit?: number }): Promise<any> => {
            const { data } = await axios.post('/api/account/searchEmails', payload);
            return data;
        }
    }
};
