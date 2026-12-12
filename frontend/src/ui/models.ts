export interface FieldOptions {
  r?: boolean | number;
  req?: boolean | number;
  ph?: string;
  rows?: number;
  html?: string;
  min?: number;
  dir?: string;
  cls?: string;
  hint?: string;
  options?: string[][];
}

export interface IconModel {
  name: string;
  size: number;
}
export interface FormField {
  id: string;
  path: string;
  label: string;
  type: string;
  value: string;
  error?: string;
  options: FieldOptions;
  placeholder: string;
}
export interface PageHeading {
  title: string;
  description: string;
  actions: string;
}
