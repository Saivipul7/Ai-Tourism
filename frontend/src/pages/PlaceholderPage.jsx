import { Sparkles } from "lucide-react";
import { Link } from "react-router-dom";
import Badge from "../components/ui/Badge";
import Button from "../components/ui/Button";
import Card from "../components/ui/Card";

export default function PlaceholderPage({ title, stage, description }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Card className="p-8 text-center sm:p-10">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
          <Sparkles className="h-6 w-6" />
        </div>
        <Badge variant="accent">{stage}</Badge>
        <h1 className="mt-3 text-2xl font-extrabold text-slate-900 sm:text-3xl">{title}</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
          {description}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link to="/explore">
            <Button variant="primary">Explore Destinations</Button>
          </Link>
          <Link to="/">
            <Button variant="outline">Back to Home</Button>
          </Link>
        </div>
      </Card>
    </div>
  );
}
