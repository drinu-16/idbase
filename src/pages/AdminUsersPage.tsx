import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useUserRole } from "@/hooks/useUserRole";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import AppHeader from "@/components/AppHeader";
import { Cross, ArrowLeft, UserPlus, Shield, ShieldOff, Trash2, Users } from "lucide-react";
import { toast } from "sonner";

interface AppUser {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  last_sign_in_at: string | null;
  role: string;
  banned: boolean;
}

export default function AdminUsersPage() {
  const { user } = useAuth();
  const { role } = useUserRole();
  const navigate = useNavigate();
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [newEmail, setNewEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newName, setNewName] = useState("");
  const [creating, setCreating] = useState(false);

  const isConsultant = role === "Consultant";

  const fetchUsers = async () => {
    setLoading(true);
    const { data, error } = await supabase.functions.invoke("admin-users", {
      method: "GET",
      body: undefined,
      headers: { "Content-Type": "application/json" },
    });
    // The invoke with GET doesn't work well, use POST-like workaround
    const res = await fetch(
      `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-users?action=list`,
      {
        headers: {
          Authorization: `Bearer ${(await supabase.auth.getSession()).data.session?.access_token}`,
          apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        },
      }
    );
    const json = await res.json();
    if (json.error) {
      toast.error(json.error);
    } else {
      setUsers(json.users || []);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (isConsultant) fetchUsers();
  }, [isConsultant]);

  const handleCreate = async () => {
    if (!newEmail || !newPassword) { toast.error("Email and password required"); return; }
    setCreating(true);
    const res = await supabase.functions.invoke("admin-users?action=create", {
      body: { email: newEmail, password: newPassword, full_name: newName },
    });
    if (res.data?.error) {
      toast.error(res.data.error);
    } else if (res.error) {
      toast.error(res.error.message);
    } else {
      toast.success(`User ${newEmail} created`);
      setCreateOpen(false);
      setNewEmail("");
      setNewPassword("");
      setNewName("");
      fetchUsers();
    }
    setCreating(false);
  };

  const handleToggleBan = async (userId: string, ban: boolean) => {
    const res = await supabase.functions.invoke("admin-users?action=toggle-ban", {
      body: { user_id: userId, ban },
    });
    if (res.data?.error) toast.error(res.data.error);
    else if (res.error) toast.error(res.error.message);
    else { toast.success(ban ? "User banned" : "User unbanned"); fetchUsers(); }
  };

  const handleDelete = async (userId: string) => {
    const res = await supabase.functions.invoke("admin-users?action=delete", {
      body: { user_id: userId },
    });
    if (res.data?.error) toast.error(res.data.error);
    else if (res.error) toast.error(res.error.message);
    else { toast.success("User deleted"); fetchUsers(); }
  };

  const handleChangeRole = async (userId: string, newRole: string) => {
    const res = await supabase.functions.invoke("admin-users?action=change-role", {
      body: { user_id: userId, role: newRole },
    });
    if (res.data?.error) toast.error(res.data.error);
    else if (res.error) toast.error(res.error.message);
    else { toast.success(`Role changed to ${newRole}`); fetchUsers(); }
  };

  if (!isConsultant) {
    return (
      <div className="flex min-h-screen items-center justify-center text-muted-foreground">
        <div className="text-center space-y-2">
          <p>Only Consultants can access user management.</p>
          <Button variant="outline" onClick={() => navigate("/")}>Back to Dashboard</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        left={
          <>
            <Button variant="ghost" size="icon" onClick={() => navigate("/")}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <Cross className="h-6 w-6 shrink-0 text-primary" />
            <h1 className="text-xl font-bold tracking-tight">User Management</h1>
          </>
        }
        right={
          <Dialog open={createOpen} onOpenChange={setCreateOpen}>
            <DialogTrigger asChild>
              <Button size="sm"><UserPlus className="h-4 w-4 mr-1" /> Create User</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Create New User</DialogTitle></DialogHeader>
              <div className="space-y-4">
                <div className="space-y-1">
                  <Label>Full Name</Label>
                  <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. John Smith" />
                </div>
                <div className="space-y-1">
                  <Label>Email</Label>
                  <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder="user@example.com" required />
                </div>
                <div className="space-y-1">
                  <Label>Password</Label>
                  <Input type="text" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="Temporary password" required />
                </div>
                <Button onClick={handleCreate} disabled={creating} className="w-full">
                  {creating ? "Creating..." : "Create User"}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        }
      />

      <main className="mx-auto max-w-4xl p-4">
        <Card>
          <CardHeader className="flex flex-row items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            <CardTitle className="text-lg">Registered Users</CardTitle>
            <Badge variant="secondary" className="ml-1">{users.length}</Badge>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-muted-foreground py-4 text-center">Loading users...</p>
            ) : users.length === 0 ? (
              <p className="text-muted-foreground py-4 text-center">No users found.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead>Role</TableHead>
                      <TableHead>Last Sign In</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((u) => (
                      <TableRow key={u.id}>
                        <TableCell className="font-medium">{u.full_name || "—"}</TableCell>
                        <TableCell className="text-muted-foreground">{u.email}</TableCell>
                        <TableCell>
                          {u.id === user?.id ? (
                            <Badge variant="outline">{u.role}</Badge>
                          ) : (
                            <Select value={u.role} onValueChange={(val) => handleChangeRole(u.id, val)}>
                              <SelectTrigger className="w-[120px] h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {["FY", "BST", "HST", "RS", "Consultant"].map((r) => (
                                  <SelectItem key={r} value={r}>{r}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString() : "Never"}
                        </TableCell>
                        <TableCell>
                          {u.banned ? (
                            <Badge variant="destructive">Banned</Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200">Active</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {u.id !== user?.id && (
                            <div className="flex gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                title={u.banned ? "Unban user" : "Ban user"}
                                onClick={() => handleToggleBan(u.id, !u.banned)}
                              >
                                {u.banned ? <Shield className="h-4 w-4 text-emerald-500" /> : <ShieldOff className="h-4 w-4 text-destructive" />}
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button size="icon" variant="ghost" title="Delete user">
                                    <Trash2 className="h-4 w-4 text-destructive" />
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Delete user?</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      This will permanently delete {u.email} and all their data. This cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction onClick={() => handleDelete(u.id)}>Delete</AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
