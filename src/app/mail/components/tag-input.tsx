import React, { useState } from 'react';
import Avatar from 'react-avatar';
import Select from 'react-select';
import { useLocalStorage } from 'usehooks-ts';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/lib/api';
type TagInputProps = {
    placeholder: string;
    label: string;


    value: { label: string, value: string }[];

    onChange: (values: { label: string, value: string }[]) => void;
    // defaultValues?: { label: string, value: string }[];


};

const TagInput: React.FC<TagInputProps> = ({ label, onChange, placeholder, value }: TagInputProps) => {
    const [input, setInput] = useState('');
    const [accountId] = useLocalStorage('accountId', '');

    const { data: suggestions } = useQuery({
        queryKey: ['emailSuggestions', accountId],
        queryFn: () => apiClient.account.getEmailSuggestions({ accountId }),
        enabled: !!accountId
    });
    if (!suggestions) return null;


    const options = suggestions.map((suggestion) => ({
        label: suggestion.name ?? suggestion.address,
        value: suggestion.address,
    }));
    console.log(suggestions)
    return <div className="border rounded-md flex items-center bg-background">
        <span className='ml-3 text-sm text-gray-500' >{label}</span>
        <Select

            value={value}
            // @ts-ignore
            onChange={onChange}
            className='w-full flex-1'
            isMulti
            onInputChange={setInput}
            // defaultValue={defaultValues}
            placeholder={placeholder}
            options={input ? options.concat({ label: input, value: input }) : options}
            formatOptionLabel={(e) => (
                <span className="flex items-center gap-2">
                    <Avatar name={e.label} size="25" round />
                    {e.value}
                </span>
            )}
            classNames={{
                control: () => {
                    return '!border-none !outline-none !ring-0 !shadow-none focus:border-none focus:outline-none focus:ring-0 focus:shadow-none dark:!bg-transparent'
                },
                multiValue: () => {
                    return '!bg-secondary'
                },
                multiValueLabel: () => {
                    return '!text-secondary-foreground !bg-secondary rounded-md'
                },
                multiValueRemove: () => {
                    return 'hover:!bg-destructive hover:!text-destructive-foreground'
                },
                menu: () => {
                    return '!bg-popover !border !border-border !shadow-md'
                },
                option: (state) => {
                    return `cursor-pointer !text-popover-foreground ${state.isFocused ? '!bg-accent !text-accent-foreground' : '!bg-transparent'}`
                },
                input: () => {
                    return '!text-foreground'
                },
                placeholder: () => {
                    return '!text-muted-foreground'
                },
                singleValue: () => {
                    return '!text-foreground'
                }
            }}
            classNamePrefix="select"
        />
    </div >

};

export default TagInput;

