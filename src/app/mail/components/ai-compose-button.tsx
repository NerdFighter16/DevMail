// 'use client'
// import { Button } from "@/components/ui/button"
// import {
//     Dialog,
//     DialogContent,
//     DialogDescription,
//     DialogHeader,
//     DialogTitle,
//     DialogTrigger,
// } from "@/components/ui/dialog"

// import React from 'react'
// import { generateEmail } from "./action2"
// import { readStreamableValue } from "ai/rsc"
// import { Bot } from "lucide-react"
// import { Input } from "@/components/ui/input"
// import { Textarea } from "@/components/ui/textarea"
// import useThreads from '@/hooks/use-threads'
// import { useThread } from '@/hooks/use-thread'
// // import { turndown } from '@/lib/turndown'

// type Props = {
//     onGenerate: (value: string) => void
//     isComposing?: boolean
// }

// const AIComposeButton = (props: Props) => {
//     const [prompt, setPrompt] = React.useState('')
//     const [open, setOpen] = React.useState(false)
//     const { account, threads } = useThreads()
//     const [threadId] = useThread();
//     const thread = threads?.find(t => t.id === threadId)
//     // const aiGenerate = async (prompt: string) => {
//     //     let context: string | undefined = ''
//     //     // if (!props.isComposing) {
//     //     //     context = thread?.emails.map(m => `Subject: ${m.subject}\nFrom: ${m.from.address}\n\n${turndown.turndown(m.body ?? m.bodySnippet ?? '')}`).join('\n')
//     //     // }

//     //     const { output } = await generateEmail(context + `\n\nMy name is: ${account?.name}`, prompt)
//     //     // console.log(output)
//     //     for await (const token of readStreamableValue(output)) {
//     //         console.log("something is happening")
//     //         console.log(token)
//     //         if (token) {
//     //             props.onGenerate(token);
//     //         }
//     //     }

//     // }
//     const aiGenerate = async (prompt: string) => {
//         let context: string = '';

//         // Optional: Build context from previous thread if needed
//         // if (!props.isComposing) {
//         //   context = thread?.emails
//         //     .map(m => `Subject: ${m.subject}\nFrom: ${m.from.address}\n\n${turndown.turndown(m.body ?? m.bodySnippet ?? '')}`)
//         //     .join('\n');
//         // }

//         // 👇 Just call the server action (returns full string now)
//         const output = await generateEmail(context + `\n\nMy name is: ${account?.name}`, prompt);
//         console.log("THIS IS OUTPUT", output)

//         // ✅ Since it's a complete response, just pass it once
//         if (output) {
//             console.log(output, props.onGenerate)
//             props.onGenerate(output);
//         }
//     };
//     return (
//         <Dialog open={open} onOpenChange={setOpen}>
//             <DialogTrigger>
//                 <Button onClick={() => setOpen(true)} size='icon' variant={'outline'}>
//                     <Bot className="size-5" />
//                 </Button>
//             </DialogTrigger>
//             <DialogContent>
//                 <DialogHeader>
//                     <DialogTitle>AI Compose</DialogTitle>
//                     <DialogDescription>
//                         AI will compose an email based on the context of your previous emails.
//                     </DialogDescription>
//                     <div className="h-2"></div>
//                     <Textarea
//                         placeholder="What would you like to compose?"
//                         value={prompt}
//                         onChange={(e) => setPrompt(e.target.value)}
//                     />
//                     <div className="h-2"></div>
//                     <Button onClick={() => { aiGenerate(prompt); setOpen(false); setPrompt('') }}>Generate</Button>
//                 </DialogHeader>
//             </DialogContent>
//         </Dialog>

//     )
// }

// export default AIComposeButton

'use client'
import { Button } from "@/components/ui/button"
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"

import { turndown } from '@/lib/turndown'
import React from 'react'
import { generateEmail } from "./action2"
import { Bot } from "lucide-react"
import { Textarea } from "@/components/ui/textarea"
import useThreads from '@/hooks/use-threads'
import { useThread } from '@/hooks/use-thread'

type Props = {
    onGenerate: (value: string) => void
    isComposing?: boolean
}

const AIComposeButton = (props: Props) => {
    const [prompt, setPrompt] = React.useState('')
    const [open, setOpen] = React.useState(false)
    const [loading, setLoading] = React.useState(false)
    const { account, threads } = useThreads()
    const [threadId] = useThread();
    const thread = threads?.find(t => t.id === threadId)

    const aiGenerate = async (prompt: string) => {
        setLoading(true)
        let context: string | undefined = '';
        if (!props.isComposing) {
            context = thread?.emails.map(m => `Subject: ${m.subject}\nFrom: ${m.from.address}\n\n${turndown.turndown(m.body ?? m.bodySnippet ?? '')}`).join('\n')
        }
        // console.log(context);
        try {
            const output = await generateEmail(context + `\n\nMy name is: ${account?.name} and my email is${account?.emailAdress}`, prompt);
            if (output) {
                props.onGenerate(output);
            }
        } finally {
            setLoading(false)
            setOpen(false)
            setPrompt('')
        }
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button onClick={() => setOpen(true)} size='icon' variant={'outline'}>
                    <Bot className="size-5" />
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>AI Compose</DialogTitle>
                    <DialogDescription>
                        AI will compose an email based on the context of your previous emails.
                    </DialogDescription>
                    <div className="h-2"></div>
                    <Textarea
                        placeholder="What would you like to compose?"
                        value={prompt}
                        onChange={(e) => setPrompt(e.target.value)}
                        disabled={loading}
                    />
                    <div className="h-2"></div>
                    <Button
                        onClick={() => aiGenerate(prompt)}
                        disabled={loading || !prompt.trim()}
                    >
                        {loading ? "Generating..." : "Generate"}
                    </Button>
                    {loading && (
                        <div className="mt-2 text-sm text-gray-500">
                            Generating response...
                        </div>
                    )}
                </DialogHeader>
            </DialogContent>
        </Dialog>
    )
}

export default AIComposeButton