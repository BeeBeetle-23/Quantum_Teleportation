import { Button } from '../ui/Button';

interface MeasureButtonProps {
  collapsed?: boolean;
  onClick: () => void;
  label?: string;
  repeatLabel?: string;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
}

export function MeasureButton({
  collapsed = false,
  onClick,
  label = 'MEASURE',
  repeatLabel = 'MEASURE AGAIN',
  size = 'lg',
  disabled = false,
}: MeasureButtonProps) {
  return (
    <Button variant="warning" size={size} onClick={onClick} disabled={disabled}>
      {collapsed ? repeatLabel : label}
    </Button>
  );
}
