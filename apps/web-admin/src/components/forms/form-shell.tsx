'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { Button, Group, Paper, Stack } from '@mantine/core';
import { DefaultValues, FormProvider, SubmitHandler, useForm } from 'react-hook-form';
import { z } from 'zod';

interface FormShellProps<TSchema extends z.ZodTypeAny> {
  schema: TSchema;
  defaultValues: z.infer<TSchema>;
  submitLabel: string;
  onSubmit: SubmitHandler<z.infer<TSchema>>;
  children: React.ReactNode;
}

export function FormShell<TSchema extends z.ZodTypeAny>({
  schema,
  defaultValues,
  submitLabel,
  onSubmit,
  children,
}: FormShellProps<TSchema>) {
  const form = useForm<z.infer<TSchema>>({
    resolver: zodResolver(schema),
    defaultValues: defaultValues as DefaultValues<z.infer<TSchema>>,
    mode: 'onBlur',
  });

  return (
    <FormProvider {...form}>
      <Paper withBorder radius="md" p="md">
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <Stack gap="md">
            {children}
            <Group justify="flex-end">
              <Button type="submit">{submitLabel}</Button>
            </Group>
          </Stack>
        </form>
      </Paper>
    </FormProvider>
  );
}
