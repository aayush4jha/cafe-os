import Link from "next/link";
import { signupAction } from "./actions";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;

  return (
    <div className="min-h-screen grid place-items-center p-6">
      <div className="w-full max-w-md card p-6">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-lg bg-brand text-brand-fg grid place-items-center font-bold">C</div>
          <span className="font-semibold">Cafe OS</span>
        </div>
        <h1 className="mt-6 text-xl font-semibold">Open your cafe</h1>
        <p className="text-sm text-muted">Creates your organization, first branch, and owner account.</p>

        <form action={signupAction} className="mt-6 space-y-4">
          <div className="space-y-2">
            <label className="label" htmlFor="cafe_name">Cafe name</label>
            <input id="cafe_name" name="cafe_name" required className="input" placeholder="Brew Street" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <label className="label" htmlFor="full_name">Your name</label>
              <input id="full_name" name="full_name" required className="input" placeholder="Priya Rao" />
            </div>
            <div className="space-y-2">
              <label className="label" htmlFor="phone">Phone</label>
              <input id="phone" name="phone" className="input" placeholder="+91…" />
            </div>
          </div>
          <div className="space-y-2">
            <label className="label" htmlFor="email">Email</label>
            <input id="email" name="email" type="email" required className="input" />
          </div>
          <div className="space-y-2">
            <label className="label" htmlFor="password">Password (min 8 characters)</label>
            <input id="password" name="password" type="password" minLength={8} required className="input" />
          </div>

          {error && <p className="text-sm text-danger">{decodeURIComponent(error)}</p>}
          <button className="btn btn-primary w-full">Create account</button>
        </form>

        <p className="mt-6 text-sm text-muted">
          Already have an account?{" "}
          <Link href="/login" className="text-fg underline underline-offset-4">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
