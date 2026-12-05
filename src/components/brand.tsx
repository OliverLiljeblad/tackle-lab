import { Scan } from 'lucide-react';

export function Brand() {
  return <div className="flex items-center gap-2.5"><span className="flex size-9 items-center justify-center rounded-lg bg-primary text-primary-foreground"><Scan size={23} strokeWidth={2.4}/></span><span className="font-display text-xl font-bold">Tackle<span className="text-primary">Lab</span><span className="ml-1 text-primary">.</span></span></div>;
}