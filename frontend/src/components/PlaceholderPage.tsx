type PlaceholderPageProps = {
  kicker: string;
  title: string;
  detail: string;
};

export function PlaceholderPage({ kicker, title, detail }: PlaceholderPageProps) {
  return (
    <main className="page">
      <p className="page-kicker">{kicker}</p>
      <h1>{title}</h1>
      <div className="placeholder-card">
        <p>{detail}</p>
      </div>
    </main>
  );
}
