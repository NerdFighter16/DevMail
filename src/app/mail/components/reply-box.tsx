import React from 'react'
import EmailEditor from './email-editor'
import useThreads from '@/hooks/use-threads'
import { useThread } from '@/hooks/use-thread'
import { useMutation } from '@tanstack/react-query'
import { apiClient } from '@/lib/api'
import { toast } from 'sonner'

const ReplyBox = () => {
    const [threadId] = useThread()
    const { accountId, account, threads } = useThreads()
    const thread = threads?.find(t => t.id === threadId)

    React.useEffect(() => {
        if (threadId) {
            setReplyType('reply')
        }
    }, [threadId])

    const [replyType, setReplyType] = React.useState<'reply' | 'replyAll'>('reply')

    const replyDetails = React.useMemo(() => {
        if (!thread || !account) return null;

        const isSentThread = thread.emails.every(email => email.from.address === account.emailAdress);
        
        let targetEmail;

        if (isSentThread) {
            const targetEmail = thread.emails[thread.emails.length - 1] as any;
            if (!targetEmail) return null;
            return {
                to: targetEmail.to.map((to: any) => ({ name: to.name, address: to.address })),
                cc: targetEmail.cc.map((cc: any) => ({ name: cc.name, address: cc.address })),
                from: { name: account.name, address: account.emailAdress },
                subject: targetEmail.subject.startsWith('Re:') ? targetEmail.subject : `Re: ${targetEmail.subject}`,
                inReplyTo: targetEmail.internetMessageId,
            };
        } else {
            const lastExternalEmail = [...thread.emails]
                .reverse()
                .find(email => email.from.address !== account.emailAdress) as any;

            if (!lastExternalEmail) return null;

            const allRecipients = new Set([
                ...thread.emails.flatMap(e => [
                    e.from,
                    ...e.to,
                    ...e.cc,
                ]).map(r => r.address),
            ]);

            if (replyType === 'reply') {
                return {
                    to: [{ name: lastExternalEmail.from.name, address: lastExternalEmail.from.address }],
                    cc: [],
                    from: { name: account.name, address: account.emailAdress },
                    subject: lastExternalEmail.subject.startsWith('Re:') ? lastExternalEmail.subject : `Re: ${lastExternalEmail.subject}`,
                    inReplyTo: lastExternalEmail.internetMessageId,
                };
            } else if (replyType === 'replyAll') {
                const toRecipients = Array.from(allRecipients).filter(addr => addr !== account.emailAdress && addr !== lastExternalEmail.from.address);
                const ccRecipients = thread.emails.flatMap(e => e.cc);

                return {
                    to: [
                        { name: lastExternalEmail.from.name, address: lastExternalEmail.from.address },
                        ...toRecipients.map(addr => ({ name: '', address: addr }))
                    ],
                    cc: ccRecipients.map(cc => ({ name: cc.name, address: cc.address })),
                    from: { name: account.name, address: account.emailAdress },
                    subject: lastExternalEmail.subject.startsWith('Re:') ? lastExternalEmail.subject : `Re: ${lastExternalEmail.subject}`,
                    inReplyTo: lastExternalEmail.internetMessageId,
                };
            }
        }
        return null;
    }, [thread, account, replyType]);

    if (!replyDetails) return null;
    return <Component replyDetails={replyDetails} accountId={accountId!} threadId={threadId!} />
}

const Component = ({ replyDetails, accountId, threadId }: {
    replyDetails: {
        to: { name: string | null; address: string }[];
        cc: { name: string | null; address: string }[];
        from: { name: string; address: string };
        subject: string;
        inReplyTo: string | null;
    },
    accountId: string,
    threadId: string
}) => {
    React.useEffect(() => {
        setSubject(replyDetails.subject.startsWith('Re:') ? replyDetails.subject : `Re: ${replyDetails.subject}`)
        setToValues(replyDetails.to.map(to => ({ label: to.address ?? to.name, value: to.address })))
        setCcValues(replyDetails.cc.map(cc => ({ label: cc.address ?? cc.name, value: cc.address })))
    }, [replyDetails])

    const [subject, setSubject] = React.useState(() =>
        replyDetails.subject.startsWith('Re:') ? replyDetails.subject : `Re: ${replyDetails.subject}`
    );

    const [toValues, setToValues] = React.useState(() =>
        replyDetails.to.map(to => ({ label: to.address ?? to.name, value: to.address }))
    );

    const [ccValues, setCcValues] = React.useState(() =>
        replyDetails.cc.map(cc => ({ label: cc.address ?? cc.name, value: cc.address }))
    )

    const sendEmail = useMutation({ mutationFn: apiClient.account.sendEmail });
    const handleSend = async (value: string) => {
        if (!replyDetails || !accountId || !threadId) return;
        sendEmail.mutate({
            accountId,
            threadId,
            body: value,
            subject,
            from: replyDetails.from,
            to: replyDetails.to.map(to => ({ name: to.name ?? to.address, address: to.address })),
            cc: replyDetails.cc.map(cc => ({ name: cc.name ?? cc.address, address: cc.address })),
            replyTo: [replyDetails.from],
            inReplyTo: replyDetails.inReplyTo
        }, {
            onSuccess: () => {
                toast.success("Email sent")
            },
            onError: (error) => {
                console.log("Error", error)
                toast.error("Error sending email")
            }
        })
    }

    return (
        <EmailEditor
            toValues={toValues}
            ccValues={ccValues}
            setToValues={setToValues}
            setCcValues={setCcValues}
            subject={subject}
            setSubject={setSubject}
            to={toValues.map(to => to.value)}
            handleSend={handleSend}
            isSending={sendEmail.isPending}
            isInline={true}
        />
    )
}

export default ReplyBox