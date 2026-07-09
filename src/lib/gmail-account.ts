import { google } from 'googleapis';
import { db } from '@/server/db';
import type { EmailMessage, EmailAddress, EmailAttachment } from '@/lib/types';
import { syncEmailsToDatabase } from './sync-to-db';
import { pruneOldEmails } from './prune-emails';

class GmailAccount {
    private token: string;
    private refreshToken: string;
    private accountId: string;

    constructor(token: string, refreshToken: string, accountId: string) {
        this.token = token;
        this.refreshToken = refreshToken;
        this.accountId = accountId;
    };

    private getGmailClient() {
        const oauth2Client = new google.auth.OAuth2(
            process.env.GOOGLE_CLIENT_ID,
            process.env.GOOGLE_CLIENT_SECRET,
            process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}/api/gmail/callback` : process.env.GOOGLE_REDIRECT_URI
        );

        oauth2Client.setCredentials({
            access_token: this.token,
            refresh_token: this.refreshToken
        });

        // Set up token refresh handler
        oauth2Client.on('tokens', async (tokens) => {
            if (tokens.refresh_token) {
                // Store the new refresh token
                this.refreshToken = tokens.refresh_token;

                // Update the token in the database
                try {
                    await db.account.update({
                        where: { id: this.accountId },
                        data: {
                            access_token: tokens.access_token ?? undefined,
                            refresh_token: tokens.refresh_token,
                            token_expiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null
                        }
                    });

                    // Update the current token
                    this.token = tokens.access_token ?? this.token;
                } catch (error) {
                    console.error('Failed to update tokens in database:', error);
                }
            } else if (tokens.access_token) {
                // Only access token was refreshed
                this.token = tokens.access_token;

                try {
                    await db.account.update({
                        where: { id: this.accountId },
                        data: {
                            access_token: tokens.access_token,
                            token_expiry: tokens.expiry_date ? new Date(tokens.expiry_date) : null
                        }
                    });
                } catch (error) {
                    console.error('Failed to update access token in database:', error);
                }
            }
        });

        return google.gmail({ version: 'v1', auth: oauth2Client });
    }

    private parseEmailAddress(emailStr: string): EmailAddress {
        const matches = emailStr.match(/^(?:([^<]*)<)?([^>]+)>?$/);
        if (matches) {
            return {
                name: matches[1]?.trim(),
                address: matches[2]?.trim() ?? emailStr.trim(),
                raw: emailStr
            };
        }
        return { address: emailStr.trim() };
    }

    private parseEmailAddresses(emailStr: string): EmailAddress[] {
        if (!emailStr) return [];
        return emailStr.split(',').map(addr => this.parseEmailAddress(addr.trim()));
    }

    async syncEmails() {
        const account = await db.account.findUnique({
            where: { id: this.accountId }
        });
        if (!account) throw new Error("Invalid token");

        const gmail = this.getGmailClient();

        try {
            const response = await gmail.users.messages.list({
                userId: 'me',
                maxResults: 10,
                q: 'newer_than:2d'
            });

            const messages = response.data.messages || [];
            const allEmails: EmailMessage[] = [];

            for (const message of messages) {
                try {
                    const email = await gmail.users.messages.get({
                        userId: 'me',
                        id: message.id!,
                        format: 'full'
                    });

                    const headers = email.data.payload?.headers || [];
                    const getHeader = (name: string) => headers.find(h => h.name === name)?.value || '';

                    const date = new Date(getHeader('Date'));
                    const emailMessage: EmailMessage = {
                        id: email.data.id!,
                        threadId: email.data.threadId!,
                        createdTime: date.toISOString(),
                        lastModifiedTime: date.toISOString(),
                        sentAt: date.toISOString(),
                        receivedAt: date.toISOString(),
                        internetMessageId: getHeader('Message-ID'),
                        subject: getHeader('Subject'),
                        sysLabels: this.mapGmailLabels(email.data.labelIds || []),
                        keywords: [],
                        sysClassifications: [],
                        sensitivity: 'normal',
                        from: this.parseEmailAddress(getHeader('From')),
                        to: this.parseEmailAddresses(getHeader('To')),
                        cc: this.parseEmailAddresses(getHeader('Cc')),
                        bcc: this.parseEmailAddresses(getHeader('Bcc')),
                        replyTo: this.parseEmailAddresses(getHeader('Reply-To')),
                        hasAttachments: email.data.payload?.parts?.some(p => p.filename && p.filename.length > 0) || false,
                        body: this.getEmailBody(email.data),
                        bodySnippet: email.data.snippet || '',
                        attachments: this.getAttachments(email.data.payload?.parts || []),
                        inReplyTo: getHeader('In-Reply-To'),
                        references: getHeader('References'),
                        internetHeaders: headers.map(h => ({ name: h.name || '', value: h.value || '' })),
                        nativeProperties: {},
                        omitted: []
                    };

                    allEmails.push(emailMessage);
                } catch (error: any) {
                    console.error(`Error fetching message ${message.id}:`, error);
                    // Skip this message and continue with others
                    continue;
                }
            }

            // Log only sent emails
            // const sentEmails = allEmails.filter(email => email.sysLabels.includes('sent'));
            // console.log(`[SYNC] Found ${sentEmails.length} sent emails:`);
            // sentEmails.forEach((email, index) => {
            //     console.log(`[SENT_EMAIL_${index + 1}] ID: ${email.id}, Subject: "${email.subject}", Thread: ${email.threadId}, Date: ${email.sentAt}`);
            // });

            ////////////
            try {
                await syncEmailsToDatabase(allEmails, account.id);
                // After syncing, prune old emails to save space (older than 5 days)
                await pruneOldEmails(account.id, 3);
            } catch (error) {
                console.error('Error syncing emails to database:', error);
            }
        } catch (error: any) {
            // Check specifically for invalid_grant errors
            if (error.message?.includes('invalid_grant')) {
                console.error('OAuth token error - invalid_grant. User may need to re-authenticate.');
                throw new Error('Authentication expired. Please reconnect your Gmail account.');
            }
            console.error('Error syncing emails:', error);
            throw error;
        }
    }

    private mapGmailLabels(labels: string[]): EmailMessage['sysLabels'] {
        const labelMap: Record<string, EmailMessage['sysLabels'][number]> = {
            'INBOX': 'inbox',
            'SENT': 'sent',
            'DRAFT': 'draft',
            'TRASH': 'trash',
            'SPAM': 'junk',
            'STARRED': 'flagged',
            'IMPORTANT': 'important',
            'UNREAD': 'unread'
        };

        return labels.map(label => labelMap[label]).filter((label): label is EmailMessage['sysLabels'][number] => !!label);
    }

    private getEmailBody(message: any): string {
        const payload = message.payload;
        if (!payload) return '';

        if (payload.body?.data) {
            return Buffer.from(payload.body.data, 'base64').toString();
        }

        if (payload.parts) {
            for (const part of payload.parts) {
                if (part.mimeType === 'text/html' && part.body?.data) {
                    return Buffer.from(part.body.data, 'base64').toString();
                }
            }
            for (const part of payload.parts) {
                if (part.mimeType === 'text/plain' && part.body?.data) {
                    return Buffer.from(part.body.data, 'base64').toString();
                }
            }
        }

        return '';
    }

    private getAttachments(parts: any[]): EmailAttachment[] {
        const attachments: EmailAttachment[] = [];
        for (const part of parts) {
            if (part.filename && part.filename.length > 0) {
                attachments.push({
                    id: part.partId || '',
                    name: part.filename,
                    mimeType: part.mimeType || 'application/octet-stream',
                    size: parseInt(part.body?.size || '0'),
                    inline: part.headers?.some((h: any) => h.name === 'Content-Disposition' && h.value?.includes('inline')) || false,
                    contentId: part.headers?.find((h: any) => h.name === 'Content-ID')?.value,
                    contentLocation: part.headers?.find((h: any) => h.name === 'Content-Location')?.value
                });
            }
            if (part.parts) {
                attachments.push(...this.getAttachments(part.parts));
            }
        }
        return attachments;
    }

    async sendEmail({ to, from, cc, bcc, subject, body, threadId, inReplyTo, replyTo }: {
        to: EmailAddress[];
        from: EmailAddress;
        cc?: EmailAddress[];
        bcc?: EmailAddress[];
        replyTo?: EmailAddress[];
        subject: string;
        body: string;
        threadId?: string;
        inReplyTo?: string;
    }) {
        try {
            const gmail = this.getGmailClient();

            const createEmail = () => {
                const emailLines: string[] = [];
                emailLines.push(`From: ${from.name ? `${from.name} <${from.address}>` : from.address}`);
                emailLines.push(`To: ${to.map(t => t.name ? `${t.name} <${t.address}>` : t.address).join(', ')}`);
                if (cc?.length) {
                    emailLines.push(`Cc: ${cc.map(c => c.name ? `${c.name} <${c.address}>` : c.address).join(', ')}`);
                }
                if (bcc?.length) {
                    emailLines.push(`Bcc: ${bcc.map(b => b.name ? `${b.name} <${b.address}>` : b.address).join(', ')}`);
                }
                if (replyTo?.length) {
                    emailLines.push(`Reply-To: ${replyTo.map(r => r.name ? `${r.name} <${r.address}>` : r.address).join(', ')}`);
                }
                if (inReplyTo) {
                    emailLines.push(`In-Reply-To: ${inReplyTo}`);
                    emailLines.push(`References: ${inReplyTo}`);
                }
                emailLines.push(`Subject: ${subject}`);
                emailLines.push('MIME-Version: 1.0');
                emailLines.push('Content-Type: text/html; charset=utf-8');
                emailLines.push('');
                emailLines.push(body);

                return Buffer.from(emailLines.join('\r\n')).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
            };

            const raw = createEmail();

            try {
                await gmail.users.messages.send({
                    userId: 'me',
                    requestBody: {
                        raw,
                        threadId
                    }
                });
            } catch (error: any) {
                // Check specifically for invalid_grant errors
                if (error.message?.includes('invalid_grant')) {
                    console.error('OAuth token error - invalid_grant. User may need to re-authenticate.');
                    throw new Error('Authentication expired. Please reconnect your Gmail account.');
                }
                throw error;
            }
        } catch (error) {
            console.error('Error sending email:', error);
            throw error; // Re-throw the error so the caller knows something went wrong
        }
    }
}

export default GmailAccount;