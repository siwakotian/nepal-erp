import '@mantine/core/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dates/styles.css';
import 'ag-grid-community/styles/ag-grid.css';
import 'ag-grid-community/styles/ag-theme-quartz.css';
import './globals.css';
import type { Metadata } from 'next';
import { AppProviders } from '../components/common/app-providers';

export const metadata: Metadata = {
  title: 'Nepal ERP Admin',
  description: 'Developer and company administration for Nepal Accounting ERP',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
