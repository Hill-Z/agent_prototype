interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
  showLabel?: boolean;
}

export function Switch({ checked, onChange, label, disabled = false, showLabel = false }: SwitchProps) {
  return (
    <label className="switch-control" aria-label={label}>
      {showLabel && <span>{label}</span>}
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={event => onChange(event.target.checked)}
      />
      <span className="switch-track" aria-hidden="true" />
    </label>
  );
}

