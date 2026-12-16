import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
const variants = cva(
  'btn inline-flex items-center justify-center gap-2 transition active:scale-[.98] disabled:opacity-60',
  {
    variants: {
      variant: { primary: 'primary', outline: 'outlineBtn', ghost: 'ghost', danger: 'danger' },
      size: { default: '', icon: 'square', large: 'large' },
    },
    defaultVariants: { variant: 'primary', size: 'default' },
  },
);
export function Button({
  className,
  variant,
  size,
  asChild,
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const C = asChild ? Slot : 'button';
  return <C className={cn(variants({ variant, size }), className)} {...props} />;
}
