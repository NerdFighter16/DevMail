'use client'
import React from 'react'
import { Nav } from './nav'

import {
    AlertCircle,
    Archive,
    ArchiveX,
    File,
    Inbox,
    MessagesSquare,
    Send,
    ShoppingCart,
    Trash2,
    Users2,
} from "lucide-react"
import { usePathname } from 'next/navigation'
import { useLocalStorage } from 'usehooks-ts'
import { useQuery } from "@tanstack/react-query"
import { apiClient } from "@/lib/api"
type Props = { isCollapsed: boolean }

const SideBar = ({ isCollapsed }: Props) => {

    const [tab] = useLocalStorage("normalhuman-tab", "inbox")
    const [accountId] = useLocalStorage("accountId", "")
    const refetchInterval = 5000
    
    const { data: inboxThreads } = useQuery({
        queryKey: ['numThreads', accountId, 'inbox'],
        queryFn: () => apiClient.account.getNumThreads({ accountId, tab: "inbox" }),
        enabled: !!accountId && !!tab,
        refetchInterval
    })

    // const { data: draftsThreads } = api.account.getNumThreads.useQuery({
    //     accountId,
    //     tab: "drafts"
    // }, { enabled: !!accountId && !!tab, refetchInterval })


    const { data: sentThreads } = useQuery({
        queryKey: ['numThreads', accountId, 'sent'],
        queryFn: () => apiClient.account.getNumThreads({ accountId, tab: "sent" }),
        enabled: !!accountId && !!tab,
        refetchInterval
    })

    // console.log(inboxThreads, draftsThreads, sentThreads)

    // //my code
    // let inboxThreads = 10; let draftsThreads = 9; let sentThreads = 8;
    // //
    return (
        <>
            <Nav
                isCollapsed={isCollapsed}
                links={[
                    {
                        title: "Inbox",
                        label: inboxThreads?.toString() || "0",
                        icon: Inbox,
                        variant: tab === "inbox" ? "default" : "ghost",
                    },
                    // {
                    //     title: "Drafts",
                    //     label: draftsThreads?.toString() || "0",
                    //     icon: File,
                    //     variant: tab === "drafts" ? "default" : "ghost",
                    // },
                    {
                        title: "Sent",
                        label: sentThreads?.toString() || "0",
                        icon: Send,
                        variant: tab === "sent" ? "default" : "ghost",
                    },
                ]}
            />
        </>
    )
}

export default SideBar