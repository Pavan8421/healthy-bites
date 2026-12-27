type ErrorStateProps = {
  message: string;
};

export function ErrorState({ message }: ErrorStateProps) {
  return (
    <div className="status status-error" role="alert">
      <strong>Something went wrong</strong>
      <p>{message}</p>
    </div>
  );
}
