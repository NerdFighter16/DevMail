import React from 'react'

import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'

import { Text } from '@tiptap/extension-text'
import EditorMenuBar from './editor-menu-bar'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { api } from '@/trpc/react'
import TagInput from './tag-input'
import { Input } from '@/components/ui/input'
import AIComposeButton from './ai-compose-button'
import { generate } from "./action2"
import { readStreamableValue } from "ai/rsc"
import { cn } from '@/lib/utils'

type EmailEditorProps = {
    toValues: { label: string, value: string }[];
    setToValues: (values: { label: string, value: string }[]) => void;

    ccValues: { label: string, value: string }[];
    setCcValues: (values: { label: string, value: string }[]) => void;


    subject: string;
    setSubject: (value: string) => void;

    to: string[]

    handleSend: (value: string) => void;
    isSending: boolean;

    defaultToolbarExpand?: boolean;
    isInline?: boolean;
}



const EmailEditor = ({
    toValues, ccValues, subject, setSubject, to, handleSend, isSending, setCcValues, setToValues, defaultToolbarExpand, isInline
}: EmailEditorProps) => {
    const [value, setValue] = React.useState<string>('')
    const [expanded, setExpanded] = React.useState(defaultToolbarExpand)
    const [generation, setGeneration] = React.useState('');
    const [isGenerating, setIsGenerating] = React.useState(false); // <-- Add loading state

    const aiGenerate = async (prompt: string) => {
        setIsGenerating(true); // Start buffering
        try {
            const { output } = await generate(prompt);
            if (output) setGeneration(output);
        } finally {
            setIsGenerating(false); // Stop buffering
        }
    };

    const CustomText = Text.extend({
        addKeyboardShortcuts() {
            return {
                'Meta-j': () => {
                    aiGenerate(this.editor.getText())
                    return true;
                }
            }
        }
    })

    const editor = useEditor({
        autofocus: false,
        extensions: [StarterKit, CustomText],
        onUpdate: ({ editor }) => setValue(editor.getHTML())
    })

    React.useEffect(() => {
        if (!editor) return;
        const dom = editor.view.dom;
        const handler = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') {
                e.preventDefault();
                aiGenerate(editor.getText());
            }
        };
        dom.addEventListener('keydown', handler);
        return () => dom.removeEventListener('keydown', handler);
    }, [editor]);

    React.useEffect(() => {
        if (editor) {
            editor.view.dom.style.cursor = isGenerating ? 'progress' : '';
        }
    }, [isGenerating, editor]);

    React.useEffect(() => { editor?.commands?.insertContent(generation) }, [editor, generation]);
    if (!editor) return null
    const onGenerate = (token: string) => {
        editor?.commands?.insertContent(token)
    }
    return (
        <div className={cn(!isInline && 'h-[calc(100vh-200px)] flex flex-col')}>
            <div className="flex p-4 py-2 border-b bg-card">
                {editor && <EditorMenuBar editor={editor} />}
            </div>
            <div className="p-4 pb-0 space-y-2">
                {expanded && (
                    <>
                        <TagInput label="To" placeholder="Add Recipients" onChange={setToValues} value={toValues} />
                        <TagInput label="Cc" placeholder="Add Recipients" onChange={setCcValues} value={ccValues} />
                        <Input id="subject" className="w-full" placeholder="Subject" value={subject} onChange={e => setSubject(e.target.value)} />
                    </>
                )}
                <div className="flex items-center gap-2">
                    <div className="cursor-pointer" onClick={() => setExpanded(e => !e)}>
                        <span className="text-green-600 font-medium">
                            Draft{' '}
                        </span>
                        <span>
                            to {to.join(', ')}
                        </span>
                    </div>
                    <AIComposeButton
                        isComposing={defaultToolbarExpand}
                        onGenerate={onGenerate}
                    />
                </div>
            </div>
            <div className={cn('prose w-full px-4 text-left', !isInline && 'flex-1 overflow-y-auto')}>
                <EditorContent editor={editor} value={value} className={cn(!isInline && 'h-full')} />
            </div>
            <Separator className="mt-auto" />
            <div className="py-3 px-4 flex items-center justify-between">
                <span className="text-sm">
                    Tip: Press{" "}
                    <kbd className="px-2 py-1.5 text-xs font-semibold text-gray-800 bg-gray-100 border border-gray-200 rounded-lg">
                        Cmd + J
                    </kbd>{" "}
                    for AI autocomplete
                </span>
                <Button
                    onClick={async () => {
                        editor?.commands.clearContent();
                        await handleSend(value)
                    }} disabled={isSending}
                >
                    Send
                </Button>
            </div>
        </div>
    )
}

export default EmailEditor