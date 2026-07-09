import { atom, useAtom } from "jotai"

const configAtom = atom<string | null>(null)

export function useThread(): [string | null, (update: string | null) => void] {
    const [value, setValue] = useAtom(configAtom)
    return [value, setValue as (update: string | null) => void]
}