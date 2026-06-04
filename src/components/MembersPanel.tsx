import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import {
  listMembers,
  addMember,
  updateMemberRole,
  removeMember,
  findUserByName,
} from "@/lib/members.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Trash2, UserPlus, Search } from "lucide-react";
import { toast } from "sonner";

export function MembersPanel({
  projectId,
  myRole,
}: {
  projectId: string;
  myRole: "owner" | "editor" | "viewer" | null;
}) {
  const fetchMembers = useServerFn(listMembers);
  const add = useServerFn(addMember);
  const updateRole = useServerFn(updateMemberRole);
  const remove = useServerFn(removeMember);
  const search = useServerFn(findUserByName);

  const isOwner = myRole === "owner";

  const { data, refetch } = useQuery({
    queryKey: ["project-members", projectId],
    queryFn: () => fetchMembers({ data: { project_id: projectId } }),
  });

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; display_name: string | null }[]>([]);
  const [role, setRole] = useState<"editor" | "viewer">("editor");

  const doSearch = async () => {
    if (!query.trim()) return;
    const { results: rs } = await search({ data: { query: query.trim() } });
    setResults(rs);
  };

  const doAdd = async (userId: string) => {
    try {
      await add({ data: { project_id: projectId, user_id: userId, role } });
      toast.success("Member added");
      setQuery("");
      setResults([]);
      refetch();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="font-mono text-[10px] uppercase text-muted-foreground mb-3">
          // Project access
        </div>
        <p className="text-xs text-muted-foreground mb-4">
          Owners and editors can reassign agents and rerun stages. Viewers can read only.
        </p>
        <ul className="rounded-lg border border-border divide-y divide-border bg-card/40">
          {((data?.members ?? []) as Array<{ user_id: string; role: "owner" | "editor" | "viewer"; profile: { display_name: string | null } | null }>).map((m) => (
            <li key={m.user_id} className="flex items-center gap-3 px-3 py-2.5">
              <div className="size-7 rounded-full bg-primary/10 border border-primary/20 flex items-center justify-center text-[11px] font-mono">
                {(m.profile?.display_name ?? "?").slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm truncate">
                  {m.profile?.display_name ?? m.user_id.slice(0, 8)}
                </div>
                <div className="text-[10px] text-muted-foreground font-mono">{m.user_id}</div>
              </div>
              {m.role === "owner" || !isOwner ? (
                <span className="text-[11px] font-mono uppercase text-muted-foreground px-2">
                  {m.role}
                </span>
              ) : (
                <Select
                  value={m.role}
                  onValueChange={async (v) => {
                    try {
                      await updateRole({
                        data: {
                          project_id: projectId,
                          user_id: m.user_id,
                          role: v as "editor" | "viewer",
                        },
                      });
                      refetch();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Failed");
                    }
                  }}
                >
                  <SelectTrigger className="h-7 w-24 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="editor">editor</SelectItem>
                    <SelectItem value="viewer">viewer</SelectItem>
                  </SelectContent>
                </Select>
              )}
              {isOwner && m.role !== "owner" && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  onClick={async () => {
                    try {
                      await remove({ data: { project_id: projectId, user_id: m.user_id } });
                      refetch();
                    } catch (e) {
                      toast.error(e instanceof Error ? e.message : "Failed");
                    }
                  }}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              )}
            </li>
          ))}
        </ul>
      </div>

      {isOwner && (
        <div className="rounded-lg border border-border bg-card/40 p-4">
          <div className="font-mono text-[10px] uppercase text-muted-foreground mb-3">
            // Invite member
          </div>
          <div className="flex gap-2">
            <Input
              placeholder="Search by display name"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && doSearch()}
            />
            <Select value={role} onValueChange={(v) => setRole(v as "editor" | "viewer")}>
              <SelectTrigger className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">editor</SelectItem>
                <SelectItem value="viewer">viewer</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" onClick={doSearch}>
              <Search className="size-3.5" />
            </Button>
          </div>
          {results.length > 0 && (
            <ul className="mt-3 rounded-md border border-border divide-y divide-border">
              {results.map((r) => (
                <li
                  key={r.id}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <span>{r.display_name ?? r.id.slice(0, 8)}</span>
                  <Button size="sm" variant="ghost" onClick={() => doAdd(r.id)}>
                    <UserPlus className="size-3.5 mr-1" /> Add as {role}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
