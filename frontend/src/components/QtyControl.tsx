type QtyControlProps = {
  quantity: number;
  addLabel?: string;
  className?: string;
  onAdd: () => void;
  onIncrease: () => void;
  onDecrease: () => void;
};

export function QtyControl({
  quantity,
  addLabel = "Add",
  className,
  onAdd,
  onIncrease,
  onDecrease,
}: QtyControlProps) {
  if (quantity <= 0) {
    return (
      <button
        type="button"
        className={className ? `btn btn-add ${className}` : "btn btn-add"}
        onClick={onAdd}
      >
        {addLabel}
      </button>
    );
  }

  return (
    <div className={className ? `qty-control ${className}` : "qty-control"} role="group" aria-label="Quantity">
      <button type="button" aria-label="Decrease quantity" onClick={onDecrease}>
        −
      </button>
      <span>{quantity}</span>
      <button type="button" aria-label="Increase quantity" onClick={onIncrease}>
        +
      </button>
    </div>
  );
}
