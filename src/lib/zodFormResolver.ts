import type { ZodType } from "zod";

/**
 * Mantine form validation from a zod 4 schema.
 *
 * Mantine's own `zodResolver` is typed for zod 3, and zod moved to 4 to pick up a security fix. This does the same
 * job: run the schema and return the first message for each field path ("lessons.0.title"), or {} when valid.
 */
export function zodFormResolver<T>(schema: ZodType<T>) {
  return (values: T): Record<string, string> => {
    const result = schema.safeParse(values);
    if (result.success) return {};
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.join(".");
      if (!(path in errors)) errors[path] = issue.message;
    }
    return errors;
  };
}
