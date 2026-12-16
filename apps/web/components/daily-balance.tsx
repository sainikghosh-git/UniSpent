import { Wallet } from 'lucide-react';
import type { ReactNode } from 'react';
export function DailyBalance({ children }: { children: ReactNode }) {
  return (
    <div className="balance">
      <div className="row">
        <Wallet /> Safe to spend today
      </div>
      {children}
    </div>
  );
}
