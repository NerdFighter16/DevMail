// 'use client'
// import { useChat } from 'ai/react'
// import { motion } from 'framer-motion';
// import { Button } from '@/components/ui/button'
// import { AnimatePresence } from 'framer-motion';
// import React from 'react'
// import { Send } from 'lucide-react';
// import { useLocalStorage } from 'usehooks-ts';
// import { cn } from '@/lib/utils';
// import { SparklesIcon } from '@heroicons/react/24/solid';
// // import StripeButton from './stripe-button';
// // import PremiumBanner from './premium-banner';
// import { toast } from 'sonner';


// const transitionDebug = {
//     type: "easeOut",
//     duration: 0.2,
// };
// const AskAI = ({ isCollapsed }: { isCollapsed: boolean }) => {
//     const [accountId] = useLocalStorage('accountId', '')
//     const { input, handleInputChange, handleSubmit, messages } = useChat({
//         api: "/api/chat",
//         body: {
//             accountId,
//         },
//         onError: (error) => {
//             if (error.message.includes('Limit reached')) {
//                 toast.error('You have reached the limit for today. Please upgrade to pro to ask as many questions as you want')
//             }
//         },
//         initialMessages: [],
//     });
//     React.useEffect(() => {
//         const messageContainer = document.getElementById("message-container");
//         if (messageContainer) {
//             messageContainer.scrollTo({
//                 top: messageContainer.scrollHeight,
//                 behavior: "smooth",
//             });
//         }
//     }, [messages]);


//     if (isCollapsed) return null;
//     return (
//         <div className='p-4 mb-14'>

//             {/* <PremiumBanner /> */}
//             <div className="h-4"></div>
//             <motion.div className="flex flex-1 flex-col items-end justify-end pb-4 border p-4 rounded-lg bg-gray-100 shadow-inner dark:bg-gray-900">
//                 <div className="max-h-[50vh] overflow-y-scroll w-full flex flex-col gap-2" id='message-container'>
//                     <AnimatePresence mode="wait">
//                         {messages.map((message) => (
//                             <motion.div
//                                 key={message.id}
//                                 layout="position"
//                                 className={cn("z-10 mt-2 max-w-[250px] break-words rounded-2xl bg-gray-200 dark:bg-gray-800", {
//                                     'self-end text-gray-900 dark:text-gray-100': message.role === 'user',
//                                     'self-start bg-blue-500 text-white': message.role === 'assistant',
//                                 })}
//                                 layoutId={`container-[${messages.length - 1}]`}
//                                 transition={{
//                                     type: "tween",
//                                     ease: "easeOut",
//                                     duration: 0.2,
//                                 }}
//                             >
//                                 <div className="px-3 py-2 text-[15px] leading-[15px]">
//                                     {message.content}
//                                 </div>
//                             </motion.div>
//                         ))}
//                     </AnimatePresence>
//                 </div>
//                 {messages.length > 0 && <div className="h-4"></div>}
//                 <div className="w-full">
//                     {messages.length === 0 && <div className="mb-4">
//                         <div className='flex items-center gap-4'>
//                             <SparklesIcon className='size-6 text-gray-500' />
//                             <div>
//                                 <p className='text-gray-900 dark:text-gray-100'>Ask AI anything about your emails</p>
//                                 <p className='text-gray-500 text-xs dark:text-gray-400'>Get answers to your questions about your emails</p>
//                             </div>
//                         </div>
//                         <div className="h-2"></div>
//                         <div className="flex items-center gap-2 flex-wrap">
//                             <span onClick={() => handleInputChange({
//                                 target: {
//                                     value: 'What can I ask?'
//                                 }
//                             })} className='px-2 py-1 bg-gray-800 text-gray-200 rounded-md text-xs'>What can I ask?</span>
//                             <span onClick={() => handleInputChange({
//                                 target: {
//                                     value: 'When is my next flight?'
//                                 }
//                             })} className='px-2 py-1 bg-gray-800 text-gray-200 rounded-md text-xs'>When is my next flight?</span>
//                             <span onClick={() => handleInputChange({
//                                 target: {
//                                     value: 'When is my next meeting?'
//                                 }
//                             })} className='px-2 py-1 bg-gray-800 text-gray-200 rounded-md text-xs'>When is my next meeting?</span>
//                         </div>
//                     </div>
//                     }
//                     <form onSubmit={handleSubmit} className="flex w-full">
//                         <input
//                             type="text"
//                             onChange={handleInputChange}
//                             value={input}
//                             className="py- relative h-9 placeholder:text-[13px] flex-grow rounded-full border border-gray-200 bg-white px-3 text-[15px] outline-none placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-blue-500/20 focus-visible:ring-offset-1
//             dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-400 dark:focus-visible:ring-blue-500/20 dark:focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-700
//             "
//                             placeholder="Ask AI anything about your emails"
//                         />
//                         <motion.div
//                             key={messages.length}
//                             layout="position"
//                             className="pointer-events-none absolute z-10 flex h-9 w-[250px] items-center overflow-hidden break-words rounded-full bg-gray-200 [word-break:break-word] dark:bg-gray-800"
//                             layoutId={`container-[${messages.length}]`}
//                             transition={{
//                                 type: "tween",
//                                 ease: "easeOut",
//                                 duration: 0.2,
//                             }}
//                             initial={{ opacity: 0.6, zIndex: -1 }}
//                             animate={{ opacity: 0.6, zIndex: -1 }}
//                             exit={{ opacity: 1, zIndex: 1 }}
//                         >
//                             <div className="px-3 py-2 text-[15px] leading-[15px] text-gray-900 dark:text-gray-100">
//                                 {input}
//                             </div>
//                         </motion.div>
//                         <button
//                             type="submit"
//                             className="ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-gray-200
//             dark:bg-gray-800"
//                         >
//                             <Send className="size-4 text-gray-500 dark:text-gray-300" />
//                         </button>
//                     </form>
//                 </div>
//             </motion.div >
//         </div >
//     )
// }

// export default AskAI
// ...existing imports...
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Send } from 'lucide-react'
import { useLocalStorage } from 'usehooks-ts'
import { cn } from '@/lib/utils'
import { SparklesIcon } from '@heroicons/react/24/solid'
import { toast } from 'sonner'
import PremiumBanner from './premium-banner'

const AskAI = ({ isCollapsed }: { isCollapsed: boolean }) => {
    const [accountId] = useLocalStorage('accountId', '')
    const [input, setInput] = React.useState('')
    const [messages, setMessages] = React.useState<{ id: string, role: string, content: string }[]>([])
    const [isLoading, setIsLoading] = React.useState(false)
    const bottomRef = React.useRef<HTMLDivElement>(null)

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => setInput(e.target.value)

    const handleQuickInput = (value: string) => setInput(value)

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        if (!input.trim() || isLoading) return
        const userMsg = { id: Date.now() + '', role: 'user', content: input }
        setMessages(msgs => [...msgs, userMsg])
        setInput('')
        setIsLoading(true)
        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: [...messages, userMsg], accountId }),
            })
            const data = await res.json()
            if (data.response) {
                console.log("Received from backend:", data.response) // <-- log the response here
                setMessages(msgs => [...msgs, { id: Date.now() + '', role: 'assistant', content: data.response }])
            } else {
                toast.error('No response from AI')
            }
        } catch (error) {
            toast.error('Error contacting AI')
        } finally {
            setIsLoading(false)
        }
    }

    React.useEffect(() => {
        if (messages.length > 0 || isLoading) {
            // Wait for Framer Motion to update the DOM layout
            setTimeout(() => {
                requestAnimationFrame(() => {
                    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
                });
            }, 100);
        }
    }, [messages, isLoading]);

    if (isCollapsed) return null;
    return (
        <div className='p-4 mb-14'>
            {/* <PremiumBanner /> */}
            <div className="h-4"></div>
            <motion.div className="flex h-[250px] flex-col justify-end pb-4 border p-4 rounded-lg bg-gray-100 shadow-inner dark:bg-gray-900 overflow-hidden relative">
                <div className="max-h-[50vh] overflow-y-scroll w-full flex flex-col gap-2" id='message-container'>
                    <div className="mb-4">
                        <div className='flex items-start gap-4'>
                            <SparklesIcon className='size-6 shrink-0 text-gray-500 mt-0.5' />
                            <div className="flex-1 min-w-0">
                                <p className='text-gray-900 dark:text-gray-100 text-[15px] font-medium leading-snug'>Ask AI anything about your emails</p>
                                <p className='text-gray-500 text-xs dark:text-gray-400 mt-1 line-clamp-2'>Get answers to your questions about your emails</p>
                            </div>
                        </div>
                        <div className="h-2"></div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <span onClick={() => handleQuickInput('What can I ask?')} className='px-2 py-1 bg-gray-800 text-gray-200 rounded-md text-xs cursor-pointer hover:bg-gray-700 transition-colors'>What can I ask?</span>
                            <span onClick={() => handleQuickInput('When is my next flight?')} className='px-2 py-1 bg-gray-800 text-gray-200 rounded-md text-xs cursor-pointer hover:bg-gray-700 transition-colors'>When is my next flight?</span>
                            <span onClick={() => handleQuickInput('When is my next meeting?')} className='px-2 py-1 bg-gray-800 text-gray-200 rounded-md text-xs cursor-pointer hover:bg-gray-700 transition-colors'>When is my next meeting?</span>
                        </div>
                    </div>
                    <AnimatePresence>
                        {messages.map((message) => (
                            <motion.div
                                key={message.id}
                                layout="position"
                                className={cn("z-10 mt-2 max-w-[250px] break-words rounded-2xl bg-gray-200 dark:bg-gray-800", {
                                    'self-end text-gray-900 dark:text-gray-100': message.role === 'user',
                                    'self-start bg-blue-500 text-white': message.role === 'assistant',
                                })}
                                layoutId={`container-[${message.id}]`}
                                transition={{
                                    type: "tween",
                                    ease: "easeOut",
                                    duration: 0.2,
                                }}
                            >
                                <div className="px-3 py-2 text-[15px] leading-[15px]">
                                    {message.content}
                                </div>
                            </motion.div>
                        ))}
                        {isLoading && (
                            <motion.div
                                key="loading"
                                layout="position"
                                className="z-10 mt-2 max-w-[250px] break-words rounded-2xl bg-gray-200 dark:bg-gray-800 self-start text-gray-500"
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -10 }}
                                transition={{ type: "tween", ease: "easeOut", duration: 0.2 }}
                            >
                                <div className="px-3 py-2 text-[15px] leading-[15px] flex items-center gap-1 justify-center h-[31px]">
                                    <span className="block w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                                    <span className="block w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                                    <span className="block w-1.5 h-1.5 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                    <div ref={bottomRef} className="h-1" />
                </div>
                <div className="w-full">
                    <form onSubmit={handleSubmit} className="flex w-full">
                        <input
                            type="text"
                            onChange={handleInputChange}
                            value={input}
                            className="py- relative h-9 placeholder:text-[13px] flex-grow rounded-full border border-gray-200 bg-white px-3 text-[15px] outline-none placeholder:text-gray-400 focus-visible:ring-0 focus-visible:ring-blue-500/20 focus-visible:ring-offset-1
            dark:border-gray-700 dark:bg-gray-800 dark:text-gray-100 dark:placeholder-gray-400 dark:focus-visible:ring-blue-500/20 dark:focus-visible:ring-offset-1 dark:focus-visible:ring-offset-gray-700
            "
                            placeholder="Ask AI anything about your emails"
                        />
                        <button
                            type="submit"
                            className="ml-2 flex h-9 w-9 items-center justify-center rounded-full bg-gray-200
            dark:bg-gray-800"
                        >
                            <Send className="size-4 text-gray-500 dark:text-gray-300" />
                        </button>
                    </form>
                </div>
            </motion.div >
        </div >
    )
}

export default AskAI