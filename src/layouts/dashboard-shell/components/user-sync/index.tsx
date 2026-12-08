"use client";

import { useEffect, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "@convex/_generated/api";

/** Creates or refreshes the Convex user row once per session. */
const UserSync = () => {
  const ensure = useMutation(api.users.ensure);
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    ensure().catch(() => {
      done.current = false; // allow a retry on the next render
    });
  }, [ensure]);

  return null;
};

export default UserSync;
