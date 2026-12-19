import { Select } from '@animate-ui/react/primitives/base-ui/select'
import { Check, ChevronDown } from 'lucide-react'
export default function Choice({label,value,options,onChange}) {
  return <Select.Root value={value} onValueChange={v=>{if(v!=null)onChange(v)}}>
    <Select.Trigger className="sv-choice" aria-label={label}>{options.find(o=>o[0]===value)?.[1]}<ChevronDown size={16}/></Select.Trigger>
    <Select.Portal><Select.Positioner sideOffset={5} alignItemWithTrigger={false} className="sv-select-layer">
      <Select.Popup className="sv-options"><Select.List>
        {options.map(([key,text])=><Select.Item key={key} value={key}>
          <Select.ItemText>{text}</Select.ItemText><Select.ItemIndicator><Check size={15}/></Select.ItemIndicator>
        </Select.Item>)}
      </Select.List></Select.Popup>
    </Select.Positioner></Select.Portal>
  </Select.Root>
}
