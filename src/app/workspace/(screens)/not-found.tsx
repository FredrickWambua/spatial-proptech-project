import Link from "next/link";

export default function NotInWorkspace() {
  return (
    <>
      <h1 className="text-xl font-semibold">Not in this workspace</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        It may have been removed, or belong to another organisation.
      </p>
      <Link href="/workspace" className="mt-4 inline-block text-sm underline underline-offset-4">
        See your projects
      </Link>
    </>
  );
}
