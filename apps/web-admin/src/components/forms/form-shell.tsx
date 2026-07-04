'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Alert, Button, Group, Paper, Stack } from '@mantine/core';
import { DefaultValues, FieldErrors, FieldValues, FormProvider, SubmitHandler, useForm } from 'react-hook-form';
import { z } from 'zod';

interface FormShellProps<TSchema extends z.ZodTypeAny> {
  schema: TSchema;
  defaultValues: z.infer<TSchema>;
  submitLabel: string;
  onSubmit: SubmitHandler<z.infer<TSchema>>;
  children: React.ReactNode;
  isSubmitting?: boolean;
  workflowId?: string;
}

function collectErrorMessages(errors: FieldErrors<FieldValues>): string[] {
  return Object.values(errors).flatMap((error) => {
    if (!error) return [];
    if ('message' in error && typeof error.message === 'string') return [error.message];
    if (typeof error === 'object') return collectErrorMessages(error as FieldErrors<FieldValues>);
    return [];
  });
}

export function FormShell<TSchema extends z.ZodTypeAny>({
  schema,
  defaultValues,
  submitLabel,
  onSubmit,
  children,
  isSubmitting = false,
  workflowId,
}: FormShellProps<TSchema>) {
  const form = useForm<z.infer<TSchema>>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as DefaultValues<z.infer<TSchema>>,
    mode: 'onBlur',
  });
  const errorMessages = Array.from(new Set(collectErrorMessages(form.formState.errors as FieldErrors<FieldValues>)));

  return (
    <FormProvider {...form}>
      <Paper withBorder radius="md" p="md">
        <form
          data-erp-workflow-form={workflowId}
          onReset={() => form.reset(defaultValues as DefaultValues<z.infer<TSchema>>)}
          onSubmit={form.handleSubmit(onSubmit)}
        >
          <Stack gap="md">
            {errorMessages.length ? (
              <Alert color="red" title="Check required fields">
                {errorMessages.join('. ')}
              </Alert>
            ) : null}
            {children}
            <Group justify="flex-end">
              <Button type="reset" variant="subtle" disabled={isSubmitting}>
                Cancel
              </Button>
              <Button type="submit" loading={isSubmitting} disabled={isSubmitting}>
                {submitLabel}
              </Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </FormProvider>
  );
}
