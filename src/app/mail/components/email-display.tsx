'use client'
import Avatar from 'react-avatar';
import { Letter } from 'react-letter';

import React from 'react'
import { useLocalStorage } from 'usehooks-ts'
import useThreads from '@/hooks/use-threads';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

type Props = {
    email: {
        id: string;
        from: { name?: string | null; address: string };
        to: { name?: string | null; address: string }[];
        cc: { name?: string | null; address: string }[];
        bcc: { name?: string | null; address: string }[];
        subject: string;
        body: string;
        bodySnippet: string;
        sentAt: Date;
    }
}

const EmailDisplay = ({ email }: Props) => {
    const { account } = useThreads()
    const letterRef = React.useRef<HTMLDivElement>(null);

    React.useEffect(() => {
        if (letterRef.current) {
            const gmailQuote = letterRef.current.querySelector('div[class*="_gmail_quote"]');
            if (gmailQuote) {
                gmailQuote.innerHTML = '';
            }
        }
    }, [email]);

    const isMe = account?.emailAdress === email.from.address

    const formatRecipients = (recipients: { name?: string | null; address: string }[]) => {
        return recipients.map(r => r.name ? `${r.name} <${r.address}>` : r.address).join(', ');
    };

    return (
        <div className={cn('border rounded-md p-4 cursor-pointer transition-all  hover:translate-x-2', {
            'border-l-gray-900 border-l-4': isMe
        })} ref={letterRef}>
            <div className="flex items-center justify-between gap-2">
                <div className='flex items-center gap-2'>
                    {!isMe && <Avatar name={email.from.name ?? email.from.address} email={email.from.address} size='35' textSizeRatio={2} round={true} />}
                    <span className='font-medium'>
                        {isMe ? 'Me' : email.from.address}
                    </span>
                </div>
                <p className='text-xs text-muted-foreground'>
                    {formatDistanceToNow(email.sentAt ?? new Date(), {
                        addSuffix: true,
                    })}
                </p>
            </div>

            {/* Show recipients for sent emails */}
            {isMe && (
                <div className="mt-2 text-sm text-gray-600">
                    <div>
                        <span className="font-medium">To:</span> {formatRecipients(email.to)}
                    </div>
                    {email.cc && email.cc.length > 0 && (
                        <div>
                            <span className="font-medium">Cc:</span> {formatRecipients(email.cc)}
                        </div>
                    )}
                    {email.bcc && email.bcc.length > 0 && (
                        <div>
                            <span className="font-medium">Bcc:</span> {formatRecipients(email.bcc)}
                        </div>
                    )}
                </div>
            )}

            {/* Show sender for received emails */}
            {!isMe && (
                <div className="mt-2 text-sm text-gray-600">
                    <div>
                        <span className="font-medium">From:</span> {email.from.name ? `${email.from.name} <${email.from.address}>` : email.from.address}
                    </div>
                </div>
            )}

            <div className="h-4"></div>
            <Letter className='bg-white rounded-md text-black' html={email?.body ?? ""} />
        </div>
    )
}

export default EmailDisplay