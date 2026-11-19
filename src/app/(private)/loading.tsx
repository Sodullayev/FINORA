export default function Loading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <div className="skeleton h-11 w-52" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className="skeleton h-32" />
        ))}
      </div>
      <div className="skeleton h-80" />
    </div>
  );
}
