import { createFileRoute, Outlet, redirect, useNavigate, Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Activity, Brain, Briefcase, Code2, Compass, FileText, Folder, Lightbulb, LogOut, Plus, Save, Sparkles, Target, Trophy, Zap } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: async ({ location }) => {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AppSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border flex items-center px-4 gap-3 bg-background/80 backdrop-blur sticky top-0 z-30">
            <SidebarTrigger />
            <div className="font-mono text-xs text-muted-foreground">apex.os // command center</div>
          </header>
          <main className="flex-1 min-w-0">
            <Outlet />
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppSidebar() {
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);

  const nav = [
    { title: "New Execution", url: "/app", icon: Plus, primary: true },
    { title: "Dashboard", url: "/dashboard", icon: Activity },
    { title: "Projects", url: "/projects", icon: Folder },
    { title: "Agents", url: "/agents", icon: Sparkles },
    { title: "Copilot", url: "/copilot", icon: Compass },
    { title: "Opportunities", url: "/opportunities", icon: Target },
    { title: "Memory", url: "/memory", icon: Brain },
    { title: "Settings", url: "/settings", icon: Briefcase },
  ];
  const categories = [
    { title: "Active", icon: Activity },
    { title: "Bounties", icon: Trophy },
    { title: "Hackathons", icon: Sparkles },
    { title: "Client Work", icon: Briefcase },
    { title: "Content", icon: FileText },
    { title: "Startup Ideas", icon: Lightbulb },
    { title: "Code", icon: Code2 },
    { title: "Saved Assets", icon: Save },
  ];

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border">
        <Link to="/app" className="flex items-center gap-2 px-2 py-1.5 font-mono font-bold">
          <div className="size-7 rounded-md bg-gradient-mint flex items-center justify-center shrink-0">
            <Zap className="size-4 text-primary-foreground" />
          </div>
          <span className="group-data-[collapsible=icon]:hidden">APEX<span className="text-primary">OS</span></span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {nav.map((n) => (
                <SidebarMenuItem key={n.url}>
                  <SidebarMenuButton asChild isActive={pathname === n.url} className={n.primary ? "bg-primary/10 text-primary hover:bg-primary/20 data-[active=true]:bg-primary/20" : ""}>
                    <Link to={n.url}>
                      <n.icon className="size-4" />
                      <span>{n.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel className="font-mono text-[10px]">// PROJECTS</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {categories.map((c) => (
                <SidebarMenuItem key={c.title}>
                  <SidebarMenuButton asChild>
                    <Link to="/projects" search={{ filter: c.title.toLowerCase().replace(" ", "_") } as never}>
                      <c.icon className="size-4" />
                      <span>{c.title}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <div className="px-2 py-2 text-xs text-muted-foreground truncate group-data-[collapsible=icon]:hidden">{email}</div>
        <Button
          size="sm"
          variant="ghost"
          className="justify-start"
          onClick={async () => {
            await supabase.auth.signOut();
            toast.success("Signed out");
            navigate({ to: "/", replace: true });
          }}
        >
          <LogOut className="size-4" /> <span className="group-data-[collapsible=icon]:hidden">Sign out</span>
        </Button>
      </SidebarFooter>
    </Sidebar>
  );
}
