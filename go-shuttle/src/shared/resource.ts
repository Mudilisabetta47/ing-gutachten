/** Serializable field description shared by the server registry and the admin UI. */
export type FieldType = 'text' | 'email' | 'textarea' | 'int' | 'decimal' | 'money' | 'date' | 'datetime' | 'select' | 'ref' | 'boolean' | 'secret' | 'localized';

export type Field = {
  name: string;
  type: FieldType;
  required?: boolean;
  /** Shown as a column in the list. */
  table?: boolean;
  options?: string[];
  ref?: 'vehicleClasses' | 'vehicles' | 'drivers' | 'companies';
  min?: number;
  max?: number;
  readonly?: boolean;
  createOnly?: boolean;
};

export type ResourceMeta = {
  name: string;
  fields: Field[];
  canCreate: boolean;
  canDelete: boolean;
  canEdit: boolean;
  documents?: 'vehicle' | 'driver';
  photo?: boolean;
};

export type ResourceRow = { id: string } & Record<string, unknown>;
export type RefOptions = Partial<Record<NonNullable<Field['ref']>, { value: string; label: string }[]>>;
