import { createRootRoute } from "@tanstack/react-router";
import { NotFoundPage } from "@/components/not-found-page";

const Route = createRootRoute({ notFoundComponent: NotFoundPage });

export { Route };
