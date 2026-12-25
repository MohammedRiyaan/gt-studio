import { LoadingArea, Placeholder } from "@/components/ui/placeholder";

/** Stands in for a form with two fields while it loads. */
export function FormPlaceholder() {
  return (
    <LoadingArea label="Loading the form">
      <div className="max-w-xl">
        <Placeholder className="h-5 w-28" />
        <Placeholder className="mt-3 h-12" />
        <Placeholder className="mt-8 h-5 w-28" />
        <Placeholder className="mt-3 h-12" />
        <Placeholder className="mt-8 h-12 sm:w-40" />
      </div>
    </LoadingArea>
  );
}
