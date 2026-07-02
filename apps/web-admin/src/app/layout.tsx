import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Nepal ERP Admin',
  description: 'Developer and company administration for Nepal Accounting ERP',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
