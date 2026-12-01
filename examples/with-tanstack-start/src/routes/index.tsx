import { createFileRoute, getRouteApi, Link } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { getValidSession } from "#src/lib/auth";
import { hasUsableSession } from "#src/lib/session-shared";

// Whether the visitor already has a usable session — read server-side. Exposed
// as a server fn so the public landing can decide what to show without leaking
// the token (only the boolean crosses to the client).
const checkLoggedIn = createServerFn().handler(async () =>
  hasUsableSession(await getValidSession())
);

// The component reads its route through getRouteApi() rather than `Route`, so
// it can be declared before the `Route` that renders it.
const routeApi = getRouteApi(`/`);

const Home = (): React.ReactNode => {
  const { loggedIn } = routeApi.useLoaderData();
  return (
    <div className="card">
      {loggedIn ? (
        <>
          <p>{`You're logged in.`}</p>
          <Link className="btn" to="/dashboard">
            {`Go to dashboard`}
          </Link>
        </>
      ) : (
        <>
          <p>{`Log in with Discord to see your profile and the servers you're in.`}</p>
          <a className="btn" href="/api/auth/login">
            {`Login with Discord`}
          </a>
        </>
      )}
    </div>
  );
};

export const Route = createFileRoute(`/`)({
  loader: async () => ({ loggedIn: await checkLoggedIn() }),
  component: Home
});
