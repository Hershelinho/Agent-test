export type FormFieldType =
  | 'text'
  | 'checkbox'
  | 'radio'
  | 'dropdown'
  | 'listbox'
  | 'button'
  | 'signature'

export interface FormFieldOption {
  label: string
  value: string
}

export interface FormField {
  id: string
  type: FormFieldType
  name: string
  pageIndex: number
  x: number
  y: number
  width: number
  height: number
  required: boolean
  defaultValue?: string
  value?: string
  fontSize: number
  fontColor: string
  tabOrder: number
  options?: FormFieldOption[]
  groupName?: string
  validationPattern?: string
  validationMessage?: string
  readOnly?: boolean
}
