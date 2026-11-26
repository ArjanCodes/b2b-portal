import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  return (
    <section className="bg-background">
      <div className="mx-auto max-w-(--breakpoint-xl) px-4 py-8 lg:px-6 lg:py-16">
        <div className="mx-auto max-w-(--breakpoint-sm) text-center">
          <h1 className="mb-4 text-7xl font-extrabold tracking-tight text-primary lg:text-9xl">
            404
          </h1>
          <p className="mb-4 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Something&apos;s missing.
          </p>
          <p className="mb-4 text-lg font-light text-muted-foreground">
            Sorry, we can&apos;t find that page. Please check the URL or go back
            to the homepage.
          </p>
          <Button asChild size="lg">
            <Link href="/">
              <ArrowLeft className="mr-2" size={16} />
              Back to homepage
            </Link>
          </Button>
        </div>
      </div>
    </section>
  );
};

export default NotFound;
