import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import Button from "../components/ui/Button";

export default function NotFoundPage() {
  return (
    <div className="mx-auto flex min-h-[65vh] max-w-lg flex-col items-center justify-center px-4 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Compass className="h-7 w-7" />
      </div>
      <h1 className="text-3xl font-extrabold text-slate-900">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600">
        The route you requested doesn&apos;t exist. Let&apos;s get you back to exploring.
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/">
          <Button variant="primary">Go Home</Button>
        </Link>
        <Link to="/explore">
          <Button variant="outline">Explore Destinations</Button>
        </Link>
      </div>
    </div>
  );
}
