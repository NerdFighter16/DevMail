// src/app/mail/MailWrapper.tsx
'use client'
import SignOutButton from '@/components/sign-out-button'
import dynamic from 'next/dynamic'
import ComposeButton from './compose-button'
import { useMutation } from '@tanstack/react-query'
import { apiClient } from '@/lib/api'
import { useLocalStorage } from 'usehooks-ts'
import React from 'react'
import { toast } from 'sonner'

const Mail = dynamic(() => import('./mail'), { ssr: false })
import { ThemeToggle } from '@/components/theme-toggle'
export default function MailWrapper() {
    const [accountId] = useLocalStorage('accountId', '')
    const syncAccount = useMutation({
        mutationFn: apiClient.account.syncAccount,
        onMutate: () => {
            toast.info('Syncing emails...', { id: 'sync-toast' })
        },
        onSuccess: () => {
            toast.success('Sync complete!', { id: 'sync-toast' })
        },
        onError: (error) => {
            toast.error(`Sync failed: ${error.message}`, { id: 'sync-toast' })
        }
    })

    React.useEffect(() => {
        if (accountId) {
            syncAccount.mutate({ accountId })
        }
    }, [accountId])

    return (
        <>
            <div className="fixed bottom-4 left-4 z-50">
                <div className="flex items-center gap-2">
                    <SignOutButton />
                    <ThemeToggle />
                    <ComposeButton />
                </div>

            </div >
            <Mail
                defaultLayout={[20, 32, 48]}
                defaultCollapsed={false}
                navCollapsedSize={4}
            />
        </>

    )
}
