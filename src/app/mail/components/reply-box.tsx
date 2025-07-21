import React from 'react'
import EmailEditor from './email-editor'
import useThreads from '@/hooks/use-threads'
import { useThread } from '@/hooks/use-thread'
import { api, type RouterOutputs } from '@/trpc/react'
import { toast } from 'sonner'

const ReplyBox = () => {
    const [threadId] = useThread()
    const { accountId } = useThreads()
    const { data: replyDetails } = api.account.getReplyDetails.useQuery({
        accountId: accountId,
        threadId: threadId || '',
        replyType: 'reply'
    })
    if (!replyDetails) return null;
    return <Component replyDetails={replyDetails} />



    // return (
    //     <div>
    //         <EmailEditor />
    //     </div>
    // )
}

const Component = ({ replyDetails }: { replyDetails: NonNullable<RouterOutputs['account']['getReplyDetails']> }) => {
    const [threadId] = useThread()
    const { accountId } = useThreads()


    const [subject, setSubject] = React.useState(replyDetails.subject.startsWith('Re:') ? replyDetails.subject : `Re: ${replyDetails.subject}`);

    const [toValues, setToValues] = React.useState<{ label: string, value: string }[]>(replyDetails.to.map(to => ({ label: to.address ?? to.name, value: to.address })) || [])
    const [ccValues, setCcValues] = React.useState<{ label: string, value: string }[]>(replyDetails.cc.map(cc => ({ label: cc.address ?? cc.name, value: cc.address })) || [])

    React.useEffect(() => {
        if (!replyDetails || !threadId) return;

        if (!replyDetails.subject.startsWith('Re:')) {
            setSubject(`Re: ${replyDetails.subject}`)
        }
        setToValues(replyDetails.to.map(to => ({ label: to.address ?? to.name, value: to.address })))
        setCcValues(replyDetails.cc.map(cc => ({ label: cc.address ?? cc.name, value: cc.address })))

    }, [replyDetails, threadId])

    console.log(replyDetails)

    const sendEmail = api.account.sendEmail.useMutation();
    const handleSend = async (value: string) => {
        if (!replyDetails) return;
        sendEmail.mutate({
            accountId,
            threadId: threadId ?? undefined,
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
                // editor?.commands.clearContent()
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

            setToValues={(values) => {
                setToValues(values)
            }}
            setCcValues={(values) => {
                setCcValues(values)
            }}

            subject={subject}
            setSubject={setSubject}
            to={toValues.map(to => to.value)}
            handleSend={handleSend}
            isSending={sendEmail.isPending}
        />
    )
}

export default ReplyBox