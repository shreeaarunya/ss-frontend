import { Link, isRouteErrorResponse, useRouteError } from 'react-router-dom';

export function RouteError() {
  const err = useRouteError();
  const message = isRouteErrorResponse(err) ? `${err.status} ${err.statusText}` : err instanceof Error ? err.message : 'Something went wrong.';
  return (
    <div className="grid min-h-screen place-items-center bg-mist-50 px-6">
      <div className="max-w-md text-center">
        <p className="display text-5xl text-ink-950">Something went wrong</p>
        <p className="mt-4 text-mist-600">The page hit an error: {message}. Go back to the home page and try again.</p>
        <Link to="/" className="mt-6 inline-flex rounded-xl bg-ink-900 px-5 py-3 font-semibold text-white">Go to the home page</Link>
      </div>
    </div>
  );
}
