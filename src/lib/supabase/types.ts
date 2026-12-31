// Permissive database type. Swap this file with output from
// `supabase gen types typescript` once the schema is finalised; for now
// we accept any shape so the app compiles without hand-maintaining every row.
/* eslint-disable @typescript-eslint/no-explicit-any */

type AnyRow = { [column: string]: any };

type TableLike = {
  Row: AnyRow;
  Insert: AnyRow;
  Update: AnyRow;
  Relationships: [];
};

export type Database = {
  public: {
    Tables: { [table: string]: TableLike };
    Views: { [view: string]: { Row: AnyRow } };
    Functions: {
      [fn: string]: {
        Args: AnyRow;
        Returns: any;
      };
    };
    Enums: { [name: string]: string };
    CompositeTypes: Record<string, never>;
  };
};
