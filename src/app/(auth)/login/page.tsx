import Link from "next/link";
import { loginAction } from "./actions";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-sm card p-6">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-brand text-brand-fg grid place-items-center font-bold">C</div>
          <span className="font-semibold">Cafe OS</span>
        </div>
        <h1 className="mt-6 text-xl font-semibold">Sign in</h1>
        <p className="text-sm text-muted">Use your work email.</p>

        <form action={loginAction} className="mt-6 space-y-4">
          <input type="hidden" name="next" value={next ?? ""} />
          <div className="space-y-2">
            <label className="label" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required className="input" placeholder="you@cafe.in" />
          </div>
          <div className="space-y-2">
            <label className="label" htmlFor="password">Password</label>
            <input id="password" name="password" type="password" required className="input" placeholder="••••••••" />
          </div>
          {error && <p className="text-sm text-danger">{decodeURIComponent(error)}</p>}
          <button className="btn btn-primary w-full">Sign in</button>
        </form>

        <p className="mt-6 text-sm text-muted">
          New to Cafe OS?{" "}
          <Link href="/signup" className="text-fg underline underline-offset-4">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
