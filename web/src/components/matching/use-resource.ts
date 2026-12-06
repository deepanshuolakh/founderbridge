"use client";
import { useEffect, useState } from "react";
import { z } from "zod";

export function useResource<T>(
  url: string,
  schema: z.ZodType<T>,
  refresh: number,
) {
  const [state, setState] = useState<{
    data: T | null;
    error: string;
    status: number;
    url: string;
    refresh: number;
  }>({ data: null, error: "", status: 0, url: "", refresh: -1 });
  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) {
          if (!controller.signal.aborted)
            setState({
              data: null,
              error: body.error || "Could not load this page.",
              status: response.status,
              url,
              refresh,
            });
          return;
        }
        const data = schema.parse(body);
        if (!controller.signal.aborted)
          setState({ data, error: "", status: response.status, url, refresh });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setState({
            data: null,
            error:
              error instanceof TypeError
                ? "Could not connect. Check that the app is running and try again."
                : "Could not load this page. Please try again.",
            status: 0,
            url,
            refresh,
          });
      });
    return () => controller.abort();
  }, [url, schema, refresh]);
  const loading = state.url !== url || state.refresh !== refresh;
  return {
    data: loading ? null : state.data,
    error: loading ? "" : state.error,
    status: state.status,
    loading,
  };
}
