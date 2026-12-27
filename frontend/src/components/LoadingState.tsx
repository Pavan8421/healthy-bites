type LoadingStateProps = {
  label?: string;
};

export function LoadingState({ label = "Loading…" }: LoadingStateProps) {
  return (
    <div className="status" role="status">
      <strong>{label}</strong>
      <p>Please wait a moment.</p>
    </div>
  );
}
