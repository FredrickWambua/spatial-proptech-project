export default function MapNotFound() {
  return (
    <main className="grid h-screen place-items-center p-6 text-center">
      <div>
        <h1 className="text-lg font-semibold">This map is not available</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          It may not be published yet, or the address may be wrong.
        </p>
      </div>
    </main>
  );
}
