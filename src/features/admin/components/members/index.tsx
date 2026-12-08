"use client";

import { useMutation, useQuery } from "convex/react";
import { api } from "@convex/_generated/api";
import Badge from "@/components/badge";
import Card from "@/components/card";
import CustomButton from "@/components/custom-button";
import ErrorText from "@/components/error-text";
import Loading from "@/components/loading";
import useAsyncAction from "@/hooks/use-async-action";

/** Everyone, with listing counts and the "Trusted Lender" switch. */
const Members = () => {
  const users = useQuery(api.users.listForAdmin);
  const setTrusted = useMutation(api.users.setTrustedLender);
  const { error, run } = useAsyncAction();

  return (
    <section>
      <h2 className="mb-3 text-lg font-semibold">Members</h2>
      <ErrorText>{error}</ErrorText>
      {users === undefined ? (
        <Loading />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-wider text-muted">
              <tr>
                <th className="px-4 py-2 font-medium">Name</th>
                <th className="px-4 py-2 font-medium">Email</th>
                <th className="px-4 py-2 font-medium">Listings</th>
                <th className="px-4 py-2 font-medium">Status</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id} className="border-b border-line last:border-0">
                  <td className="px-4 py-2 font-medium">{u.name}</td>
                  <td className="px-4 py-2 text-muted">{u.email ?? "none"}</td>
                  <td className="px-4 py-2">{u.activeListings}</td>
                  <td className="space-x-1 px-4 py-2">
                    {u.role === "admin" && <Badge tone="amber">Admin</Badge>}
                    {u.trustedLender && (
                      <Badge tone="green">Trusted Lender</Badge>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <CustomButton
                      variant={u.trustedLender ? "ghost" : "secondary"}
                      onClick={() =>
                        run(() =>
                          setTrusted({
                            userId: u._id,
                            trusted: !u.trustedLender,
                          }),
                        )
                      }
                    >
                      {u.trustedLender ? "Remove trusted" : "Mark trusted"}
                    </CustomButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </section>
  );
};

export default Members;
