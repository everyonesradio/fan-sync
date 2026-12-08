// ** React/Next.js Imports
import { useRouter } from "next/router";
import React, { useEffect } from "react";

// ** Custom Components, Hooks, Utils, etc.
import Meta from "@/components/Meta";
import { Page } from "@/components/shell/Layout";
import { api } from "@/utils/trpc";

const Unsubscribe = () => {
  const { query, isReady } = useRouter();
  const unsub = api.licenses.unsubscribe.useMutation();

  useEffect(() => {
    if (
      isReady &&
      typeof query.l === "string" &&
      typeof query.s === "string" &&
      unsub.isIdle
    ) {
      unsub.mutate({ id: query.l, signature: query.s });
    }
  }, [isReady, query.l, query.s, unsub]);

  return (
    <Page>
      <Meta title='Unsubscribe' noindex />
      <div className='panel mx-auto mt-10 max-w-md p-8 text-center'>
        <p className='type-display text-4xl'>
          {unsub.isSuccess
            ? "You're unsubscribed."
            : unsub.isError
              ? "That link didn't work."
              : "One sec…"}
        </p>
        <p className='mt-3 text-ash'>
          {unsub.isSuccess
            ? "No more FanSync emails about this artist. Your license stays as it is."
            : (unsub.error?.message ?? "")}
        </p>
      </div>
    </Page>
  );
};

export default Unsubscribe;
