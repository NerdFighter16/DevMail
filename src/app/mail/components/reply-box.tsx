import React from 'react'
import EmailEditor from './email-editor'
import useThreads from '@/hooks/use-threads'
import { useThread } from '@/hooks/use-thread'
import { api, type RouterOutputs } from '@/trpc/react'
import { toast } from 'sonner'

const ReplyBox = () => {
    const [threadId] = useThread()
    const { accountId } = useThreads()

    const { data: replyDetails, error } = api.account.getReplyDetails.useQuery(
        {
            accountId: accountId!,
            threadId: threadId!,
            replyType: 'reply'
        },
        {
            enabled: Boolean(accountId && threadId)
        }
    )

    if (error) {
        console.error("Error loading reply details:", error);
        return null;
    }

    if (!replyDetails) return null;
    return <Component replyDetails={replyDetails} accountId={accountId!} threadId={threadId!} />
}

const Component = ({ replyDetails, accountId, threadId }: {
    replyDetails: NonNullable<RouterOutputs['account']['getReplyDetails']>,
    accountId: string,
    threadId: string
}) => {
    // Use functional initial state to prevent re-computation
    const [subject, setSubject] = React.useState(() =>
        replyDetails.subject.startsWith('Re:') ? replyDetails.subject : `Re: ${replyDetails.subject}`
    );

    const [toValues, setToValues] = React.useState(() =>
        replyDetails.to.map(to => ({ label: to.address ?? to.name, value: to.address }))
    );

    const [ccValues, setCcValues] = React.useState(() =>
        replyDetails.cc.map(cc => ({ label: cc.address ?? cc.name, value: cc.address }))
    )

    const sendEmail = api.account.sendEmail.useMutation();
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